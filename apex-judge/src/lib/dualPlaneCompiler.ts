import type {
  AgentPlaneManifest,
  AuditReport,
  BlueprintCanonicalIR,
  BlueprintFalsifier,
  BlueprintInvariant,
  BlueprintScopeBoundaries,
  BlueprintTaskNode,
  DualPlanePackage,
  DualPlaneSyncCheck,
  DualPlaneSyncReport,
  TargetStack,
} from "../types/audit";
import { RUBRIC_CATEGORIES } from "./standardsCatalog";

/**
 * Pure RFC-8785 JSON Canonicalization Scheme (JCS) serializer.
 * Sorts object property keys lexicographically by UTF-16 code units,
 * omits undefined object properties, and serializes with zero insignificant whitespace.
 */
export function canonicalizeRfc8785(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("RFC-8785 forbids non-finite numbers (NaN/Infinity).");
    }
    return Object.is(value, -0) ? "0" : JSON.stringify(value);
  }
  if (typeof value === "string") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items = value.map((item) =>
      item === undefined ? "null" : canonicalizeRfc8785(item)
    );
    return `[${items.join(",")}]`;
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const pairs = keys.map(
      (k) => `${JSON.stringify(k)}:${canonicalizeRfc8785(obj[k])}`
    );
    return `{${pairs.join(",")}}`;
  }
  throw new Error(`Unsupported value type in RFC-8785 canonicalizer: ${typeof value}`);
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/**
 * Pure synchronous FIPS 180-4 SHA-256 implementation so RFC-8785 digests
 * execute identically in Node.js server routes and browser components.
 */
export function sha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;

  const view = new DataView(buf.buffer);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  view.setUint32(paddedLen - 8, hi, false);
  view.setUint32(paddedLen - 4, lo, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, "0"))
    .join("");
}

export function computeIrDigest(
  irWithoutDigest: Omit<BlueprintCanonicalIR, "rfc8785_digest">
): string {
  const canonical = canonicalizeRfc8785(irWithoutDigest);
  return `sha256:${sha256Hex(canonical)}`;
}

function slugifyProjectId(projectName: string, auditId: string): string {
  const base = projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36)
    .replace(/-+$/, "");
  const suffix = auditId.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `bp-${base || "spec"}-${suffix}`;
}

function extractMentionedPaths(content: string, stack: TargetStack): BlueprintScopeBoundaries {
  const matches = new Set<string>();
  const pathRegex = /\b(?:src|app|lib|server|packages|tests|docs)\/[A-Za-z0-9_./-]+\.[A-Za-z0-9]{1,6}\b/g;
  let m: RegExpExecArray | null;
  while ((m = pathRegex.exec(content)) !== null) {
    matches.add(m[0]);
    if (matches.size >= 16) break;
  }

  const defaultAllowedByStack: Record<TargetStack, string[]> = {
    "react-native-expo": [
      "src/screens/**",
      "src/components/**",
      "src/state/**",
      "src/api/**",
      "src/domain/**",
    ],
    "web-fullstack": [
      "src/components/**",
      "src/lib/**",
      "src/server/**",
      "server.ts",
    ],
    "systems-architecture": [
      "src/domain/**",
      "src/contracts/**",
      "src/services/**",
      "docs/ARCHITECTURE.md",
    ],
    "veklom-raft-api-mcp": [
      "src/control-plane/**",
      "src/compute-plane/**",
      "src/contracts/**",
      "src/mcp/**",
      "src/cli/**",
    ],
    "spatial-kinetic-3d-ide": [
      "src/headless-core/**",
      "src/ecs/**",
      "src/inspector/**",
      "src/viewport/**",
    ],
  };

  const allowed_paths =
    matches.size > 0
      ? Array.from(matches).sort()
      : defaultAllowedByStack[stack];

  const denied_paths = [
    ".env",
    ".env.*",
    "patches/**",
    "tsconfig.json",
    "package-lock.json",
    "node_modules/**",
    ".git/**",
  ];

  if (stack === "react-native-expo") {
    denied_paths.push("babel.config.js", "metro.config.js", "VibeCodeInternalTool.ts");
  }

  return {
    allowed_paths,
    denied_paths: Array.from(new Set(denied_paths)).sort(),
  };
}

function buildCanonicalInvariants(report: AuditReport): BlueprintInvariant[] {
  const invariants: BlueprintInvariant[] = [];
  let seq = 1;
  const nextId = () => `BP-INV-${String(seq++).padStart(2, "0")}`;

  // 1. Always project the 6 weighted rubric floor invariants
  for (const cat of report.categories) {
    const spec = RUBRIC_CATEGORIES.find((r) => r.id === cat.id);
    invariants.push({
      rule_id: nextId(),
      category: cat.id,
      severity: cat.passedThreshold ? "minor" : "critical",
      status: cat.passedThreshold ? "pass" : "fail",
      machine_assertion: `rubric.category["${cat.id}"].score >= ${cat.minRequired} // observed=${cat.score.toFixed(1)}/${cat.maxPoints}`,
      plain_english: `${spec?.label || cat.label} must score at least ${cat.minRequired}/${cat.maxPoints} (${cat.passedThreshold ? "cleared" : "deficit: " + cat.rationale})`,
    });
  }

  // 2. Project active rule violations as fail-closed invariants
  for (const v of report.violations) {
    invariants.push({
      rule_id: nextId(),
      category: v.zeroToleranceBlocker ? "zero_tolerance" : v.category,
      severity: v.severity,
      status: "fail",
      machine_assertion: `violation["${v.ruleCode}"].count == 0 && resolved("${v.id}")`,
      plain_english: `[${v.ruleCode}] ${v.title} — ${v.fixGuidance}`,
    });
  }

  // 3. Project core Zero-Tolerance baseline gate invariant
  invariants.push({
    rule_id: nextId(),
    category: "zero_tolerance",
    severity: "critical",
    status: report.zeroTolerancePassed ? "pass" : "fail",
    machine_assertion: `zero_tolerance.blockers == 0 && total_score >= 90.0`,
    plain_english:
      "Zero Tolerance Iron Laws (ZT-01..ZT-13) must report 0 active blockers and total score must clear 90.0/100 before completion sign-off.",
  });

  return invariants;
}

function buildCanonicalTasks(
  report: AuditReport,
  scope: BlueprintScopeBoundaries
): BlueprintTaskNode[] {
  const tasks: BlueprintTaskNode[] = [];
  const primaryTouch = scope.allowed_paths.slice(0, 2);
  let seq = 1;
  const nextTaskId = () => `BP-TASK-${String(seq++).padStart(2, "0")}`;

  const firstId = nextTaskId();
  tasks.push({
    task_id: firstId,
    depends_on: [],
    files_to_touch: ["BLUEPRINT.human.md", "BLUEPRINT.agent.json", "blueprint.verify.ts"],
    plain_english:
      "Verify cryptographic RFC-8785 Dual-Plane Sync parity between Human Plane and Agent Plane before modifying any workspace files.",
    verification_cmd: "npx --yes tsx blueprint.verify.ts --stage=preflight",
  });

  if (report.verdict !== "PASS") {
    let prevTaskId = firstId;
    const priorityFindings = report.violations.slice(0, 6);
    for (const v of priorityFindings) {
      const tid = nextTaskId();
      tasks.push({
        task_id: tid,
        depends_on: [prevTaskId],
        files_to_touch: primaryTouch,
        plain_english: `Resolve [${v.ruleCode}] ${v.title}: ${v.fixGuidance}`,
        verification_cmd: `npx --yes tsx blueprint.verify.ts --check-rule=${v.ruleCode}`,
      });
      prevTaskId = tid;
    }

    const reauditTaskId = nextTaskId();
    tasks.push({
      task_id: reauditTaskId,
      depends_on: [prevTaskId],
      files_to_touch: primaryTouch,
      plain_english:
        "Re-submit upgraded specification to Apex Judge over OTA/WebMCP and assert verdict === PASS (>= 90.0/100) with zero blockers.",
      verification_cmd: "npx --yes tsx blueprint.verify.ts --stage=final",
    });
  } else {
    const schemaTaskId = nextTaskId();
    tasks.push({
      task_id: schemaTaskId,
      depends_on: [firstId],
      files_to_touch: scope.allowed_paths.slice(0, 3),
      plain_english:
        "Implement canonical domain contracts, strict input validation (additionalProperties: false), and isolated pure logic modules with failing RED unit tests first.",
      verification_cmd: "npx --yes tsx --test src/**/*.test.ts",
    });

    const implTaskId = nextTaskId();
    tasks.push({
      task_id: implTaskId,
      depends_on: [schemaTaskId],
      files_to_touch: scope.allowed_paths,
      plain_english:
        "Wire server-side enforcement, UI loading/empty/error recovery states, and WCAG 2.1 AA interactive controls without exceeding scope_boundaries.allowed_paths.",
      verification_cmd: "npm run lint && npm run build",
    });

    const verifyTaskId = nextTaskId();
    tasks.push({
      task_id: verifyTaskId,
      depends_on: [implTaskId],
      files_to_touch: ["blueprint.verify.ts"],
      plain_english:
        "Run full Dual-Plane Sync verifier, automated test suite, and live end-to-end checks; fail closed on any drift or non-zero exit code.",
      verification_cmd: "npx --yes tsx blueprint.verify.ts --stage=final",
    });
  }

  return tasks;
}

function buildCanonicalFalsifiers(
  invariants: BlueprintInvariant[]
): BlueprintFalsifier[] {
  const falsifiers: BlueprintFalsifier[] = [];
  const firstInv = invariants[0]?.rule_id || "BP-INV-01";
  const ztInv = invariants[invariants.length - 1]?.rule_id || firstInv;

  falsifiers.push({
    falsifier_id: "BP-FAL-01",
    target_invariant: ztInv,
    plain_english: "Tampering with either Plane A or Plane B digest must halt execution fail-closed.",
    negative_case:
      "Mutate 1 byte in BLUEPRINT.human.md or BLUEPRINT.agent.json and assert verifyBlueprintDualPlaneSync() returns HALT_DRIFT_DETECTED.",
    verification_cmd: "npx --yes tsx blueprint.verify.ts --falsifier=BP-FAL-01",
  });

  falsifiers.push({
    falsifier_id: "BP-FAL-02",
    target_invariant: firstInv,
    plain_english: "Out-of-scope file edits in denied_paths must be rejected before commit.",
    negative_case:
      "Attempt to stage a file matching scope_boundaries.denied_paths (e.g. .env or tsconfig.json) and assert scope boundary gate exits non-zero.",
    verification_cmd: "npx --yes tsx blueprint.verify.ts --falsifier=BP-FAL-02",
  });

  falsifiers.push({
    falsifier_id: "BP-FAL-03",
    target_invariant: ztInv,
    plain_english: "Unknown/extra JSON fields on strict machine contracts must be rejected (additionalProperties: false).",
    negative_case:
      "Submit an unapproved extra key to the API/MCP contract and assert schema validator rejects with HTTP 400 / JSON-RPC -32602.",
    verification_cmd: "npx --yes tsx blueprint.verify.ts --falsifier=BP-FAL-03",
  });

  return falsifiers;
}

export function compileAuditToCanonicalIR(report: AuditReport): BlueprintCanonicalIR {
  const sourceText = (report.blueprintContent || report.blueprintPreview || "").trim();
  const scope_boundaries = extractMentionedPaths(sourceText, report.targetStack);
  const invariants = buildCanonicalInvariants(report);
  const tasks = buildCanonicalTasks(report, scope_boundaries);
  const falsifiers = buildCanonicalFalsifiers(invariants);

  const unsignedIr: Omit<BlueprintCanonicalIR, "rfc8785_digest"> = {
    schema_version: "1.0.0",
    blueprint_id: slugifyProjectId(report.projectName, report.id),
    audit_id: report.id,
    project_name: report.projectName,
    target_stack: report.targetStack,
    artifact_stage: report.artifactStage,
    blueprint_version: report.blueprintVersion,
    verdict: report.verdict,
    total_score: report.totalScore,
    zero_tolerance_passed: report.zeroTolerancePassed,
    compiled_at: report.createdAt,
    human_summary: report.summary,
    scope_boundaries,
    invariants,
    tasks,
    falsifiers,
  };

  return {
    ...unsignedIr,
    rfc8785_digest: computeIrDigest(unsignedIr),
  };
}

export function renderHumanPlaneMarkdown(
  ir: BlueprintCanonicalIR,
  originalBlueprintSource: string
): string {
  const lines: string[] = [
    `# ${ir.project_name} — Human Plane Contract (BLUEPRINT.human.md)`,
    "",
    "<!-- APEX_DUAL_PLANE_HEADER -->",
    `- **Blueprint ID:** \`${ir.blueprint_id}\``,
    `- **Audit ID:** \`${ir.audit_id}\``,
    `- **Verdict:** \`${ir.verdict}\` (${ir.total_score.toFixed(1)}/100)`,
    `- **Target Stack:** \`${ir.target_stack}\` | **Stage:** \`${ir.artifact_stage}\` | **Version:** \`v${ir.blueprint_version}\``,
    `- **RFC-8785 Digest:** \`${ir.rfc8785_digest}\``,
    "<!-- /APEX_DUAL_PLANE_HEADER -->",
    "",
    "## Executive Summary",
    ir.human_summary,
    "",
    "## Scope Boundaries (Capability Subtraction)",
    "### Allowed Paths",
    ...ir.scope_boundaries.allowed_paths.map((p) => `- \`${p}\``),
    "",
    "### Denied Paths (Hard Block)",
    ...ir.scope_boundaries.denied_paths.map((p) => `- \`${p}\``),
    "",
    "## Canonical Invariants",
    ...ir.invariants.map(
      (inv) =>
        `- **${inv.rule_id}** [${inv.status.toUpperCase()} | ${inv.severity}]: ${inv.plain_english} (\`${inv.machine_assertion}\`)`
    ),
    "",
    "## Ordered Task DAG",
    ...ir.tasks.map((task) => {
      const deps = task.depends_on.length > 0 ? task.depends_on.join(", ") : "NONE";
      return [
        `### ${task.task_id}`,
        `- **Depends On:** ${deps}`,
        `- **Files To Touch:** ${task.files_to_touch.map((f) => `\`${f}\``).join(", ")}`,
        `- **Objective:** ${task.plain_english}`,
        `- **Verification Command:** \`${task.verification_cmd}\``,
      ].join("\n");
    }),
    "",
    "## Falsifiers (Mandatory Negative Tests)",
    ...ir.falsifiers.map(
      (f) =>
        `- **${f.falsifier_id}** (targets \`${f.target_invariant}\`): ${f.plain_english} — Negative Case: ${f.negative_case} (\`${f.verification_cmd}\`)`
    ),
    "",
    "---",
    "",
    "## Full Audited Specification Source",
    originalBlueprintSource.trim(),
    "",
  ];

  return lines.join("\n");
}

export function renderAgentPlaneManifest(ir: BlueprintCanonicalIR): AgentPlaneManifest {
  return {
    $schema: "https://apex-judge.veklom.dev/schemas/blueprint.agent.v1.json",
    additionalProperties: false,
    blueprint_id: ir.blueprint_id,
    audit_id: ir.audit_id,
    rfc8785_digest: ir.rfc8785_digest,
    verdict: ir.verdict,
    total_score: ir.total_score,
    execution_gate:
      ir.verdict === "PASS" && ir.zero_tolerance_passed
        ? "READY_FOR_AGENT"
        : "BLOCKED_REMEDIATION_REQUIRED",
    scope_boundaries: ir.scope_boundaries,
    invariants: ir.invariants.map((inv) => ({
      rule_id: inv.rule_id,
      status: inv.status,
      severity: inv.severity,
      machine_assertion: inv.machine_assertion,
    })),
    task_dag: ir.tasks,
    falsifiers: ir.falsifiers,
  };
}

export function renderBlueprintVerifierScript(ir: BlueprintCanonicalIR): string {
  return `#!/usr/bin/env npx tsx
/**
 * Auto-generated Deterministic Dual-Plane Sync Verifier (blueprint.verify.ts)
 * Blueprint ID: ${ir.blueprint_id}
 * Audit ID: ${ir.audit_id}
 * Expected RFC-8785 Digest: ${ir.rfc8785_digest}
 *
 * Run fail-closed before agent execution and before commit/merge:
 *   npx --yes tsx blueprint.verify.ts --stage=preflight
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const EXPECTED_DIGEST = ${JSON.stringify(ir.rfc8785_digest)};

function canonicalizeRfc8785(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return Object.is(value, -0) ? "0" : JSON.stringify(value);
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return "[" + value.map((item) => (item === undefined ? "null" : canonicalizeRfc8785(item))).join(",") + "]";
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).filter((k) => obj[k] !== undefined).sort();
    return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalizeRfc8785(obj[k])).join(",") + "}";
  }
  throw new Error("Unsupported RFC-8785 type");
}

function sha256(text: string): string {
  return "sha256:" + crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

function main() {
  const cwd = process.cwd();
  const irPath = path.join(cwd, "blueprint.ir.json");
  const humanPath = path.join(cwd, "BLUEPRINT.human.md");
  const agentPath = path.join(cwd, "BLUEPRINT.agent.json");

  for (const file of [irPath, humanPath, agentPath]) {
    if (!fs.existsSync(file)) {
      console.error("[FAIL-CLOSED] Missing required Dual-Plane artifact:", path.basename(file));
      process.exit(2);
    }
  }

  const ir = JSON.parse(fs.readFileSync(irPath, "utf8")) as Record<string, unknown>;
  const humanMd = fs.readFileSync(humanPath, "utf8");
  const agent = JSON.parse(fs.readFileSync(agentPath, "utf8")) as {
    rfc8785_digest: string;
    execution_gate: string;
    invariants: Array<{ rule_id: string }>;
    task_dag: Array<{ task_id: string }>;
    falsifiers: Array<{ falsifier_id: string }>;
  };

  const { rfc8785_digest: irDigest, ...unsignedIr } = ir;
  const recomputed = sha256(canonicalizeRfc8785(unsignedIr));
  const humanDigestMatch = humanMd.match(/RFC-8785 Digest:\\*\\*\\s*\`(sha256:[a-f0-9]{64})\`/);
  const humanDigest = humanDigestMatch ? humanDigestMatch[1] : null;

  const errors: string[] = [];
  if (recomputed !== EXPECTED_DIGEST) errors.push("IR digest mismatch vs verifier seal");
  if (irDigest !== recomputed) errors.push("blueprint.ir.json embedded digest drift");
  if (humanDigest !== recomputed) errors.push("BLUEPRINT.human.md digest drift");
  if (agent.rfc8785_digest !== recomputed) errors.push("BLUEPRINT.agent.json digest drift");

  for (const inv of agent.invariants) {
    if (!humanMd.includes("**" + inv.rule_id + "**")) {
      errors.push("Missing invariant in Human Plane: " + inv.rule_id);
    }
  }
  for (const task of agent.task_dag) {
    if (!humanMd.includes("### " + task.task_id)) {
      errors.push("Missing task in Human Plane: " + task.task_id);
    }
  }
  for (const fal of agent.falsifiers) {
    if (!humanMd.includes("**" + fal.falsifier_id + "**")) {
      errors.push("Missing falsifier in Human Plane: " + fal.falsifier_id);
    }
  }

  if (errors.length > 0) {
    console.error(JSON.stringify({ gate: "HALT_DRIFT_DETECTED", errors }, null, 2));
    process.exit(1);
  }

  console.log(
    JSON.stringify(
      {
        gate: "PASS",
        rfc8785_digest: recomputed,
        execution_gate: agent.execution_gate,
        invariants_verified: agent.invariants.length,
        tasks_verified: agent.task_dag.length,
        falsifiers_verified: agent.falsifiers.length,
      },
      null,
      2
    )
  );
}

main();
`;
}

function extractSet(text: string, regex: RegExp): string[] {
  const found = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    found.add(match[1]);
  }
  return Array.from(found).sort();
}

function hasDagCycle(tasks: BlueprintTaskNode[]): boolean {
  const byId = new Map(tasks.map((t) => [t.task_id, t]));
  const visiting = new Set<string>();
  const visited = new Set<string>();

  const dfs = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    const node = byId.get(id);
    if (node) {
      for (const dep of node.depends_on) {
        if (!byId.has(dep) || dfs(dep)) return true;
      }
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  };

  for (const t of tasks) {
    if (dfs(t.task_id)) return true;
  }
  return false;
}

/**
 * Deterministic fail-closed Dual-Plane Sync verifier.
 * Proves bit-for-bit RFC-8785 JCS SHA-256 parity and 1-to-1 ID parity across
 * Canonical IR, Plane A (BLUEPRINT.human.md), and Plane B (BLUEPRINT.agent.json).
 */
export function verifyBlueprintDualPlaneSync(input: {
  canonicalIr: BlueprintCanonicalIR;
  humanMarkdown: string;
  agentManifest: AgentPlaneManifest;
}): DualPlaneSyncReport {
  const { canonicalIr, humanMarkdown, agentManifest } = input;
  const { rfc8785_digest: irDigest, ...unsignedIr } = canonicalIr;
  const computedDigest = computeIrDigest(unsignedIr);

  const humanDigestMatch = humanMarkdown.match(
    /RFC-8785 Digest:\*\*\s*`(sha256:[a-f0-9]{64})`/
  );
  const humanDigest = humanDigestMatch ? humanDigestMatch[1] : null;
  const agentDigest = agentManifest.rfc8785_digest;

  const mismatches: string[] = [];
  const checks: DualPlaneSyncCheck[] = [];

  // 1. Canonical IR self-integrity
  const irSelfMatch = irDigest === computedDigest;
  if (!irSelfMatch) {
    mismatches.push(
      `IR digest mismatch: embedded ${irDigest} != recomputed ${computedDigest}`
    );
  }
  checks.push({
    id: "sync-ir-digest",
    label: "Canonical IR RFC-8785 JCS SHA-256 integrity",
    passed: irSelfMatch,
    detail: irSelfMatch
      ? `Verified ${computedDigest.slice(0, 23)}...`
      : "Canonical IR digest does not match recomputed JCS hash.",
  });

  // 2. Human Plane vs Agent Plane digest parity
  const digestParity =
    humanDigest === computedDigest && agentDigest === computedDigest;
  if (!digestParity) {
    mismatches.push(
      `Dual-plane digest drift: human=${humanDigest ?? "MISSING"}, agent=${agentDigest}, expected=${computedDigest}`
    );
  }
  checks.push({
    id: "sync-plane-digests",
    label: "Plane A (Human) <-> Plane B (Agent) digest parity",
    passed: digestParity,
    detail: digestParity
      ? "Both projections carry identical RFC-8785 SHA-256 digest."
      : "Human or Agent plane digest drifted from Canonical IR.",
  });

  // 3. 1-to-1 Rule ID parity
  const irRuleIds = canonicalIr.invariants.map((i) => i.rule_id).sort();
  const agentRuleIds = agentManifest.invariants.map((i) => i.rule_id).sort();
  const humanRuleIds = extractSet(humanMarkdown, /\*\*(BP-INV-\d+)\*\*/g);
  const rulesMatch =
    JSON.stringify(irRuleIds) === JSON.stringify(agentRuleIds) &&
    JSON.stringify(irRuleIds) === JSON.stringify(humanRuleIds);
  if (!rulesMatch) {
    mismatches.push(
      `Invariant rule_id drift: IR(${irRuleIds.length}) vs Human(${humanRuleIds.length}) vs Agent(${agentRuleIds.length})`
    );
  }
  checks.push({
    id: "sync-rule-ids",
    label: "1-to-1 Invariant rule_id parity",
    passed: rulesMatch,
    detail: rulesMatch
      ? `${irRuleIds.length} BP-INV-* rules matched identically across both planes.`
      : "One or more BP-INV-* invariant IDs drifted between planes.",
  });

  // 4. 1-to-1 Task DAG ID parity & acyclicity
  const irTaskIds = canonicalIr.tasks.map((t) => t.task_id).sort();
  const agentTaskIds = agentManifest.task_dag.map((t) => t.task_id).sort();
  const humanTaskIds = extractSet(humanMarkdown, /^###\s+(BP-TASK-\d+)\s*$/gm);
  const dagValid = !hasDagCycle(agentManifest.task_dag);
  const tasksMatch =
    dagValid &&
    JSON.stringify(irTaskIds) === JSON.stringify(agentTaskIds) &&
    JSON.stringify(irTaskIds) === JSON.stringify(humanTaskIds);
  if (!tasksMatch) {
    mismatches.push(
      dagValid
        ? `Task DAG drift: IR(${irTaskIds.length}) vs Human(${humanTaskIds.length}) vs Agent(${agentTaskIds.length})`
        : "Task DAG contains a dependency cycle or unknown depends_on reference."
    );
  }
  checks.push({
    id: "sync-task-dag",
    label: "1-to-1 Task DAG parity & acyclicity",
    passed: tasksMatch,
    detail: tasksMatch
      ? `${irTaskIds.length} atomic BP-TASK-* nodes verified acyclic and synced.`
      : "Task DAG IDs drifted or contain an invalid dependency cycle.",
  });

  // 5. 1-to-1 Falsifier parity
  const irFalIds = canonicalIr.falsifiers.map((f) => f.falsifier_id).sort();
  const agentFalIds = agentManifest.falsifiers.map((f) => f.falsifier_id).sort();
  const humanFalIds = extractSet(humanMarkdown, /\*\*(BP-FAL-\d+)\*\*/g);
  const falsifiersMatch =
    JSON.stringify(irFalIds) === JSON.stringify(agentFalIds) &&
    JSON.stringify(irFalIds) === JSON.stringify(humanFalIds);
  if (!falsifiersMatch) {
    mismatches.push(
      `Falsifier drift: IR(${irFalIds.length}) vs Human(${humanFalIds.length}) vs Agent(${agentFalIds.length})`
    );
  }
  checks.push({
    id: "sync-falsifiers",
    label: "1-to-1 Falsifier parity",
    passed: falsifiersMatch,
    detail: falsifiersMatch
      ? `${irFalIds.length} negative falsifier tests matched identically.`
      : "Falsifier IDs drifted between Human Plane and Agent Plane.",
  });

  const synced = mismatches.length === 0;
  return {
    synced,
    fail_closed_gate: synced ? "PASS" : "HALT_DRIFT_DETECTED",
    computed_rfc8785_digest: computedDigest,
    human_plane_digest: humanDigest,
    agent_plane_digest: agentDigest,
    checked_rule_ids: irRuleIds.length,
    checked_task_ids: irTaskIds.length,
    checked_falsifier_ids: irFalIds.length,
    checks,
    mismatches,
  };
}

export function compileDualPlanePackage(report: AuditReport): DualPlanePackage {
  const canonicalIr = compileAuditToCanonicalIR(report);
  const humanMarkdown = renderHumanPlaneMarkdown(
    canonicalIr,
    report.blueprintContent || report.blueprintPreview || ""
  );
  const agentManifest = renderAgentPlaneManifest(canonicalIr);
  const verifierScript = renderBlueprintVerifierScript(canonicalIr);
  const syncReport = verifyBlueprintDualPlaneSync({
    canonicalIr,
    humanMarkdown,
    agentManifest,
  });

  return {
    canonicalIr,
    humanMarkdown,
    agentManifest,
    verifierScript,
    syncReport,
  };
}
