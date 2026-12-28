import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { createServer as createViteServer } from "vite";
import {
  compileDualPlanePackage,
  verifyBlueprintDualPlaneSync,
} from "./src/lib/dualPlaneCompiler";
import {
  generateDeterministicTweak,
  normalizeArtifactStage,
  runDeterministicAudit,
} from "./src/lib/judgeEngine";
import { buildWindowsOtaListenerScript } from "./src/lib/otaTemplates";
import { createSeedReports } from "./src/lib/sampleBlueprints";
import {
  evaluateWithGeminiJudge,
  tweakBlueprintWithGemini,
} from "./src/server/geminiJudge";
import {
  compileSekedTelemetry,
  SEKED_TELEMETRY_PRESETS,
  type SekedSensorTelemetryInput,
} from "./src/lib/sekedCompiler";
import { ScopedMachinePipeline } from "./src/server/machinePipeline";
import type {
  AgentPlaneManifest,
  AuditMode,
  AuditReport,
  AuditSubmission,
  BlueprintCanonicalIR,
  OtaEvent,
  RuleViolation,
  SeverityLevel,
  TargetStack,
} from "./src/types/audit";

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), "data");
const AUDITS_FILE = path.join(DATA_DIR, "audits.json");

interface SseClient {
  id: string;
  channelId: string;
  res: express.Response;
}

const sseClients = new Map<string, SseClient>();
const recentEvents: OtaEvent[] = [];

function normalizeViolationSeverity(sev: string | undefined): SeverityLevel {
  if (sev === "critical" || sev === "important" || sev === "minor") {
    return sev;
  }
  if (sev === "warning") return "important";
  return "minor";
}

function hydrateLegacyAuditReport(raw: Partial<AuditReport>): AuditReport {
  const artifactStage = normalizeArtifactStage(raw.artifactStage);
  const verdict = raw.verdict || "REJECT";
  const violations: RuleViolation[] = Array.isArray(raw.violations)
    ? raw.violations.map((v) => ({
        ...v,
        severity: normalizeViolationSeverity(v.severity as string),
      }))
    : [];

  return {
    id: raw.id || `AUD-LEGACY-${Date.now()}`,
    projectName: raw.projectName || "Untitled Blueprint",
    sourceApp: raw.sourceApp || "Apex Blueprint",
    targetStack: raw.targetStack || "react-native-expo",
    artifactStage,
    blueprintVersion: raw.blueprintVersion || "1.0.0",
    auditMode: raw.auditMode || "deterministic-static",
    channelId: raw.channelId || "apex-main",
    createdAt: raw.createdAt || new Date().toISOString(),
    durationMs: raw.durationMs ?? 25,
    totalScore: raw.totalScore ?? 0,
    maxScore: 100,
    minimumRequired: 90,
    previousAuditId: raw.previousAuditId,
    previousScore: raw.previousScore,
    scoreDelta: raw.scoreDelta,
    verdict,
    specCompliance:
      raw.specCompliance || (verdict === "PASS" ? "compliant" : "issues_found"),
    zeroTolerancePassed: Boolean(raw.zeroTolerancePassed),
    summary: raw.summary || "Historical audit record.",
    strengths: Array.isArray(raw.strengths) ? raw.strengths : [],
    unverifiableClaims: Array.isArray(raw.unverifiableClaims)
      ? raw.unverifiableClaims
      : [],
    rationalizationFlags: Array.isArray(raw.rationalizationFlags)
      ? raw.rationalizationFlags
      : [],
    categories: Array.isArray(raw.categories) ? raw.categories : [],
    violations,
    checklist: Array.isArray(raw.checklist) ? raw.checklist : [],
    remediationDirective: raw.remediationDirective || "",
    certificate: raw.certificate
      ? {
          ...raw.certificate,
          artifactStage: normalizeArtifactStage(raw.certificate.artifactStage || artifactStage),
        }
      : null,
    webhookStatus: raw.webhookStatus || "not_configured",
    webhookDetail: raw.webhookDetail,
    blueprintPreview: raw.blueprintPreview || "",
    blueprintContent: raw.blueprintContent || raw.blueprintPreview || "",
  };
}

function ensureDataStore(): AuditReport[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(AUDITS_FILE)) {
      const seeds = createSeedReports();
      fs.writeFileSync(AUDITS_FILE, JSON.stringify(seeds, null, 2), "utf8");
      return seeds;
    }
    const raw = fs.readFileSync(AUDITS_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<AuditReport>[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map(hydrateLegacyAuditReport);
    }
    return createSeedReports();
  } catch {
    return createSeedReports();
  }
}

let auditsStore: AuditReport[] = ensureDataStore();

function saveAuditsStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(AUDITS_FILE, JSON.stringify(auditsStore.slice(0, 100), null, 2), "utf8");
  } catch {
    // Non-fatal persistence fallback in read-only environments
  }
}

function broadcastOtaEvent(event: OtaEvent) {
  recentEvents.unshift(event);
  if (recentEvents.length > 40) {
    recentEvents.pop();
  }

  const serialized = `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
  for (const client of sseClients.values()) {
    if (client.channelId === "*" || client.channelId === event.channelId) {
      try {
        client.res.write(serialized);
      } catch {
        sseClients.delete(client.id);
      }
    }
  }
}

function isSafeWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "169.254.169.254" ||
      host === "metadata.google.internal" ||
      host.startsWith("169.254.")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function dispatchWebhook(
  callbackUrl: string,
  report: AuditReport
): Promise<{ status: "delivered" | "failed"; detail: string }> {
  if (!isSafeWebhookUrl(callbackUrl)) {
    return {
      status: "failed",
      detail: "Blocked unsafe or invalid webhook URL.",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(callbackUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Apex-Judge-Verdict": report.verdict,
        "X-Apex-Judge-Score": String(report.totalScore),
      },
      body: JSON.stringify({
        event: "audit.verdict",
        auditId: report.id,
        projectName: report.projectName,
        artifactStage: report.artifactStage,
        verdict: report.verdict,
        specCompliance: report.specCompliance,
        totalScore: report.totalScore,
        scoreDelta: report.scoreDelta,
        zeroTolerancePassed: report.zeroTolerancePassed,
        rationalizationFlags: report.rationalizationFlags,
        remediationDirective: report.remediationDirective,
        certificate: report.certificate,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) {
      return {
        status: "failed",
        detail: `Callback returned HTTP ${response.status}`,
      };
    }
    return {
      status: "delivered",
      detail: `Delivered HTTP ${response.status} to ${new URL(callbackUrl).host}`,
    };
  } catch (err) {
    clearTimeout(timer);
    const msg = err instanceof Error ? err.message : "Network error";
    return {
      status: "failed",
      detail: `Callback failed: ${msg}`,
    };
  }
}

const VALID_STACKS: TargetStack[] = [
  "react-native-expo",
  "web-fullstack",
  "systems-architecture",
  "veklom-raft-api-mcp",
  "spatial-kinetic-3d-ide",
];

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "10mb" }));

  // Ensure /api JSON parse or payload-size errors always return structured JSON (never HTML)
  app.use(
    (
      err: { status?: number; type?: string; message?: string },
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err && req.path.startsWith("/api")) {
        if (err.type === "entity.too.large" || err.status === 413) {
          res.status(413).json({
            error: "Uploaded blueprint payload exceeds the 10MB server limit.",
            hint: "Exclude large media/build folders or audit the core specification files first.",
          });
          return;
        }
        if (err.type === "entity.parse.failed" || err.status === 400) {
          res.status(400).json({
            error: "Invalid JSON request body.",
          });
          return;
        }
      }
      next(err);
    }
  );

  // Open CORS for external Apex Blueprint / IDE / WebMCP / desktop OTA clients
  app.use(["/api", "/.well-known"], (req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Apex-Lease-Token, X-Apex-Package-Digest"
    );
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  async function executeAndPersistAudit(submission: AuditSubmission): Promise<AuditReport> {
    const startedAtMs = Date.now();
    const auditId = `AUD-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const channelId = submission.channelId?.trim() || "apex-main";
    const artifactStage = normalizeArtifactStage(submission.artifactStage);

    broadcastOtaEvent({
      id: `evt-${Date.now()}-rx`,
      type: "audit.received",
      timestamp: new Date().toISOString(),
      channelId,
      auditId,
      projectName: submission.projectName,
      sourceApp: submission.sourceApp,
      message: `Received "${submission.projectName}" (${submission.blueprintVersion} · ${artifactStage}) from ${submission.sourceApp}.`,
    });

    broadcastOtaEvent({
      id: `evt-${Date.now()}-gr`,
      type: "audit.grading",
      timestamp: new Date().toISOString(),
      channelId,
      auditId,
      projectName: submission.projectName,
      sourceApp: submission.sourceApp,
      message: `Running ${
        submission.auditMode === "hybrid-ai"
          ? "Deep AI + Static Judge"
          : "Instant Static Engine"
      } across 100-point rubric & 13 Iron Laws.`,
    });

    const report =
      submission.auditMode === "hybrid-ai"
        ? await evaluateWithGeminiJudge(submission, auditId, startedAtMs)
        : runDeterministicAudit(submission, auditId, startedAtMs);

    if (submission.callbackWebhookUrl) {
      const hookResult = await dispatchWebhook(submission.callbackWebhookUrl, report);
      report.webhookStatus = hookResult.status;
      report.webhookDetail = hookResult.detail;
      broadcastOtaEvent({
        id: `evt-${Date.now()}-wh`,
        type: "webhook.dispatched",
        timestamp: new Date().toISOString(),
        channelId,
        auditId: report.id,
        projectName: report.projectName,
        verdict: report.verdict,
        score: report.totalScore,
        message: hookResult.detail,
      });
    }

    auditsStore.unshift(report);
    saveAuditsStore();

    broadcastOtaEvent({
      id: `evt-${Date.now()}-vd`,
      type: "audit.verdict",
      timestamp: new Date().toISOString(),
      channelId,
      auditId: report.id,
      projectName: report.projectName,
      sourceApp: report.sourceApp,
      verdict: report.verdict,
      score: report.totalScore,
      message: report.summary,
    });

    return report;
  }

  async function executeAndBroadcastTweak(
    targetReport: AuditReport,
    mode: AuditMode
  ) {
    const tweakResult =
      mode === "hybrid-ai"
        ? await tweakBlueprintWithGemini(targetReport)
        : generateDeterministicTweak(targetReport);

    broadcastOtaEvent({
      id: `evt-${Date.now()}-tw`,
      type: "audit.tweaked",
      timestamp: new Date().toISOString(),
      channelId: targetReport.channelId,
      auditId: targetReport.id,
      projectName: targetReport.projectName,
      sourceApp: targetReport.sourceApp,
      message: `Generated upgraded blueprint (${tweakResult.tweakedVersion}) with ${tweakResult.changesApplied.length} remediation patches.`,
    });

    return tweakResult;
  }

  const machinePipeline = new ScopedMachinePipeline({
    runAudit: executeAndPersistAudit,
    runTweak: (report, forcedMode) =>
      executeAndBroadcastTweak(report, forcedMode || "deterministic-static"),
    getAuditById: (id) => auditsStore.find((item) => item.id === id),
  });

  // Machine Economy Discovery Manifests (WebMCP & HTTP MCP — Least-Privilege Pipeline)
  const sendDiscoveryManifest = (req: express.Request, res: express.Response) => {
    const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
    const host = req.headers["x-forwarded-host"] || req.get("host") || `localhost:${PORT}`;
    const baseUrl = `${protocol}://${host}`;
    const intake = machinePipeline.listToolsForToken(undefined);

    res.json({
      schema_version: "1.0.0",
      service: "apex-judge",
      protocol: "mcp-jsonrpc-2.0+webmcp-stage-gated",
      access_policy: "stage-gated-capability-subtraction",
      description:
        "Fast in-and-out machine economy pipeline. Agents start at INTAKE with a single-job lease and unlock only the exact tool required for the next stage (INTAKE -> AUDIT -> REMEDIATE -> PICKUP -> CLOSED).",
      endpoints: {
        mcp_jsonrpc: `${baseUrl}/api/mcp`,
        manifest: `${baseUrl}/api/mcp/manifest`,
        dual_plane_verify: `${baseUrl}/api/dual-plane/verify`,
        seked_compile: `${baseUrl}/api/seked/compile`,
        ota_audit: `${baseUrl}/api/ota/audit`,
        ota_stream: `${baseUrl}/api/ota/stream`,
      },
      lease_header: "X-Apex-Lease-Token",
      pipeline_stages: [
        { stage: "INTAKE", tools: ["apex_session_open", "apex_rubric_contract", "apex_verify_dual_plane_sync"] },
        { stage: "AUDIT", tools: ["apex_submit_audit", "apex_rubric_contract", "apex_session_close"] },
        { stage: "REMEDIATE", tools: ["apex_get_remediation_ir", "apex_auto_tweak", "apex_rubric_contract", "apex_session_close"] },
        { stage: "PICKUP", tools: ["apex_compile_dual_plane", "apex_verify_dual_plane_sync", "apex_session_close"] },
        { stage: "CLOSED", tools: [] },
      ],
      initial_tools: intake.tools.map((t) => ({
        name: t.name,
        title: t.title,
        description: t.description,
        annotations: t.annotations,
        inputSchema: t.inputSchema,
      })),
      dual_plane_standard: {
        canonical_ir: "blueprint.ir.json",
        human_plane: "BLUEPRINT.human.md",
        agent_plane: ["BLUEPRINT.agent.json", "blueprint.verify.ts"],
        hash_algorithm: "RFC-8785 JCS + SHA-256",
      },
    });
  };

  app.get("/.well-known/mcp.json", sendDiscoveryManifest);
  app.get("/.well-known/webmcp.json", sendDiscoveryManifest);

  app.get("/api/mcp/manifest", (req, res) => {
    const token =
      (req.headers["x-apex-lease-token"] as string | undefined) ||
      (typeof req.query.leaseToken === "string" ? req.query.leaseToken : undefined);
    const scoped = machinePipeline.listToolsForToken(token);
    res.json({
      policy: "stage-gated-capability-subtraction",
      stage: scoped.stage,
      lease: scoped.lease ?? null,
      tools: scoped.tools,
    });
  });

  app.get("/api/mcp/sessions", (_req, res) => {
    res.json({
      sessions: machinePipeline.listRecentSessions(),
    });
  });

  // Scoped JSON-RPC 2.0 MCP Server (Fast-Pipeline Capability Subtraction)
  app.post("/api/mcp", async (req, res) => {
    const rpc = req.body as {
      jsonrpc?: string;
      id?: string | number | null;
      method?: string;
      params?: Record<string, unknown>;
    };
    const id = rpc?.id ?? null;
    const leaseToken =
      (req.headers["x-apex-lease-token"] as string | undefined) ||
      (typeof rpc?.params?.leaseToken === "string" ? rpc.params.leaseToken : undefined);

    if (!rpc || rpc.jsonrpc !== "2.0" || typeof rpc.method !== "string") {
      res.status(400).json({
        jsonrpc: "2.0",
        id,
        error: { code: -32600, message: "Invalid JSON-RPC 2.0 request envelope." },
      });
      return;
    }

    if (rpc.method === "initialize") {
      const scoped = machinePipeline.listToolsForToken(leaseToken);
      res.json({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2025-03-26",
          serverInfo: { name: "apex-judge-machine-pipeline", version: "1.0.0" },
          capabilities: { tools: { listChanged: true } },
          pipelineStage: scoped.stage,
          allowedTools: scoped.tools.map((t) => t.name),
        },
      });
      return;
    }

    if (rpc.method === "tools/list") {
      const scoped = machinePipeline.listToolsForToken(leaseToken);
      res.json({
        jsonrpc: "2.0",
        id,
        result: {
          stage: scoped.stage,
          lease: scoped.lease ?? null,
          tools: scoped.tools.map((t) => ({
            name: t.name,
            title: t.title,
            description: t.description,
            annotations: t.annotations,
            inputSchema: t.inputSchema,
          })),
        },
      });
      return;
    }

    if (rpc.method === "tools/call") {
      const toolName = String(rpc.params?.name || "");
      const toolArgs = rpc.params?.arguments;
      try {
        const outcome = await machinePipeline.callTool(toolName, toolArgs, leaseToken);
        if (!outcome.ok) {
          const rpcCode =
            outcome.errorCode === "CAPABILITY_OUT_OF_STAGE"
              ? -32003
              : outcome.errorCode === "INVALID_SCHEMA_ARGS"
              ? -32602
              : outcome.errorCode === "TOOL_NOT_FOUND"
              ? -32601
              : -32000;
          res.status(outcome.httpStatus).json({
            jsonrpc: "2.0",
            id,
            error: {
              code: rpcCode,
              message: outcome.error || "Tool execution denied.",
              data: {
                errorCode: outcome.errorCode,
                stage: outcome.stage,
                nextAllowedTools: outcome.nextAllowedTools,
                lease: outcome.lease ?? null,
              },
            },
          });
          return;
        }

        res.json({
          jsonrpc: "2.0",
          id,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify(outcome.data),
              },
            ],
            structuredContent: outcome.data,
            stage: outcome.stage,
            nextAllowedTools: outcome.nextAllowedTools,
            lease: outcome.lease ?? null,
          },
        });
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Machine pipeline execution failed.";
        res.status(502).json({
          jsonrpc: "2.0",
          id,
          error: { code: -32603, message: msg },
        });
        return;
      }
    }

    res.status(404).json({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Unsupported MCP method "${rpc.method}".` },
    });
  });

  // Single-IR Dual-Projection Compiler Endpoint for any audited blueprint
  app.get("/api/audits/:id/dual-plane", (req, res) => {
    const found = auditsStore.find((item) => item.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: "Audit report not found." });
      return;
    }
    const pkg = compileDualPlanePackage(found);
    res.json(pkg);
  });

  // Fail-closed RFC-8785 Dual-Plane Sync Verification Hard Gate
  app.post("/api/dual-plane/verify", (req, res) => {
    const body = req.body as {
      canonicalIr?: BlueprintCanonicalIR;
      humanMarkdown?: string;
      agentManifest?: AgentPlaneManifest;
    };
    if (!body?.canonicalIr || typeof body.humanMarkdown !== "string" || !body.agentManifest) {
      res.status(400).json({
        error: "canonicalIr, humanMarkdown, and agentManifest are required for dual-plane verification.",
      });
      return;
    }
    const report = verifyBlueprintDualPlaneSync({
      canonicalIr: body.canonicalIr,
      humanMarkdown: body.humanMarkdown,
      agentManifest: body.agentManifest,
    });
    res.status(report.synced ? 200 : 409).json(report);
  });

  // SEKED Closed-Loop Objective Sensor & External Verifier Compiler Endpoints
  app.get("/api/seked/presets", (_req, res) => {
    res.json({ presets: SEKED_TELEMETRY_PRESETS });
  });

  app.post("/api/seked/compile", (req, res) => {
    const body = req.body as {
      telemetry?: SekedSensorTelemetryInput;
      channelId?: string;
    };
    const telemetry = body?.telemetry ?? (req.body as SekedSensorTelemetryInput);
    const channelId =
      typeof body?.channelId === "string" && body.channelId.trim()
        ? body.channelId.trim().replace(/[^a-zA-Z0-9_-]/g, "") || "apex-main"
        : "apex-main";

    try {
      const compiled = compileSekedTelemetry(telemetry);

      if (compiled.actionFamily === "EXECUTE_EXPAND") {
        const permitId = `CAPPO-${compiled.stateCode}-${Math.random()
          .toString(36)
          .slice(2, 8)
          .toUpperCase()}`;
        compiled.cappoPermit = {
          permitId,
          scope: "run_now",
          singleUse: true,
          boundStateCode: compiled.stateCode,
          boundDigest: compiled.rfc8785Digest,
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
        };
      }

      broadcastOtaEvent({
        id: `evt-${Date.now()}-sk`,
        type: "seked.compiled",
        timestamp: compiled.compiledAt,
        channelId,
        projectName: `SEKED [${compiled.stateCode}]`,
        sourceApp: "SEKED Telemetry Compiler",
        message: `Compiled [${compiled.stateCode}] -> ${compiled.directive} (σ=${compiled.metrics.sigma.toFixed(
          2
        )}, CI=${compiled.metrics.clarityIndex.toFixed(
          2
        )}, SI=${compiled.metrics.stabilityIndex.toFixed(2)}) · ${compiled.runtimeBinding.runtimeAction}`,
      });

      res.json(compiled);
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : "Invalid SEKED objective sensor telemetry payload.",
      });
    }
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "apex-judge",
      activeOtaClients: sseClients.size,
      totalAudits: auditsStore.length,
    });
  });

  // List persisted audit reports + recent OTA events
  app.get("/api/audits", (_req, res) => {
    res.json({
      audits: auditsStore,
      activeOtaClients: sseClients.size,
      recentEvents: recentEvents.slice(0, 20),
    });
  });

  app.get("/api/audits/:id", (req, res) => {
    const found = auditsStore.find((item) => item.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: "Audit report not found." });
      return;
    }
    res.json(found);
  });

  app.delete("/api/audits/:id", (req, res) => {
    const before = auditsStore.length;
    auditsStore = auditsStore.filter((item) => item.id !== req.params.id);
    if (auditsStore.length === before) {
      res.status(404).json({ error: "Audit report not found." });
      return;
    }
    saveAuditsStore();
    res.json({ deleted: true, id: req.params.id });
  });

  // Real-time Server-Sent Events (OTA Push Channel)
  app.get("/api/ota/stream", (req, res) => {
    const channelId = String(req.query.channel || "*").trim() || "*";
    const clientId = `ota-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    sseClients.set(clientId, { id: clientId, channelId, res });

    const welcomeEvent: OtaEvent = {
      id: `evt-${Date.now()}`,
      type: "bridge.connected",
      timestamp: new Date().toISOString(),
      channelId,
      message: `Subscribed to OTA channel "${channelId}" (${sseClients.size} active listener${sseClients.size === 1 ? "" : "s"}).`,
    };
    res.write(`event: ${welcomeEvent.type}\ndata: ${JSON.stringify(welcomeEvent)}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(": keep-alive\n\n");
      } catch {
        clearInterval(keepAlive);
      }
    }, 25000);

    req.on("close", () => {
      clearInterval(keepAlive);
      sseClients.delete(clientId);
    });
  });

  // Ping endpoint to verify instant OTA delivery across web & desktop clients
  app.post("/api/ota/ping", (req, res) => {
    const channelId = String(req.body?.channelId || "apex-main").trim() || "apex-main";
    const sourceApp = String(req.body?.sourceApp || "Apex Blueprint").trim();
    const evt: OtaEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: "bridge.ping",
      timestamp: new Date().toISOString(),
      channelId,
      sourceApp,
      message: `OTA handshake verified from ${sourceApp} on channel "${channelId}".`,
    };
    broadcastOtaEvent(evt);
    res.json({ ok: true, event: evt, activeOtaClients: sseClients.size });
  });

  // Downloadable Windows PowerShell Desktop OTA Notifier script
  app.get("/api/ota/download/windows-notifier", (req, res) => {
    const channelId = String(req.query.channel || "apex-main").trim() || "apex-main";
    const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
    const host = req.headers["x-forwarded-host"] || req.get("host") || `localhost:${PORT}`;
    const baseUrl = `${protocol}://${host}`;
    const script = buildWindowsOtaListenerScript(baseUrl, channelId);

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="apex-judge-ota-${channelId.replace(/[^a-zA-Z0-9_-]/g, "")}.ps1"`
    );
    res.send(script);
  });

  // Primary Independent Blueprint Audit Endpoint (OTA + Web UI)
  app.post("/api/ota/audit", async (req, res) => {
    const body = req.body as Partial<AuditSubmission>;

    const projectName = String(body.projectName || "").trim();
    const blueprintContent = String(body.blueprintContent || "").trim();
    const sourceApp = String(body.sourceApp || "Apex Blueprint").trim();
    const blueprintVersion = String(body.blueprintVersion || "1.0.0").trim();
    const channelId = String(body.channelId || "apex-main").trim() || "apex-main";
    const targetStack: TargetStack = VALID_STACKS.includes(body.targetStack as TargetStack)
      ? (body.targetStack as TargetStack)
      : "react-native-expo";
    const artifactStage = normalizeArtifactStage(body.artifactStage);
    const auditMode: AuditMode =
      body.auditMode === "deterministic-static" ? "deterministic-static" : "hybrid-ai";
    const callbackWebhookUrl = body.callbackWebhookUrl
      ? String(body.callbackWebhookUrl).trim()
      : undefined;
    const previousAuditId = body.previousAuditId
      ? String(body.previousAuditId).trim()
      : undefined;
    const previousScore =
      typeof body.previousScore === "number" && Number.isFinite(body.previousScore)
        ? body.previousScore
        : undefined;

    if (!projectName) {
      res.status(400).json({ error: "Project name is required before running an audit." });
      return;
    }
    if (blueprintContent.length < 20) {
      res.status(400).json({
        error: "Blueprint content must be at least 20 characters to perform an independent audit.",
      });
      return;
    }

    const submission: AuditSubmission = {
      projectName,
      sourceApp,
      targetStack,
      artifactStage,
      blueprintVersion,
      blueprintContent,
      auditMode,
      channelId,
      callbackWebhookUrl,
      previousAuditId,
      previousScore,
    };

    try {
      const report = await executeAndPersistAudit(submission);
      res.status(201).json(report);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Independent grading service encountered an unexpected error.";
      const isUpstreamLoad = /high demand|unavailable|timed out|timeout|503|overloaded/i.test(
        message
      );
      res.status(isUpstreamLoad ? 503 : 502).json({
        error: message,
        code: isUpstreamLoad ? "AI_UPSTREAM_UNAVAILABLE" : "AI_EVALUATION_FAILED",
        hint: isUpstreamLoad
          ? "The upstream Gemini model is experiencing a temporary demand spike. You can retry in a moment or run immediately with the Static Engine."
          : "If using AI + Static mode without an active Gemini API key, check Settings > Secrets or run with the Static Engine.",
      });
    }
  });

  // Blueprint Tweaker / Remediation Upgrade Endpoint
  app.post("/api/ota/tweak", async (req, res) => {
    const body = req.body as {
      auditId?: string;
      report?: Partial<AuditReport>;
      mode?: AuditMode;
    };

    const stored = body.auditId
      ? auditsStore.find((item) => item.id === body.auditId)
      : undefined;

    const targetReport = stored
      ? stored
      : body.report
      ? hydrateLegacyAuditReport(body.report)
      : undefined;

    if (!targetReport) {
      res.status(404).json({
        error: "Audit report not found. Provide a valid auditId or report payload to tweak.",
      });
      return;
    }

    const mode: AuditMode =
      body.mode === "hybrid-ai" || body.mode === "deterministic-static"
        ? body.mode
        : targetReport.auditMode;

    try {
      const tweakResult = await executeAndBroadcastTweak(targetReport, mode);
      res.json(tweakResult);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Blueprint tweaker encountered an unexpected error.";
      const isUpstreamLoad = /high demand|unavailable|timed out|timeout|503|overloaded/i.test(
        message
      );
      res.status(isUpstreamLoad ? 503 : 502).json({
        error: message,
        code: isUpstreamLoad ? "AI_UPSTREAM_UNAVAILABLE" : "AI_TWEAK_FAILED",
        hint: isUpstreamLoad
          ? "The upstream Gemini model is experiencing a temporary demand spike. Retry using the Instant Static Tweaker."
          : "If AI tweaking failed due to a missing Gemini API key, retry using the Instant Static Tweaker.",
      });
    }
  });

  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Apex Judge server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
