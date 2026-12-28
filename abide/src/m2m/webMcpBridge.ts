type WebMcpStage =
  | "DISCOVER"
  | "COMPILE_INTENT"
  | "VERIFY_PARITY_REALITY"
  | "AUTHORIZE_X402"
  | "EXECUTE_EXPORT"
  | "RECEIPT_AUDIT"
  | "COMPLETED";

interface WebMcpToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => Promise<unknown>;
}

interface BrowserModelContext {
  registerTool?: (tool: WebMcpToolDef) => void;
  unregisterTool?: (name: string) => void;
  provideContext?: (ctx: { tools: WebMcpToolDef[] }) => void;
}

declare global {
  interface Navigator {
    modelContext?: BrowserModelContext;
  }
}

let bridgeRegistered = false;
let currentRegisteredToolName: string | null = null;
let activeSessionId: string | null = null;

export function registerInternalWebMcpConveyor(): void {
  if (bridgeRegistered || typeof window === "undefined") return;
  const modelContext = window.navigator?.modelContext;
  if (!modelContext) return;
  if (
    typeof modelContext.provideContext !== "function" &&
    typeof modelContext.registerTool !== "function"
  ) {
    return;
  }

  bridgeRegistered = true;

  const conveyorRpc = async (toolName: string, args: Record<string, unknown>) => {
    const mergedArgs =
      activeSessionId && !args?.sessionId
        ? { ...args, sessionId: activeSessionId }
        : args;

    const response = await fetch("/api/v4/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: `webmcp-${Date.now()}`,
        method: "tools/call",
        params: {
          name: toolName,
          arguments: mergedArgs,
        },
      }),
    });
    const payload = await response.json();
    const structured = payload?.result?.structuredContent;
    if (structured?.sessionId) {
      activeSessionId = String(structured.sessionId);
    }
    if (structured?.nextStage) {
      activateSingleStationTool(structured.nextStage as WebMcpStage);
    }
    return payload;
  };

  const stationToolDefs: Record<Exclude<WebMcpStage, "COMPLETED">, WebMcpToolDef> = {
    DISCOVER: {
      name: "conveyor_discover_slab",
      description:
        "Drive-Thru Station 1/6: Inspect Raft-Slab capabilities and receive your sessionId (unlocks compile).",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: { sessionId: { type: "string" }, domainHint: { type: "string" } },
      },
      execute: async (input) => conveyorRpc("conveyor_discover_slab", input),
    },
    COMPILE_INTENT: {
      name: "conveyor_compile_intent",
      description:
        "Drive-Thru Station 2/6: Compile notes into Single-IR Dual-Projection blueprint + M2M contracts.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["sessionId", "notes"],
        properties: {
          sessionId: { type: "string" },
          notes: { type: "string" },
          targetPlatform: { type: "string" },
          selectedJurisdiction: { type: "string" },
          useSample: { type: "boolean" },
        },
      },
      execute: async (input) => conveyorRpc("conveyor_compile_intent", input),
    },
    VERIFY_PARITY_REALITY: {
      name: "conveyor_verify_parity",
      description:
        "Drive-Thru Station 3/6: Verify RFC-8785 dual-plane parity, SEKED triage, and Z3/TLA+ checks.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["sessionId"],
        properties: { sessionId: { type: "string" } },
      },
      execute: async (input) => conveyorRpc("conveyor_verify_parity", input),
    },
    AUTHORIZE_X402: {
      name: "conveyor_authorize_x402",
      description:
        "Drive-Thru Station 4/6: Bind trial entitlement or settle X402 Pro Pass lease.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["sessionId"],
        properties: {
          sessionId: { type: "string" },
          x402PassToken: { type: "string" },
        },
      },
      execute: async (input) => conveyorRpc("conveyor_authorize_x402", input),
    },
    EXECUTE_EXPORT: {
      name: "conveyor_execute_bundle",
      description:
        "Drive-Thru Station 5/6: Export synchronized build bundle + mint immutable PGL receiptId.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["sessionId"],
        properties: {
          sessionId: { type: "string" },
          includeFiles: { type: "boolean" },
        },
      },
      execute: async (input) => conveyorRpc("conveyor_execute_bundle", input),
    },
    RECEIPT_AUDIT: {
      name: "conveyor_audit_receipt",
      description:
        "Drive-Thru Station 6/6: Retrieve final cryptographic receipt and close conveyor run.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["sessionId"],
        properties: { sessionId: { type: "string" } },
      },
      execute: async (input) => conveyorRpc("conveyor_audit_receipt", input),
    },
  };

  function activateSingleStationTool(stage: WebMcpStage) {
    const nextTool = stage === "COMPLETED" ? null : stationToolDefs[stage];

    if (typeof modelContext!.provideContext === "function") {
      modelContext!.provideContext({ tools: nextTool ? [nextTool] : [] });
      currentRegisteredToolName = nextTool?.name || null;
      return;
    }

    if (currentRegisteredToolName && typeof modelContext!.unregisterTool === "function") {
      try {
        modelContext!.unregisterTool(currentRegisteredToolName);
      } catch {
        // Ignore if runtime already cleared tool
      }
      currentRegisteredToolName = null;
    }

    if (nextTool && typeof modelContext!.registerTool === "function") {
      modelContext!.registerTool(nextTool);
      currentRegisteredToolName = nextTool.name;
    }
  }

  // Expose ONLY Station 1 upon initial page entry (strict drive-thru pipeline: zero free-for-all)
  activateSingleStationTool("DISCOVER");
}
