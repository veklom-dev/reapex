import { canonicalizeRfc8785, sha256Hex } from "./dualPlaneCompiler";
import type {
  ArtifactStage,
  AuditMode,
  AuditReport,
  CategoryId,
  CompletionCertificate,
  SeverityLevel,
  TargetStack,
  VerdictStatus,
} from "../types/audit";

export interface SourceFileEntry {
  /** Relative path inside the React Native / Expo project (e.g. "src/screens/HomeScreen.tsx") */
  path: string;
  /** UTF-8 file contents */
  content: string;
}

export interface ExcludedSourceFile {
  path: string;
  reason: string;
}

export interface PackagedReactNativeBundle {
  projectName: string;
  blueprintVersion: string;
  targetStack: TargetStack;
  artifactStage: ArtifactStage;
  includedFiles: Array<{ path: string; bytes: number; redactedSecrets: number }>;
  excludedFiles: ExcludedSourceFile[];
  totalRedactedSecrets: number;
  totalBytes: number;
  /** Deterministic RFC-8785 JCS + SHA-256 digest of the sanitized source manifest */
  packageDigest: string;
  /** Formatted source payload ready for Apex Blueprint / Apex Judge evaluation */
  serializedContent: string;
}

export interface ImprovementChecklistItem {
  id: string;
  ruleCode: string;
  severity: SeverityLevel;
  zeroToleranceBlocker: boolean;
  category: CategoryId;
  title: string;
  evidence: string;
  actionRequired: string;
}

export interface CategoryDeficit {
  categoryId: CategoryId;
  label: string;
  score: number;
  minRequired: number;
  maxPoints: number;
  gap: number;
  rationale: string;
}

export interface CertifiedPassResult {
  status: "CERTIFIED_PASS";
  auditId: string;
  projectName: string;
  verdict: "PASS";
  score: number;
  maxScore: number;
  minimumRequired: number;
  zeroTolerancePassed: true;
  packageDigest: string;
  summary: string;
  strengths: string[];
  certificate: CompletionCertificate;
  rawReport: AuditReport;
}

export interface ImprovementChecklistResult {
  status: "IMPROVEMENT_REQUIRED";
  auditId: string;
  projectName: string;
  verdict: Exclude<VerdictStatus, "PASS"> | "PASS";
  score: number;
  maxScore: number;
  minimumRequired: number;
  zeroTolerancePassed: boolean;
  packageDigest: string;
  summary: string;
  remediationDirective: string;
  errorChecklist: ImprovementChecklistItem[];
  categoryDeficits: CategoryDeficit[];
  failedChecks: Array<{ id: string; label: string; detail: string }>;
  rawReport: AuditReport;
}

export type ApexEvaluationOutcome =
  | CertifiedPassResult
  | ImprovementChecklistResult;

export interface SubmitReactNativeAuditOptions {
  /** Base URL or full evaluation endpoint (e.g. "https://judge.example.com/api/ota/audit") */
  endpointUrl: string;
  projectName: string;
  blueprintVersion?: string;
  sourceApp?: string;
  targetStack?: TargetStack;
  artifactStage?: ArtifactStage;
  auditMode?: AuditMode;
  channelId?: string;
  callbackWebhookUrl?: string;
  /** Optional Bearer token for authenticated evaluation gateways (never hardcoded or logged) */
  authToken?: string;
  /** React Native source files to securely package and submit */
  files: SourceFileEntry[];
  /** Optional timeout in milliseconds (default: 30000) */
  timeoutMs?: number;
  /** Allow plain HTTP strictly on localhost/127.0.0.1 for local development (default: true) */
  allowLocalHttp?: boolean;
  /** Custom fetch implementation for testing or React Native polyfills */
  fetchImpl?: typeof fetch;
}

const ALLOWED_RN_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".json",
  ".md",
  ".txt",
  ".sql",
  ".tla",
  ".smt2",
  ".yaml",
  ".yml",
]);

const FORBIDDEN_PATH_PREFIXES = [
  "node_modules/",
  ".git/",
  ".expo/",
  "ios/build/",
  "android/build/",
  "dist/",
  "build/",
  "patches/",
  "coverage/",
];

const FORBIDDEN_EXACT_FILENAMES = new Set([
  "vibecodeinternaltool.ts",
  "tsconfig.json",
  "babel.config.js",
  "metro.config.js",
  "package-lock.json",
  "yarn.lock",
  "bun.lock",
  "bun.lockb",
  ".ds_store",
  "thumbs.db",
]);

const SENSITIVE_FILE_PATTERNS: RegExp[] = [
  /(^|\/)\.env($|\.(?!example$))/i,
  /\.(pem|key|p12|keystore|jks|mobileprovision|cer|crt)$/i,
  /(^|\/)(id_rsa|id_ed25519|credentials\.json|service-account.*\.json)$/i,
];

const SECRET_VALUE_PATTERNS: RegExp[] = [
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
  /\bAIza[0-9A-Za-z_-]{30,}\b/g,
  /\bsk-(?:proj-|live-|test-)?[0-9A-Za-z_-]{20,}\b/g,
  /\bghp_[0-9A-Za-z]{30,}\b/g,
  /\bBearer\s+[A-Za-z0-9._-]{24,}\b/g,
  /((?:GEMINI_API_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY|GROK_API_KEY|EXPO_PUBLIC_VIBECODE_[A-Z0-9_]+_KEY|API_KEY|API_SECRET|AUTH_TOKEN|PRIVATE_KEY)\s*[:=]\s*["'`])([^"'`\r\n]{8,})(["'`])/gi,
];

const MAX_SINGLE_FILE_BYTES = 64 * 1024;
const MAX_TOTAL_PACKAGE_BYTES = 512 * 1024;

function isLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === "localhost" || lower === "127.0.0.1" || lower === "::1" || lower === "[::1]";
}

function isBlockedMetadataHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === "169.254.169.254" ||
    lower === "metadata.google.internal" ||
    lower.startsWith("169.254.")
  );
}

/**
 * Validates the target Apex Blueprint evaluation URL to block unsafe schemes
 * and cloud metadata targets, requiring HTTPS outside explicit local dev hosts.
 */
export function validateEvaluationEndpointUrl(
  rawUrl: string,
  options?: { allowLocalHttp?: boolean }
): string {
  const allowLocalHttp = options?.allowLocalHttp ?? true;
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error("Apex Blueprint evaluation endpoint URL is required.");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid Apex Blueprint evaluation endpoint URL: "${trimmed}"`);
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(
      `Unsupported endpoint protocol "${parsed.protocol}". Use HTTPS (or local HTTP during development).`
    );
  }

  if (isBlockedMetadataHost(parsed.hostname)) {
    throw new Error("Blocked metadata address as evaluation endpoint.");
  }

  if (parsed.protocol === "http:") {
    if (!allowLocalHttp || !isLoopbackHost(parsed.hostname)) {
      throw new Error(
        "Plain HTTP evaluation endpoints are only permitted on localhost/127.0.0.1. Use HTTPS for remote endpoints."
      );
    }
  }

  // Ensure credentials are never embedded directly in the URL
  if (parsed.username || parsed.password) {
    throw new Error("Do not embed credentials in the evaluation URL; pass authToken via headers.");
  }

  // If caller passed a bare origin/base URL, normalize to /api/ota/audit
  if (parsed.pathname === "/" || parsed.pathname === "") {
    parsed.pathname = "/api/ota/audit";
  }

  return parsed.toString();
}

/**
 * Strips hardcoded keys, tokens, and private key blocks before source code leaves the device/workspace.
 */
export function redactSourceSecrets(content: string): {
  sanitized: string;
  redactedCount: number;
} {
  let sanitized = content;
  let redactedCount = 0;

  for (const pattern of SECRET_VALUE_PATTERNS) {
    sanitized = sanitized.replace(pattern, (...args) => {
      redactedCount += 1;
      // Preserve key assignment syntax when matching capture-group env/key assignments
      if (typeof args[1] === "string" && typeof args[3] === "string") {
        return `${args[1]}[REDACTED_SECRET]${args[3]}`;
      }
      return "[REDACTED_SECRET]";
    });
  }

  return { sanitized, redactedCount };
}

function normalizeAndValidateRelativePath(rawPath: string): {
  ok: boolean;
  normalized: string;
  reason?: string;
} {
  const normalized = rawPath.replace(/\\/g, "/").replace(/^\.\//, "").trim();
  if (!normalized) {
    return { ok: false, normalized: "", reason: "Empty file path" };
  }
  if (normalized.startsWith("/") || /^[a-zA-Z]:\//.test(normalized)) {
    return { ok: false, normalized, reason: "Absolute paths are rejected; use project-relative paths" };
  }
  const segments = normalized.split("/");
  if (segments.some((seg) => seg === ".." || seg === "")) {
    return { ok: false, normalized, reason: "Path traversal segments (..) are rejected" };
  }

  const lower = normalized.toLowerCase();
  const baseName = segments[segments.length - 1].toLowerCase();

  for (const prefix of FORBIDDEN_PATH_PREFIXES) {
    if (lower.startsWith(prefix) || lower.includes(`/${prefix}`)) {
      return { ok: false, normalized, reason: `Excluded build/forbidden directory (${prefix})` };
    }
  }

  if (FORBIDDEN_EXACT_FILENAMES.has(baseName)) {
    return { ok: false, normalized, reason: `Excluded protected workspace config (${baseName})` };
  }

  for (const sensitivePattern of SENSITIVE_FILE_PATTERNS) {
    if (sensitivePattern.test(lower)) {
      return { ok: false, normalized, reason: "Excluded sensitive secret/credential file" };
    }
  }

  const dotIdx = baseName.lastIndexOf(".");
  const ext = dotIdx >= 0 ? baseName.slice(dotIdx) : "";
  if (!ALLOWED_RN_EXTENSIONS.has(ext)) {
    return { ok: false, normalized, reason: `Unsupported file extension (${ext || "none"})` };
  }

  return { ok: true, normalized };
}

/**
 * Securely packages React Native / Expo source files for independent Apex Blueprint evaluation:
 * - Blocks path traversal, `.env` secrets, private keys, and forbidden config files
 * - Redacts inline credentials/API keys prior to serialization
 * - Computes a deterministic RFC-8785 JCS SHA-256 package digest
 */
export function packageReactNativeSource(input: {
  projectName: string;
  blueprintVersion?: string;
  targetStack?: TargetStack;
  artifactStage?: ArtifactStage;
  files: SourceFileEntry[];
}): PackagedReactNativeBundle {
  const projectName = input.projectName.trim();
  if (!projectName) {
    throw new Error("projectName is required to package React Native source code.");
  }

  const blueprintVersion = (input.blueprintVersion || "1.0.0").trim();
  const targetStack: TargetStack = input.targetStack || "react-native-expo";
  const artifactStage: ArtifactStage = input.artifactStage || "code-implementation";

  const excludedFiles: ExcludedSourceFile[] = [];
  const accepted: Array<{
    path: string;
    content: string;
    bytes: number;
    redactedSecrets: number;
  }> = [];

  const seenPaths = new Set<string>();
  const sortedInputs = [...input.files].sort((a, b) => a.path.localeCompare(b.path));

  let runningBytes = 0;

  for (const entry of sortedInputs) {
    const pathCheck = normalizeAndValidateRelativePath(entry.path);
    if (!pathCheck.ok) {
      excludedFiles.push({
        path: entry.path,
        reason: pathCheck.reason || "Excluded by security policy",
      });
      continue;
    }

    if (seenPaths.has(pathCheck.normalized)) {
      excludedFiles.push({
        path: pathCheck.normalized,
        reason: "Duplicate file path skipped",
      });
      continue;
    }

    if (entry.content.includes("\u0000")) {
      excludedFiles.push({
        path: pathCheck.normalized,
        reason: "Binary payload excluded",
      });
      continue;
    }

    const trimmed = entry.content.trim();
    if (!trimmed) {
      excludedFiles.push({
        path: pathCheck.normalized,
        reason: "Empty file skipped",
      });
      continue;
    }

    const { sanitized, redactedCount } = redactSourceSecrets(trimmed);
    const encodedSize = new TextEncoder().encode(sanitized).length;

    if (encodedSize > MAX_SINGLE_FILE_BYTES) {
      excludedFiles.push({
        path: pathCheck.normalized,
        reason: `File exceeds single-file cap (${MAX_SINGLE_FILE_BYTES} bytes)`,
      });
      continue;
    }

    if (runningBytes + encodedSize > MAX_TOTAL_PACKAGE_BYTES) {
      excludedFiles.push({
        path: pathCheck.normalized,
        reason: `Skipped to stay within ${MAX_TOTAL_PACKAGE_BYTES} byte package budget`,
      });
      continue;
    }

    seenPaths.add(pathCheck.normalized);
    runningBytes += encodedSize;
    accepted.push({
      path: pathCheck.normalized,
      content: sanitized,
      bytes: encodedSize,
      redactedSecrets: redactedCount,
    });
  }

  if (accepted.length === 0) {
    throw new Error(
      "No valid React Native source files remained after security filtering. Provide at least one .ts/.tsx/.js/.json/.md source file."
    );
  }

  const totalRedactedSecrets = accepted.reduce((sum, f) => sum + f.redactedSecrets, 0);

  const canonicalManifest = canonicalizeRfc8785({
    schema_version: "1.0.0",
    project_name: projectName,
    blueprint_version: blueprintVersion,
    target_stack: targetStack,
    artifact_stage: artifactStage,
    files: accepted.map((f) => ({
      path: f.path,
      sha256: sha256Hex(f.content),
      bytes: f.bytes,
    })),
  });
  const packageDigest = `sha256:${sha256Hex(canonicalManifest)}`;

  const headerLines = [
    `# APEX BLUEPRINT SECURE SOURCE PACKAGE: ${projectName}`,
    `- Version: v${blueprintVersion}`,
    `- Target Stack: ${targetStack}`,
    `- Artifact Stage: ${artifactStage}`,
    `- Package RFC-8785 Digest: ${packageDigest}`,
    `- Packaged Files: ${accepted.length} (${runningBytes} bytes, ${excludedFiles.length} excluded, ${totalRedactedSecrets} secret(s) redacted)`,
    "",
  ];

  const fileSections = accepted.map((f) =>
    [`=== SOURCE FILE: ${f.path} ===`, f.content, `=== END FILE: ${f.path} ===`].join("\n")
  );

  return {
    projectName,
    blueprintVersion,
    targetStack,
    artifactStage,
    includedFiles: accepted.map((f) => ({
      path: f.path,
      bytes: f.bytes,
      redactedSecrets: f.redactedSecrets,
    })),
    excludedFiles,
    totalRedactedSecrets,
    totalBytes: runningBytes,
    packageDigest,
    serializedContent: [...headerLines, ...fileSections].join("\n\n"),
  };
}

/**
 * Strictly parses an Apex Blueprint / Apex Judge audit report payload and maps it
 * into either a Certified Pass Certificate or a prioritized Error & Improvement Checklist.
 */
export function parseAuditEvaluationResponse(
  rawPayload: unknown,
  packageDigest: string
): ApexEvaluationOutcome {
  if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) {
    throw new Error("Invalid evaluation payload: expected JSON object.");
  }

  const report = rawPayload as Partial<AuditReport>;
  if (typeof report.id !== "string" || !report.id.trim()) {
    throw new Error("Evaluation payload is missing a valid audit id.");
  }
  if (
    typeof report.totalScore !== "number" ||
    !Number.isFinite(report.totalScore) ||
    report.totalScore < 0 ||
    report.totalScore > 100
  ) {
    throw new Error("Evaluation payload contains an invalid totalScore (expected 0..100).");
  }
  if (
    report.verdict !== "PASS" &&
    report.verdict !== "REVISE" &&
    report.verdict !== "REJECT"
  ) {
    throw new Error(`Evaluation payload contains unrecognized verdict "${String(report.verdict)}".`);
  }

  const minimumRequired =
    typeof report.minimumRequired === "number" && Number.isFinite(report.minimumRequired)
      ? report.minimumRequired
      : 90;
  const maxScore =
    typeof report.maxScore === "number" && Number.isFinite(report.maxScore)
      ? report.maxScore
      : 100;
  const zeroTolerancePassed = Boolean(report.zeroTolerancePassed);
  const projectName =
    typeof report.projectName === "string" && report.projectName.trim()
      ? report.projectName.trim()
      : "React Native App";
  const summary =
    typeof report.summary === "string" && report.summary.trim()
      ? report.summary.trim()
      : `Graded ${report.verdict} at ${report.totalScore.toFixed(1)}/${maxScore}.`;

  const hasValidCertificate =
    report.certificate !== null &&
    report.certificate !== undefined &&
    typeof report.certificate === "object" &&
    typeof report.certificate.certificateId === "string" &&
    typeof report.certificate.signatureHash === "string";

  if (
    report.verdict === "PASS" &&
    report.totalScore >= minimumRequired &&
    zeroTolerancePassed &&
    hasValidCertificate
  ) {
    return {
      status: "CERTIFIED_PASS",
      auditId: report.id,
      projectName,
      verdict: "PASS",
      score: report.totalScore,
      maxScore,
      minimumRequired,
      zeroTolerancePassed: true,
      packageDigest,
      summary,
      strengths: Array.isArray(report.strengths) ? report.strengths : [],
      certificate: report.certificate!,
      rawReport: report as AuditReport,
    };
  }

  const severityRank: Record<SeverityLevel, number> = {
    critical: 0,
    important: 1,
    minor: 2,
  };

  const violations = Array.isArray(report.violations) ? report.violations : [];
  const errorChecklist: ImprovementChecklistItem[] = [...violations]
    .sort((a, b) => {
      if (a.zeroToleranceBlocker !== b.zeroToleranceBlocker) {
        return a.zeroToleranceBlocker ? -1 : 1;
      }
      return (severityRank[a.severity] ?? 3) - (severityRank[b.severity] ?? 3);
    })
    .map((v) => ({
      id: v.id,
      ruleCode: v.ruleCode,
      severity: v.severity,
      zeroToleranceBlocker: Boolean(v.zeroToleranceBlocker),
      category: v.category,
      title: v.title,
      evidence: v.evidence,
      actionRequired: v.fixGuidance,
    }));

  const categories = Array.isArray(report.categories) ? report.categories : [];
  const categoryDeficits: CategoryDeficit[] = categories
    .filter((cat) => !cat.passedThreshold || cat.score < cat.minRequired)
    .map((cat) => ({
      categoryId: cat.id,
      label: cat.label,
      score: cat.score,
      minRequired: cat.minRequired,
      maxPoints: cat.maxPoints,
      gap: Number(Math.max(0, cat.minRequired - cat.score).toFixed(1)),
      rationale: cat.rationale,
    }));

  const checklist = Array.isArray(report.checklist) ? report.checklist : [];
  const failedChecks = checklist
    .filter((item) => !item.passed)
    .map((item) => ({
      id: item.id,
      label: item.label,
      detail: item.detail,
    }));

  return {
    status: "IMPROVEMENT_REQUIRED",
    auditId: report.id,
    projectName,
    verdict: report.verdict,
    score: report.totalScore,
    maxScore,
    minimumRequired,
    zeroTolerancePassed,
    packageDigest,
    summary,
    remediationDirective:
      typeof report.remediationDirective === "string"
        ? report.remediationDirective
        : "Resolve all listed blockers and re-submit to reach >= 90.0/100 PASS.",
    errorChecklist,
    categoryDeficits,
    failedChecks,
    rawReport: report as AuditReport,
  };
}

/**
 * End-to-end Apex Blueprint Communication Client:
 * 1. Validates endpoint URL
 * 2. Securely packages & redacts React Native source files
 * 3. Sends payload to the Apex Blueprint evaluation endpoint with timeout & integrity header
 * 4. Parses the audit score and returns either a Pass Certificate or an Error/Improvement Checklist
 */
export async function submitReactNativeAppForAudit(
  options: SubmitReactNativeAuditOptions
): Promise<{
  bundle: PackagedReactNativeBundle;
  outcome: ApexEvaluationOutcome;
}> {
  const endpoint = validateEvaluationEndpointUrl(options.endpointUrl, {
    allowLocalHttp: options.allowLocalHttp ?? true,
  });

  const bundle = packageReactNativeSource({
    projectName: options.projectName,
    blueprintVersion: options.blueprintVersion,
    targetStack: options.targetStack ?? "react-native-expo",
    artifactStage: options.artifactStage ?? "code-implementation",
    files: options.files,
  });

  const fetchFn =
    options.fetchImpl ??
    (typeof globalThis.fetch === "function"
      ? (input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init)
      : undefined);
  if (typeof fetchFn !== "function") {
    throw new Error("Fetch API is unavailable in this runtime; provide fetchImpl.");
  }

  const timeoutMs = options.timeoutMs ?? 30_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Apex-Package-Digest": bundle.packageDigest,
    };
    if (options.authToken && options.authToken.trim()) {
      headers.Authorization = `Bearer ${options.authToken.trim()}`;
    }

    const response = await fetchFn(endpoint, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        projectName: bundle.projectName,
        sourceApp: options.sourceApp?.trim() || "React Native App (Apex Comm Module)",
        targetStack: bundle.targetStack,
        artifactStage: bundle.artifactStage,
        blueprintVersion: bundle.blueprintVersion,
        auditMode: options.auditMode ?? "hybrid-ai",
        channelId: options.channelId?.trim() || "apex-main",
        callbackWebhookUrl: options.callbackWebhookUrl?.trim() || undefined,
        blueprintContent: bundle.serializedContent,
      }),
    });

    const rawText = await response.text();
    let parsed: unknown = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      const serverErr =
        parsed &&
        typeof parsed === "object" &&
        typeof (parsed as { error?: unknown }).error === "string"
          ? (parsed as { error: string }).error
          : `Apex Blueprint evaluation endpoint returned HTTP ${response.status}.`;
      throw new Error(serverErr);
    }

    const outcome = parseAuditEvaluationResponse(parsed, bundle.packageDigest);
    return { bundle, outcome };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(`Apex Blueprint evaluation timed out after ${timeoutMs}ms.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
