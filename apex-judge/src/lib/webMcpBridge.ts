import type { AuditReport, MachinePipelineStage } from "../types/audit";
import { compileDualPlanePackage } from "./dualPlaneCompiler";

export interface WebMcpToolRegistration {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    additionalProperties: false;
    properties: Record<string, Record<string, unknown>>;
    required?: string[];
  };
  annotations: {
    readOnlyHint: boolean;
    destructiveHint: boolean;
    idempotentHint: boolean;
    openWorldHint: boolean;
  };
  execute: (args: Record<string, unknown>) => Promise<unknown>;
}

interface NavigatorModelContext {
  provideContext?: (ctx: { tools: WebMcpToolRegistration[] }) => void;
  registerTool?: (tool: WebMcpToolRegistration) => void;
  unregisterTool?: (name: string) => void;
  clearContext?: () => void;
}

export interface ApexWebMcpSnapshot {
  protocol: "webmcp-stage-gated-v1";
  stage: MachinePipelineStage;
  manifestUrl: string;
  mcpEndpoint: string;
  activeTools: Array<{
    name: string;
    description: string;
    annotations: WebMcpToolRegistration["annotations"];
  }>;
  callTool: (name: string, args?: Record<string, unknown>) => Promise<unknown>;
}

declare global {
  interface Window {
    __APEX_WEBMCP__?: ApexWebMcpSnapshot;
  }
}

async function callServerMcp(
  toolName: string,
  args: Record<string, unknown>,
  leaseToken?: string
): Promise<unknown> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (leaseToken) {
    headers["X-Apex-Lease-Token"] = leaseToken;
  }
  const response = await fetch("/api/mcp", {
    method: "POST",
    headers,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: `webmcp-${Date.now()}`,
      method: "tools/call",
      params: {
        name: toolName,
        arguments: args,
      },
    }),
  });
  return response.json();
}

/**
 * Dynamically exposes ONLY the tools permitted for the current UI/pipeline stage
 * to browser-based AI agents via WebMCP (navigator.modelContext) and window.__APEX_WEBMCP__.
 * Enforces capability subtraction — agents never get free-for-all access to every tool at once.
 */
export function syncScopedWebMcpTools(context: {
  selectedReport: AuditReport | null;
}): ApexWebMcpSnapshot {
  const { selectedReport } = context;

  const stage: MachinePipelineStage = !selectedReport
    ? "INTAKE"
    : selectedReport.verdict === "PASS"
    ? "PICKUP"
    : "REMEDIATE";

  const tools: WebMcpToolRegistration[] = [];

  if (stage === "INTAKE") {
    tools.push(
      {
        name: "apex_session_open",
        description:
          "Open a time-bounded, single-job machine lease for Apex Judge (Window 1: Intake).",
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
            agent_id: { type: "string" },
            intent: { type: "string", enum: ["audit_and_compile", "verify_only"] },
          },
          required: ["agent_id"],
        },
        execute: (args) => callServerMcp("apex_session_open", args),
      },
      {
        name: "apex_rubric_contract",
        description:
          "Read the compact 100-point rubric floors and 13 Zero Tolerance Iron Law IDs.",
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
        execute: () => callServerMcp("apex_rubric_contract", {}),
      }
    );
  } else if (stage === "REMEDIATE" && selectedReport) {
    tools.push(
      {
        name: "apex_get_active_remediation_ir",
        description:
          "Read failing invariants, blockers, and ordered remediation tasks for the active rejected blueprint.",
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
        execute: async () => {
          const pkg = compileDualPlanePackage(selectedReport);
          return {
            audit_id: selectedReport.id,
            rfc8785_digest: pkg.canonicalIr.rfc8785_digest,
            failing_invariants: pkg.canonicalIr.invariants.filter(
              (i) => i.status === "fail"
            ),
            tasks: pkg.canonicalIr.tasks,
          };
        },
      },
      {
        name: "apex_request_auto_tweak",
        description:
          "Request an upgraded blueprint patch resolving active blockers on the current rejected audit.",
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
            mode: { type: "string", enum: ["hybrid-ai", "deterministic-static"] },
          },
        },
        execute: async (args) => {
          const res = await fetch("/api/ota/tweak", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              auditId: selectedReport.id,
              mode:
                args.mode === "hybrid-ai" || args.mode === "deterministic-static"
                  ? args.mode
                  : "deterministic-static",
            }),
          });
          return res.json();
        },
      }
    );
  } else if (stage === "PICKUP" && selectedReport) {
    tools.push(
      {
        name: "apex_pickup_dual_plane_bundle",
        description:
          "Retrieve the RFC-8785 synced Single-IR Dual-Projection bundle (blueprint.ir.json, BLUEPRINT.human.md, BLUEPRINT.agent.json, blueprint.verify.ts) for the certified PASS blueprint.",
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
        execute: async () => compileDualPlanePackage(selectedReport),
      },
      {
        name: "apex_verify_active_dual_plane_sync",
        description:
          "Run fail-closed verifyBlueprintDualPlaneSync() on the active certified blueprint.",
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
        execute: async () => compileDualPlanePackage(selectedReport).syncReport,
      }
    );
  }

  const snapshot: ApexWebMcpSnapshot = {
    protocol: "webmcp-stage-gated-v1",
    stage,
    manifestUrl: "/.well-known/mcp.json",
    mcpEndpoint: "/api/mcp",
    activeTools: tools.map((t) => ({
      name: t.name,
      description: t.description,
      annotations: t.annotations,
    })),
    callTool: async (name: string, args: Record<string, unknown> = {}) => {
      const target = tools.find((t) => t.name === name);
      if (!target) {
        throw new Error(
          `CAPABILITY_OUT_OF_STAGE: Tool "${name}" is not exposed in WebMCP stage "${stage}". Allowed: ${tools
            .map((t) => t.name)
            .join(", ")}`
        );
      }
      return target.execute(args);
    },
  };

  if (typeof window !== "undefined") {
    window.__APEX_WEBMCP__ = snapshot;
    const nav = navigator as Navigator & { modelContext?: NavigatorModelContext };
    if (nav.modelContext) {
      try {
        if (typeof nav.modelContext.provideContext === "function") {
          nav.modelContext.provideContext({ tools });
        } else {
          nav.modelContext.clearContext?.();
          for (const tool of tools) {
            nav.modelContext.registerTool?.(tool);
          }
        }
      } catch {
        // Ignore experimental browser WebMCP runtime errors
      }
    }
  }

  return snapshot;
}
