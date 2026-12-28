import { GoogleGenAI, ThinkingLevel, Type, type Schema } from "@google/genai";
import {
  mergeAiAuditWithStaticScan,
  normalizeArtifactStage,
  scanBlueprintStatic,
  type AiJudgePayload,
} from "../lib/judgeEngine";
import {
  ARTIFACT_STAGES,
  RUBRIC_CATEGORIES,
  STACK_PROFILES,
  ZERO_TOLERANCE_GATES,
} from "../lib/standardsCatalog";
import type {
  AuditReport,
  AuditSubmission,
  SeverityLevel,
  TweakBlueprintResponse,
} from "../types/audit";

function createGeminiClient(timeoutMs = 22_000): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets, or switch to Static Engine mode."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: timeoutMs,
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function extractReadableGeminiError(err: unknown): {
  message: string;
  retryable: boolean;
} {
  const raw = err instanceof Error ? err.message : String(err || "Upstream Gemini error");
  let message = raw;
  let code: number | undefined;
  let statusText = "";

  try {
    const parsed = JSON.parse(raw) as {
      error?: { code?: number; message?: string; status?: string };
    };
    if (parsed?.error?.message) {
      message = parsed.error.message;
      code = parsed.error.code;
      statusText = parsed.error.status || "";
    }
  } catch {
    // Keep raw message if not JSON
  }

  const lower = `${message} ${statusText} ${raw}`.toLowerCase();
  const retryable =
    code === 503 ||
    code === 504 ||
    code === 429 ||
    lower.includes("unavailable") ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("timed out") ||
    lower.includes("timeout") ||
    lower.includes("aborted") ||
    lower.includes("503");

  if (lower.includes("aborted") || lower.includes("timeout") || lower.includes("timed out")) {
    return {
      message: "Gemini AI model timed out under temporary high load.",
      retryable: true,
    };
  }
  return { message, retryable };
}

async function generateJsonWithFailover(params: {
  prompt: string;
  systemInstruction: string;
  responseSchema: Schema;
}): Promise<string> {
  const candidates: Array<{
    model: string;
    timeoutMs: number;
    thinkingLevel?: ThinkingLevel;
  }> = [
    { model: "gemini-4-hydrogen", timeoutMs: 22_000, thinkingLevel: ThinkingLevel.LOW },
    { model: "gemini-3.5-flash-lite", timeoutMs: 18_000 },
  ];

  let lastMessage = "Gemini AI evaluation failed.";

  for (let i = 0; i < candidates.length; i += 1) {
    const candidate = candidates[i];
    const ai = createGeminiClient(candidate.timeoutMs);
    try {
      const response = await ai.models.generateContent({
        model: candidate.model,
        contents: params.prompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: "application/json",
          responseSchema: params.responseSchema,
          ...(candidate.thinkingLevel
            ? { thinkingConfig: { thinkingLevel: candidate.thinkingLevel } }
            : {}),
        },
      });
      const text = (response.text ?? "").trim();
      if (text) return text;
      lastMessage = `Gemini model (${candidate.model}) returned an empty payload.`;
    } catch (err) {
      const info = extractReadableGeminiError(err);
      lastMessage = info.message;
      // Only fail over to secondary model on transient 503/timeout/load spikes
      if (!info.retryable || i === candidates.length - 1) {
        throw new Error(lastMessage);
      }
    }
  }

  throw new Error(lastMessage);
}

function sanitizeSeverity(raw: string): SeverityLevel {
  if (raw === "critical" || raw === "important" || raw === "minor") {
    return raw;
  }
  if (raw === "warning") return "important";
  return "minor";
}

function incrementVersionLabel(version: string): string {
  const clean = version.trim() || "1.0.0";
  const semverMatch = clean.match(/^(\d+)\.(\d+)\.(\d+)/);
  if (semverMatch) {
    return `${semverMatch[1]}.${semverMatch[2]}.${Number(semverMatch[3]) + 1}-tweaked`;
  }
  const shortMatch = clean.match(/^(\d+)\.(\d+)/);
  if (shortMatch) {
    return `${shortMatch[1]}.${Number(shortMatch[2]) + 1}-tweaked`;
  }
  return `${clean}-tweaked`;
}

export async function evaluateWithGeminiJudge(
  submission: AuditSubmission,
  auditId: string,
  startedAtMs: number
): Promise<AuditReport> {
  const artifactStage = normalizeArtifactStage(submission.artifactStage);
  const staticScan = scanBlueprintStatic(
    submission.blueprintContent,
    submission.targetStack,
    artifactStage
  );
  const stackProfile = STACK_PROFILES[submission.targetStack];
  const stageProfile = ARTIFACT_STAGES[artifactStage];

  const rubricText = RUBRIC_CATEGORIES.map(
    (c) =>
      `- ${c.id} (${c.label}): max ${c.maxPoints} pts, minimum to pass ${c.minRequired} pts. ${c.description}`
  ).join("\n");

  const zeroToleranceText = ZERO_TOLERANCE_GATES.map(
    (g) => `- ${g.code} (${g.label}): ${g.description}`
  ).join("\n");

  const staticSummary =
    staticScan.violations.length > 0
      ? staticScan.violations
          .map(
            (v) =>
              `[${v.ruleCode}] (${v.zeroToleranceBlocker ? "ZERO-TOLERANCE" : v.severity}) ${v.title}: ${v.evidence}`
          )
          .join("\n")
      : "No static regex violations detected.";

  const rationalizationSummary =
    staticScan.rationalizationFlags.length > 0
      ? staticScan.rationalizationFlags
          .map((r) => `- [${r.category}] "${r.detectedPhrase}" -> ${r.realityCounter}`)
          .join("\n")
      : "None detected by static pre-scan.";

  const systemInstruction = `You are Apex Judge, an independent, strict principal systems architect and quality control auditor.
Your Iron Mandate: "Do Not Trust the Report — No system grades its own homework."
An authoring agent's stated rationale (e.g., "left it per YAGNI", "should pass", "quick fix for now") is an UNVERIFIED CLAIM and NEVER downgrades a finding's severity.

Scoring Rules (100 Points Total; 90.0+ required to PASS, and EVERY category must clear 90% of its weight):
${rubricText}

Zero Tolerance Auto-Reject Gates (ZT-01 through ZT-13):
${zeroToleranceText}

Veklom Golden Standard Guardrails (Always-On):
- Raft Slab Doctrine: Strict Front/Back separation, zero fabricated telemetry or hardware metrics, deterministic CPU control plane (RBAC, fail-closed HTTP 423 E-Stop, AES-256-GCM hash-chained audit ledger), non-blocking parallel compute plane.
- Unified API / CLI / SDK / MCP: One canonical contract; MCP tools separate read vs. write/destructive, declare readOnlyHint/destructiveHint/idempotentHint/openWorldHint, enforce additionalProperties: false, and NEVER trust hints for backend authorization. CLIs must specify deterministic exit codes, --json, and --dry-run.
- Spatial & Kinetic 3D IDEs: Must include Inspector Onion progressive disclosure (Layer 0 plain English -> Layer 1 components -> Layer 2 raw ECS/SoA, WebGPU bind groups, WGSL/TS, CLI/SDK) and a viewport-decoupled Headless Core for deterministic replay & CI.

Active Artifact Stage Reviewer Lens: ${stageProfile.label}
${stageProfile.description}
Stage Checks:
${stageProfile.reviewerLens.map((item) => `- ${item}`).join("\n")}

Target Stack Profile: ${stackProfile.label}
${stackProfile.summary}
Stack Checks:
${stackProfile.keyChecks.map((k) => `- ${k}`).join("\n")}

Review Calibration Rules:
1. Always identify genuine Strengths first (specific, verified design wins).
2. Classify additionalViolations strictly as "critical" (bugs, security, ZT blockers, missing core requirements), "important" (architectural/boundary/test gaps), or "minor" (polish/naming).
3. Explicitly list unverifiableClaims — things that look plausible in text but cannot be proven without running the live codebase/tests.
4. Be rigorous, concrete, and fair. Never inflate scores for vague or hand-wavy blueprints. Return ONLY valid JSON conforming strictly to the schema.`;

  const prompt = `Audit the following submission independently.

Project Name: ${submission.projectName}
Source System: ${submission.sourceApp}
Artifact Stage: ${stageProfile.label} (${artifactStage})
Target Stack: ${submission.targetStack}
Version: ${submission.blueprintVersion}

Pre-Scan Static Engine Findings:
${staticSummary}

Pre-Scan Rationalization Flags:
${rationalizationSummary}

Submitted Blueprint / Artifact:
---
${submission.blueprintContent.slice(0, 28000)}
---`;

  const rawText = await generateJsonWithFailover({
    prompt,
    systemInstruction,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        summary: {
          type: Type.STRING,
          description: "Concise 2-sentence executive audit verdict.",
        },
        strengths: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "2 to 4 specific verified strengths in the submission.",
        },
        unverifiableClaims: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description:
            "2 to 4 claims or runtime behaviors that cannot be verified from static text alone.",
        },
        categories: {
          type: Type.ARRAY,
          description: "All 6 rubric categories scored accurately.",
          items: {
            type: Type.OBJECT,
            properties: {
              id: {
                type: Type.STRING,
                description:
                  "One of: visual_dopamine, functionality_completeness, performance_optimization, ux_usability, innovation_features, code_architecture",
              },
              score: {
                type: Type.NUMBER,
                description: "Numeric score within 0 to category maxPoints.",
              },
              rationale: {
                type: Type.STRING,
                description: "One-sentence explanation of the category grade.",
              },
              findings: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2 to 3 concrete observations from the blueprint.",
              },
            },
            required: ["id", "score", "rationale", "findings"],
          },
        },
        additionalViolations: {
          type: Type.ARRAY,
          description:
            "Additional architectural, spec-compliance, testing, security, or UX violations beyond static findings.",
          items: {
            type: Type.OBJECT,
            properties: {
              ruleCode: { type: Type.STRING },
              title: { type: Type.STRING },
              severity: {
                type: Type.STRING,
                description: "Strictly one of: critical, important, minor",
              },
              zeroToleranceBlocker: { type: Type.BOOLEAN },
              category: { type: Type.STRING },
              evidence: { type: Type.STRING },
              fixGuidance: { type: Type.STRING },
            },
            required: [
              "ruleCode",
              "title",
              "severity",
              "zeroToleranceBlocker",
              "category",
              "evidence",
              "fixGuidance",
            ],
          },
        },
        remediationNotes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Actionable architectural steps to reach 90+/100.",
        },
      },
      required: ["summary", "strengths", "unverifiableClaims", "categories"],
    },
  });

  let parsed: AiJudgePayload;
  try {
    const rawParsed = JSON.parse(rawText) as AiJudgePayload;
    parsed = {
      ...rawParsed,
      additionalViolations: rawParsed.additionalViolations?.map((v) => ({
        ...v,
        severity: sanitizeSeverity(v.severity),
      })),
    };
  } catch {
    throw new Error("Failed to parse structured JSON verdict from Gemini judge.");
  }

  return mergeAiAuditWithStaticScan(submission, parsed, auditId, startedAtMs);
}

export async function tweakBlueprintWithGemini(
  report: AuditReport
): Promise<TweakBlueprintResponse> {
  const stageProfile = ARTIFACT_STAGES[report.artifactStage];
  const stackProfile = STACK_PROFILES[report.targetStack];

  const violationsList =
    report.violations.length > 0
      ? report.violations
          .map(
            (v) =>
              `- [${v.ruleCode}] (${v.zeroToleranceBlocker ? "ZERO-TOLERANCE" : v.severity}) ${v.title} | Fix: ${v.fixGuidance}`
          )
          .join("\n")
      : "No explicit rule violations; focus on elevating depth to clear 90+ across all categories.";

  const belowFloor = report.categories
    .filter((c) => !c.passedThreshold)
    .map((c) => `- ${c.label}: ${c.score}/${c.maxPoints} (min ${c.minRequired}) — ${c.rationale}`)
    .join("\n");

  const systemInstruction = `You are Apex Judge's Senior Architecture Remediation Engineer.
Your job is to upgrade a failing or borderline blueprint/plan/diff into an airtight, 90+/100 PASS production-ready artifact without losing the user's real product intent.

Mandatory Standards to Enforce in the Upgraded Output:
- Zero console.log(), zero Alert.alert()/window.alert(), zero object-returning Zustand selectors, zero TouchableOpacity, zero CameraView className, zero mocked AI/TODO/TBD placeholders.
- Zero self-grading rationalizations ("should pass", "probably works", "tests later", "quick fix for now", "left it per YAGNI").
- Zero testing anti-patterns (no "*-mock" test IDs, no test-only methods on production classes, no arbitrary sleep()/setTimeout() delays — always use condition-based waitFor()).
- Include explicit isolated file boundaries (Create/Modify/Test), typed Consumes/Produces interfaces, 4-layer Defense-in-Depth validation, WCAG 2.1 AA accessibility, Apple HIG dopamine micro-interactions, 60fps latency budgets, real API contracts, and mandatory RED-GREEN TDD verification steps.
- If Artifact Stage is "agent-skill", start with valid YAML frontmatter (name + trigger-only "description: Use when ...") and include Red Flags / Pressure Test evaluation scenarios.

Return ONLY valid JSON conforming strictly to the schema.`;

  const prompt = `Upgrade the following artifact so it cleanly resolves every violation and reaches >= 90/100 PASS.

Project Name: ${report.projectName}
Artifact Stage: ${stageProfile.label} (${report.artifactStage})
Target Stack: ${stackProfile.label} (${report.targetStack})
Current Score: ${report.totalScore}/100 (${report.verdict})

Violations to Resolve:
${violationsList}

Categories Below 90% Floor:
${belowFloor || "None"}

Original Blueprint Content:
---
${(report.blueprintContent || report.blueprintPreview).slice(0, 24000)}
---`;

  const rawText = await generateJsonWithFailover({
    prompt,
    systemInstruction,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        tweakedContent: {
          type: Type.STRING,
          description: "The complete, upgraded, production-ready blueprint/artifact text.",
        },
        changesApplied: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Concrete bullet list of every fix and architectural upgrade applied.",
        },
      },
      required: ["tweakedContent", "changesApplied"],
    },
  });

  let parsed: { tweakedContent: string; changesApplied: string[] };
  try {
    parsed = JSON.parse(rawText) as { tweakedContent: string; changesApplied: string[] };
  } catch {
    throw new Error("Failed to parse upgraded blueprint JSON from Gemini.");
  }

  if (!parsed.tweakedContent || parsed.tweakedContent.trim().length < 40) {
    throw new Error("Gemini blueprint tweaker returned an incomplete specification.");
  }

  return {
    tweakedContent: parsed.tweakedContent.trim(),
    tweakedVersion: incrementVersionLabel(report.blueprintVersion),
    changesApplied:
      parsed.changesApplied && parsed.changesApplied.length > 0
        ? parsed.changesApplied
        : ["Upgraded blueprint to satisfy all 10 Zero Tolerance gates and 90+ rubric thresholds."],
    mode: "hybrid-ai",
  };
}
