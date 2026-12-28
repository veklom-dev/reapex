import crypto from "node:crypto";
import {
  compileDualPlanePackage,
  verifyBlueprintDualPlaneSync,
} from "../lib/dualPlaneCompiler";
import {
  PASSING_TOTAL_THRESHOLD,
  RUBRIC_CATEGORIES,
  ZERO_TOLERANCE_GATES,
} from "../lib/standardsCatalog";
import type {
  AgentPlaneManifest,
  AuditMode,
  AuditReport,
  AuditSubmission,
  BlueprintCanonicalIR,
  MachineLeaseSummary,
  MachinePipelineStage,
  MachineToolDescriptor,
  TargetStack,
  TweakBlueprintResponse,
} from "../types/audit";

interface InternalLease {
  leaseId: string;
  token: string;
  agentId: string;
  intent: "audit_and_compile" | "verify_only";
  stage: MachinePipelineStage;
  auditId?: string;
  verdict?: AuditReport["verdict"];
  createdAtMs: number;
  expiresAtMs: number;
  stepsExecuted: number;
  lastAction?: string;
}

export interface MachinePipelineDependencies {
  runAudit: (submission: AuditSubmission) => Promise<AuditReport>;
  runTweak: (report: AuditReport, mode?: AuditMode) => Promise<TweakBlueprintResponse>;
  getAuditById: (id: string) => AuditReport | undefined;
}

export interface ScopedToolCallResult {
  ok: boolean;
  httpStatus: number;
  errorCode?: string;
  error?: string;
  stage: MachinePipelineStage;
  nextAllowedTools: string[];
  leaseToken?: string;
  lease?: MachineLeaseSummary;
  data?: unknown;
}

const LEASE_TTL_MS = 5 * 60 * 1000; // 5-minute fast in-and-out service lease

export const MACHINE_TOOL_CATALOG: MachineToolDescriptor[] = [
  {
    name: "apex_session_open",
    title: "Open Scoped Machine Lease (Window 1: Intake)",
    description:
      "Opens a single-job, time-bounded least-privilege machine session. Returns a scoped leaseToken that unlocks ONLY the next required pipeline stage.",
    allowedStages: ["INTAKE"],
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        agent_id: { type: "string", description: "Caller agent identifier" },
        intent: {
          type: "string",
          enum: ["audit_and_compile", "verify_only"],
          description: "Job intent controlling which pipeline stages can be unlocked",
        },
      },
      required: ["agent_id"],
    },
  },
  {
    name: "apex_rubric_contract",
    title: "Read Scoring Floors & Iron Laws Contract",
    description:
      "Returns the compact machine-readable 100-point rubric floors and 13 Zero Tolerance Iron Law IDs.",
    allowedStages: ["INTAKE", "AUDIT", "REMEDIATE"],
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {},
    },
  },
  {
    name: "apex_submit_audit",
    title: "Submit Blueprint for Independent Grading (Window 2: Audit)",
    description:
      "Grades a blueprint or code artifact independently. Automatically transitions the lease to PICKUP on PASS (>=90.0) or REMEDIATE on REVISE/REJECT.",
    allowedStages: ["AUDIT"],
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        project_name: { type: "string" },
        blueprint_content: { type: "string" },
        target_stack: {
          type: "string",
          enum: [
            "react-native-expo",
            "web-fullstack",
            "systems-architecture",
            "veklom-raft-api-mcp",
            "spatial-kinetic-3d-ide",
          ],
        },
        artifact_stage: {
          type: "string",
          enum: [
            "design-spec",
            "implementation-plan",
            "code-implementation",
            "agent-skill",
          ],
        },
        blueprint_version: { type: "string" },
        audit_mode: {
          type: "string",
          enum: ["hybrid-ai", "deterministic-static"],
        },
        source_app: { type: "string" },
      },
      required: ["project_name", "blueprint_content"],
    },
  },
  {
    name: "apex_get_remediation_ir",
    title: "Read Structured Remediation Invariants (Window 3: Remediate)",
    description:
      "Returns only the failing invariants, blockers, and canonical remediation tasks for the leased audit.",
    allowedStages: ["REMEDIATE"],
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {},
    },
  },
  {
    name: "apex_auto_tweak",
    title: "Generate Upgraded Blueprint Patch (Window 3: Remediate)",
    description:
      "Upgrades the failing blueprint bound to this lease to eliminate blockers and advances the lease back to AUDIT for verification re-grading.",
    allowedStages: ["REMEDIATE"],
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        mode: {
          type: "string",
          enum: ["hybrid-ai", "deterministic-static"],
        },
      },
    },
  },
  {
    name: "apex_compile_dual_plane",
    title: "Compile Two-Plane Proof-Carrying Package (Window 4: Pickup)",
    description:
      "Deterministically compiles the certified PASS blueprint into blueprint.ir.json, BLUEPRINT.human.md, BLUEPRINT.agent.json, and blueprint.verify.ts with RFC-8785 SHA-256 parity.",
    allowedStages: ["PICKUP"],
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {},
    },
  },
  {
    name: "apex_verify_dual_plane_sync",
    title: "Verify RFC-8785 Dual-Plane Sync Parity (Hard Gate)",
    description:
      "Fail-closed cryptographic verification gate proving bit-for-bit RFC-8785 digest and 1-to-1 rule/task/falsifier parity between Human Plane and Agent Plane.",
    allowedStages: ["INTAKE", "PICKUP"],
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        canonical_ir: { type: "object" },
        human_markdown: { type: "string" },
        agent_manifest: { type: "object" },
      },
      required: ["canonical_ir", "human_markdown", "agent_manifest"],
    },
  },
  {
    name: "apex_session_close",
    title: "Close & Revoke Scoped Machine Lease (Exit)",
    description:
      "Immediately revokes the scoped machine lease so no lingering tool capability remains open.",
    allowedStages: ["AUDIT", "REMEDIATE", "PICKUP"],
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {},
    },
  },
];

export function getAllowedToolsForStage(
  stage: MachinePipelineStage
): MachineToolDescriptor[] {
  return MACHINE_TOOL_CATALOG.filter((tool) => tool.allowedStages.includes(stage));
}

function validateStrictArgs(
  tool: MachineToolDescriptor,
  rawArgs: unknown
): { ok: true; args: Record<string, unknown> } | { ok: false; error: string } {
  if (rawArgs === undefined || rawArgs === null) {
    if (tool.inputSchema.required && tool.inputSchema.required.length > 0) {
      return {
        ok: false,
        error: `Missing required parameters: ${tool.inputSchema.required.join(", ")}`,
      };
    }
    return { ok: true, args: {} };
  }
  if (typeof rawArgs !== "object" || Array.isArray(rawArgs)) {
    return { ok: false, error: "Tool arguments must be a strict JSON object." };
  }
  const obj = rawArgs as Record<string, unknown>;
  const allowedKeys = new Set(Object.keys(tool.inputSchema.properties));
  const extraKeys = Object.keys(obj).filter((k) => !allowedKeys.has(k));
  if (extraKeys.length > 0) {
    return {
      ok: false,
      error: `Strict schema rejected unknown argument(s) (additionalProperties: false): ${extraKeys.join(", ")}`,
    };
  }
  for (const reqKey of tool.inputSchema.required || []) {
    const val = obj[reqKey];
    if (val === undefined || val === null || (typeof val === "string" && !val.trim())) {
      return {
        ok: false,
        error: `Missing required parameter "${reqKey}".`,
      };
    }
  }
  return { ok: true, args: obj };
}

export class ScopedMachinePipeline {
  private readonly leasesByToken = new Map<string, InternalLease>();
  private readonly recentLeases: InternalLease[] = [];
  private readonly deps: MachinePipelineDependencies;

  constructor(deps: MachinePipelineDependencies) {
    this.deps = deps;
  }

  private summarizeLease(lease: InternalLease): MachineLeaseSummary {
    return {
      leaseId: lease.leaseId,
      agentId: lease.agentId,
      intent: lease.intent,
      stage: lease.stage,
      allowedTools: getAllowedToolsForStage(lease.stage).map((t) => t.name),
      auditId: lease.auditId,
      verdict: lease.verdict,
      createdAt: new Date(lease.createdAtMs).toISOString(),
      expiresAt: new Date(lease.expiresAtMs).toISOString(),
      stepsExecuted: lease.stepsExecuted,
      lastAction: lease.lastAction,
    };
  }

  private resolveLease(token?: string): {
    stage: MachinePipelineStage;
    lease?: InternalLease;
    expired?: boolean;
  } {
    if (!token || !token.trim()) {
      return { stage: "INTAKE" };
    }
    const found = this.leasesByToken.get(token.trim());
    if (!found) {
      return { stage: "INTAKE" };
    }
    if (Date.now() > found.expiresAtMs && found.stage !== "CLOSED") {
      found.stage = "CLOSED";
      found.lastAction = "lease.expired";
      return { stage: "CLOSED", lease: found, expired: true };
    }
    return { stage: found.stage, lease: found };
  }

  public listToolsForToken(token?: string): {
    stage: MachinePipelineStage;
    tools: MachineToolDescriptor[];
    lease?: MachineLeaseSummary;
  } {
    const resolved = this.resolveLease(token);
    return {
      stage: resolved.stage,
      tools: getAllowedToolsForStage(resolved.stage),
      lease: resolved.lease ? this.summarizeLease(resolved.lease) : undefined,
    };
  }

  public listRecentSessions(): MachineLeaseSummary[] {
    const now = Date.now();
    for (const lease of this.recentLeases) {
      if (now > lease.expiresAtMs && lease.stage !== "CLOSED") {
        lease.stage = "CLOSED";
        lease.lastAction = "lease.expired";
      }
    }
    return this.recentLeases.slice(0, 15).map((l) => this.summarizeLease(l));
  }

  public async callTool(
    toolName: string,
    rawArgs: unknown,
    leaseToken?: string
  ): Promise<ScopedToolCallResult> {
    const resolved = this.resolveLease(leaseToken);
    const currentStage = resolved.stage;
    const allowedTools = getAllowedToolsForStage(currentStage);
    const allowedNames = allowedTools.map((t) => t.name);

    const descriptor = MACHINE_TOOL_CATALOG.find((t) => t.name === toolName);
    if (!descriptor) {
      return {
        ok: false,
        httpStatus: 404,
        errorCode: "TOOL_NOT_FOUND",
        error: `Unknown tool "${toolName}".`,
        stage: currentStage,
        nextAllowedTools: allowedNames,
      };
    }

    if (resolved.expired) {
      return {
        ok: false,
        httpStatus: 401,
        errorCode: "LEASE_EXPIRED",
        error: "Scoped machine lease expired. Open a fresh session via apex_session_open.",
        stage: "CLOSED",
        nextAllowedTools: [],
      };
    }

    // Hard server-side stage enforcement (capability subtraction — zero free-for-all)
    if (!descriptor.allowedStages.includes(currentStage)) {
      return {
        ok: false,
        httpStatus: 403,
        errorCode: "CAPABILITY_OUT_OF_STAGE",
        error: `Tool "${toolName}" is not permitted in pipeline stage "${currentStage}". Permitted tools now: ${
          allowedNames.length > 0 ? allowedNames.join(", ") : "NONE (session closed)"
        }.`,
        stage: currentStage,
        nextAllowedTools: allowedNames,
        lease: resolved.lease ? this.summarizeLease(resolved.lease) : undefined,
      };
    }

    // Strict additionalProperties: false argument validation
    const validation = validateStrictArgs(descriptor, rawArgs);
    if (!validation.ok) {
      return {
        ok: false,
        httpStatus: 400,
        errorCode: "INVALID_SCHEMA_ARGS",
        error: validation.error,
        stage: currentStage,
        nextAllowedTools: allowedNames,
        lease: resolved.lease ? this.summarizeLease(resolved.lease) : undefined,
      };
    }

    const args = validation.args;

    switch (toolName) {
      case "apex_session_open": {
        const agentId = String(args.agent_id).trim().slice(0, 64);
        const intent =
          args.intent === "verify_only" ? "verify_only" : "audit_and_compile";
        const now = Date.now();
        const leaseId = `LSE-${now.toString(36).toUpperCase()}-${crypto
          .randomBytes(2)
          .toString("hex")
          .toUpperCase()}`;
        const token = `apx_lse_${crypto.randomBytes(18).toString("hex")}`;
        const nextStage: MachinePipelineStage =
          intent === "verify_only" ? "PICKUP" : "AUDIT";

        const lease: InternalLease = {
          leaseId,
          token,
          agentId,
          intent,
          stage: nextStage,
          createdAtMs: now,
          expiresAtMs: now + LEASE_TTL_MS,
          stepsExecuted: 1,
          lastAction: "apex_session_open",
        };
        this.leasesByToken.set(token, lease);
        this.recentLeases.unshift(lease);
        if (this.recentLeases.length > 40) {
          this.recentLeases.pop();
        }

        return {
          ok: true,
          httpStatus: 200,
          stage: lease.stage,
          nextAllowedTools: getAllowedToolsForStage(lease.stage).map((t) => t.name),
          leaseToken: token,
          lease: this.summarizeLease(lease),
          data: {
            lease_id: leaseId,
            lease_token: token,
            stage: lease.stage,
            expires_in_seconds: Math.floor(LEASE_TTL_MS / 1000),
            next_allowed_tools: getAllowedToolsForStage(lease.stage).map((t) => t.name),
          },
        };
      }

      case "apex_rubric_contract": {
        return {
          ok: true,
          httpStatus: 200,
          stage: currentStage,
          nextAllowedTools: allowedNames,
          lease: resolved.lease ? this.summarizeLease(resolved.lease) : undefined,
          data: {
            passing_total_floor: PASSING_TOTAL_THRESHOLD,
            categories: RUBRIC_CATEGORIES.map((c) => ({
              id: c.id,
              max_points: c.maxPoints,
              min_required: c.minRequired,
            })),
            zero_tolerance_gates: ZERO_TOLERANCE_GATES.map((g) => ({
              code: g.code,
              label: g.label,
            })),
          },
        };
      }

      case "apex_submit_audit": {
        const lease = resolved.lease!;
        const submission: AuditSubmission = {
          projectName: String(args.project_name).trim(),
          blueprintContent: String(args.blueprint_content).trim(),
          sourceApp: String(args.source_app || `WebMCP:${lease.agentId}`),
          targetStack: (args.target_stack as TargetStack) || "react-native-expo",
          artifactStage:
            (args.artifact_stage as AuditSubmission["artifactStage"]) || "design-spec",
          blueprintVersion: String(args.blueprint_version || "1.0.0"),
          auditMode:
            args.audit_mode === "hybrid-ai" ? "hybrid-ai" : "deterministic-static",
          previousAuditId: lease.auditId,
          previousScore: lease.auditId
            ? this.deps.getAuditById(lease.auditId)?.totalScore
            : undefined,
        };

        const report = await this.deps.runAudit(submission);
        const compiled = compileDualPlanePackage(report);

        lease.auditId = report.id;
        lease.verdict = report.verdict;
        lease.stepsExecuted += 1;
        lease.lastAction = `apex_submit_audit:${report.verdict}`;
        lease.stage = report.verdict === "PASS" ? "PICKUP" : "REMEDIATE";

        const nextTools = getAllowedToolsForStage(lease.stage).map((t) => t.name);
        return {
          ok: true,
          httpStatus: 200,
          stage: lease.stage,
          nextAllowedTools: nextTools,
          lease: this.summarizeLease(lease),
          data: {
            audit_id: report.id,
            verdict: report.verdict,
            total_score: report.totalScore,
            score_delta: report.scoreDelta,
            zero_tolerance_passed: report.zeroTolerancePassed,
            rfc8785_digest: compiled.canonicalIr.rfc8785_digest,
            blocker_count: report.violations.filter((v) => v.zeroToleranceBlocker).length,
            summary: report.summary,
            next_stage: lease.stage,
            next_allowed_tools: nextTools,
          },
        };
      }

      case "apex_get_remediation_ir": {
        const lease = resolved.lease!;
        const report = lease.auditId ? this.deps.getAuditById(lease.auditId) : undefined;
        if (!report) {
          return {
            ok: false,
            httpStatus: 404,
            errorCode: "AUDIT_NOT_FOUND",
            error: "No active audit is bound to this lease.",
            stage: lease.stage,
            nextAllowedTools: allowedNames,
          };
        }
        const compiled = compileDualPlanePackage(report);
        lease.stepsExecuted += 1;
        lease.lastAction = "apex_get_remediation_ir";
        return {
          ok: true,
          httpStatus: 200,
          stage: lease.stage,
          nextAllowedTools: allowedNames,
          lease: this.summarizeLease(lease),
          data: {
            audit_id: report.id,
            rfc8785_digest: compiled.canonicalIr.rfc8785_digest,
            failing_invariants: compiled.canonicalIr.invariants.filter(
              (i) => i.status === "fail"
            ),
            remediation_tasks: compiled.canonicalIr.tasks,
            scope_boundaries: compiled.canonicalIr.scope_boundaries,
          },
        };
      }

      case "apex_auto_tweak": {
        const lease = resolved.lease!;
        const report = lease.auditId ? this.deps.getAuditById(lease.auditId) : undefined;
        if (!report) {
          return {
            ok: false,
            httpStatus: 404,
            errorCode: "AUDIT_NOT_FOUND",
            error: "No active audit is bound to this lease.",
            stage: lease.stage,
            nextAllowedTools: allowedNames,
          };
        }
        const forcedMode =
          args.mode === "hybrid-ai" || args.mode === "deterministic-static"
            ? (args.mode as AuditMode)
            : "deterministic-static";
        const tweak = await this.deps.runTweak(report, forcedMode);
        lease.stepsExecuted += 1;
        lease.lastAction = "apex_auto_tweak";
        // Return strictly to AUDIT window to prove the fix passes >= 90
        lease.stage = "AUDIT";

        const nextTools = getAllowedToolsForStage(lease.stage).map((t) => t.name);
        return {
          ok: true,
          httpStatus: 200,
          stage: lease.stage,
          nextAllowedTools: nextTools,
          lease: this.summarizeLease(lease),
          data: {
            tweaked_version: tweak.tweakedVersion,
            changes_applied: tweak.changesApplied,
            tweaked_content: tweak.tweakedContent,
            next_stage: lease.stage,
            next_allowed_tools: nextTools,
          },
        };
      }

      case "apex_compile_dual_plane": {
        const lease = resolved.lease!;
        const report = lease.auditId ? this.deps.getAuditById(lease.auditId) : undefined;
        if (!report || report.verdict !== "PASS") {
          return {
            ok: false,
            httpStatus: 409,
            errorCode: "NOT_CERTIFIED_PASS",
            error: "Dual-plane pickup requires a certified PASS audit bound to this lease.",
            stage: lease.stage,
            nextAllowedTools: allowedNames,
          };
        }
        const pkg = compileDualPlanePackage(report);
        lease.stepsExecuted += 1;
        lease.lastAction = "apex_compile_dual_plane";
        return {
          ok: true,
          httpStatus: 200,
          stage: lease.stage,
          nextAllowedTools: allowedNames,
          lease: this.summarizeLease(lease),
          data: {
            blueprint_ir_json: pkg.canonicalIr,
            blueprint_human_md: pkg.humanMarkdown,
            blueprint_agent_json: pkg.agentManifest,
            blueprint_verify_ts: pkg.verifierScript,
            sync_report: pkg.syncReport,
          },
        };
      }

      case "apex_verify_dual_plane_sync": {
        const report = verifyBlueprintDualPlaneSync({
          canonicalIr: args.canonical_ir as BlueprintCanonicalIR,
          humanMarkdown: String(args.human_markdown),
          agentManifest: args.agent_manifest as AgentPlaneManifest,
        });
        if (resolved.lease) {
          resolved.lease.stepsExecuted += 1;
          resolved.lease.lastAction = `apex_verify_dual_plane_sync:${report.fail_closed_gate}`;
        }
        return {
          ok: report.synced,
          httpStatus: report.synced ? 200 : 409,
          errorCode: report.synced ? undefined : "DUAL_PLANE_DRIFT_DETECTED",
          error: report.synced ? undefined : report.mismatches.join("; "),
          stage: currentStage,
          nextAllowedTools: allowedNames,
          lease: resolved.lease ? this.summarizeLease(resolved.lease) : undefined,
          data: report,
        };
      }

      case "apex_session_close": {
        const lease = resolved.lease!;
        lease.stage = "CLOSED";
        lease.stepsExecuted += 1;
        lease.lastAction = "apex_session_close";
        return {
          ok: true,
          httpStatus: 200,
          stage: "CLOSED",
          nextAllowedTools: [],
          lease: this.summarizeLease(lease),
          data: {
            closed: true,
            lease_id: lease.leaseId,
            steps_executed: lease.stepsExecuted,
          },
        };
      }

      default:
        return {
          ok: false,
          httpStatus: 404,
          errorCode: "TOOL_NOT_FOUND",
          error: `Unhandled tool "${toolName}".`,
          stage: currentStage,
          nextAllowedTools: allowedNames,
        };
    }
  }
}
