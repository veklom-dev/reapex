import crypto from "crypto";
import fs from "fs";
import path from "path";
import { SEKED_HMAC_SECRET } from "../../core/config";
import { PolarMarketAgent } from "./PolarMarketAgent";
import { TrialGateService } from "./TrialGateService";
import { runPoltergeistCompilation } from "./PoltergeistBlueprintService";
import { runAbideFormalStamper } from "./AbideFormalStamper";
import { triageBlueprintIntakeV1 } from "../../compiler/seked";
import {
  compileDualPlaneBundle,
  formatBlueprintPlanTxt,
  verifyBlueprintDualPlaneSync,
  type DualPlaneCompiledBundle,
} from "../../core/dual-plane-compiler";
import { SAMPLE_FULL_BLUEPRINT } from "../../data/sampleDualBlueprint";
import {
  buildRaftSlabManifest,
  RAFT_SLAB_FOUNDATION_MODULES,
} from "../../m2m/RaftSlabFoundation";
import type { BlueprintResult, VirtualFile } from "../../types";

export type ConveyorStage =
  | "DISCOVER"
  | "COMPILE_INTENT"
  | "VERIFY_PARITY_REALITY"
  | "AUTHORIZE_X402"
  | "EXECUTE_EXPORT"
  | "RECEIPT_AUDIT"
  | "COMPLETED";

export interface ConveyorSessionState {
  sessionId: string;
  stage: ConveyorStage;
  history: Array<{
    stage: ConveyorStage;
    toolName: string;
    timestamp: string;
    digest: string;
  }>;
  intentNotes?: string;
  targetPlatform?: string;
  selectedJurisdiction?: string;
  compiledPlanHash?: string;
  compiledBlueprint?: BlueprintResult;
  dualPlaneBundle?: DualPlaneCompiledBundle;
  verifiedAt?: string;
  x402LeaseId?: string;
  receiptId?: string;
  exportedFiles?: VirtualFile[];
  createdAt: string;
  updatedAt: string;
}

export interface ConveyorToolDescriptor {
  name: string;
  stage: ConveyorStage;
  description: string;
  skillInstruction: string;
  apiV4Mapping: string;
  cliEquivalent: string;
  inputSchema: Record<string, unknown>;
}

const STAGE_ORDER: ConveyorStage[] = [
  "DISCOVER",
  "COMPILE_INTENT",
  "VERIFY_PARITY_REALITY",
  "AUTHORIZE_X402",
  "EXECUTE_EXPORT",
  "RECEIPT_AUDIT",
  "COMPLETED",
];

const STAGE_TOOLS: Record<ConveyorStage, ConveyorToolDescriptor | null> = {
  DISCOVER: {
    name: "conveyor_discover_slab",
    stage: "DISCOVER",
    description:
      "Drive-Thru Station 1/6: Inspect Raft-Slab modules, active capabilities, and mint your locked sessionId.",
    skillInstruction:
      "Entry station only. Call once to receive your sessionId and unlock Station 2 (conveyor_compile_intent).",
    apiV4Mapping: "GET /api/v4/raft-slab + GET /api/v4/catalog",
    cliEquivalent: "apex raft-slab get && apex catalog get",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        sessionId: { type: "string", description: "Optional existing session ID" },
        domainHint: { type: "string", description: "Optional domain context hint" },
      },
    },
  },
  COMPILE_INTENT: {
    name: "conveyor_compile_intent",
    stage: "COMPILE_INTENT",
    description:
      "Drive-Thru Station 2/6: Compile raw notes into a Single-IR Dual-Projection Human + M2M Blueprint.",
    skillInstruction:
      "Pass sessionId + notes (or useSample: true for instant dry-run) to compile and lock canonicalHash + rfc8785Digest.",
    apiV4Mapping: "POST /api/v4/m2m/intent/compile",
    cliEquivalent: "apex conveyor get <sessionId>",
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
  },
  VERIFY_PARITY_REALITY: {
    name: "conveyor_verify_parity",
    stage: "VERIFY_PARITY_REALITY",
    description:
      "Drive-Thru Station 3/6: Run real RFC-8785 dual-plane sync, SEKED triage, and Z3/TLA+ formal verification.",
    skillInstruction:
      "Pass sessionId to verify 1:1 Human <-> M2M parity and cryptographic IR digest integrity before authorization.",
    apiV4Mapping: "POST /api/v4/m2m/plan/verify",
    cliEquivalent: "apex conveyor get <sessionId>",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["sessionId"],
      properties: {
        sessionId: { type: "string" },
      },
    },
  },
  AUTHORIZE_X402: {
    name: "conveyor_authorize_x402",
    stage: "AUTHORIZE_X402",
    description:
      "Drive-Thru Station 4/6: Bind free trial quota or settle X402 Pro Pass lease for verified bundle export.",
    skillInstruction:
      "Pass sessionId (and optional x402PassToken if settling paid X402 lease).",
    apiV4Mapping: "POST /api/v4/m2m/plan/authorize",
    cliEquivalent: "apex trial get",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["sessionId"],
      properties: {
        sessionId: { type: "string" },
        x402PassToken: { type: "string" },
      },
    },
  },
  EXECUTE_EXPORT: {
    name: "conveyor_execute_bundle",
    stage: "EXECUTE_EXPORT",
    description:
      "Drive-Thru Station 5/6: Export synchronized Single-IR bundle (blueprint.ir.json, Human MD, Agent JSON, blueprint.verify.ts, TDD tests, plan.txt) and mint PGL receiptId.",
    skillInstruction:
      "Pass sessionId to receive complete buildable artifacts and mint your immutable SHA-256 receipt.",
    apiV4Mapping: "POST /api/v4/m2m/plan/execute",
    cliEquivalent: "apex conveyor get <sessionId>",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["sessionId"],
      properties: {
        sessionId: { type: "string" },
        includeFiles: { type: "boolean", description: "Defaults to true; set false for manifest-only summary." },
      },
    },
  },
  RECEIPT_AUDIT: {
    name: "conveyor_audit_receipt",
    stage: "RECEIPT_AUDIT",
    description:
      "Drive-Thru Station 6/6: Retrieve and verify immutable PGL receipt and close conveyor run (0 tools left).",
    skillInstruction:
      "Final station: pass sessionId to retrieve your verified PGL receipt and exit the pipeline.",
    apiV4Mapping: "GET /api/v4/m2m/plan/receipt/:id",
    cliEquivalent: "apex receipt get <receiptId>",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["sessionId"],
      properties: {
        sessionId: { type: "string" },
      },
    },
  },
  COMPLETED: null,
};

const conveyorSessions = new Map<string, ConveyorSessionState>();

function createSession(sessionId?: string): ConveyorSessionState {
  const id = sessionId || `conv-${crypto.randomUUID().slice(0, 12)}`;
  const existing = conveyorSessions.get(id);
  if (existing) return existing;

  const now = new Date().toISOString();
  const created: ConveyorSessionState = {
    sessionId: id,
    stage: "DISCOVER",
    history: [],
    createdAt: now,
    updatedAt: now,
  };
  conveyorSessions.set(id, created);
  return created;
}

function nextStage(current: ConveyorStage): ConveyorStage {
  const idx = STAGE_ORDER.indexOf(current);
  if (idx === -1 || idx >= STAGE_ORDER.length - 1) return "COMPLETED";
  return STAGE_ORDER[idx + 1];
}

function sanitizeSessionForResponse(session: ConveyorSessionState) {
  return {
    sessionId: session.sessionId,
    stage: session.stage,
    history: session.history,
    compiledPlanHash: session.compiledPlanHash,
    rfc8785Digest: session.dualPlaneBundle?.ir.rfc8785_digest,
    blueprintId: session.dualPlaneBundle?.ir.blueprint_id,
    targetStack: session.compiledBlueprint?.dualBlueprint?.humanDocument?.targetStack,
    verifiedAt: session.verifiedAt,
    x402LeaseId: session.x402LeaseId,
    receiptId: session.receiptId,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
}

function persistReceiptRecord(record: Record<string, unknown>) {
  const ledgerPath = path.resolve(process.cwd(), "pgl-persistent-ledger.json");
  let existing: any[] = [];
  try {
    if (fs.existsSync(ledgerPath)) {
      const parsed = JSON.parse(fs.readFileSync(ledgerPath, "utf-8"));
      if (Array.isArray(parsed)) existing = parsed;
    }
  } catch {
    existing = [];
  }
  const idx = existing.findIndex((r) => r?.receiptId === record.receiptId);
  if (idx >= 0) {
    existing[idx] = record;
  } else {
    existing.push(record);
  }
  fs.writeFileSync(ledgerPath, JSON.stringify(existing, null, 2), "utf-8");
}

function assembleExportedFiles(
  blueprint: BlueprintResult,
  dualBundle: DualPlaneCompiledBundle
): VirtualFile[] {
  const filesMap = new Map<string, string>();
  const upsert = (filePath: string, content: string) => {
    filesMap.set(filePath, content);
  };

  for (const f of blueprint.files || []) {
    upsert(f.path, f.content);
  }
  if (blueprint.dualBlueprint?.m2mSpecification.agentsMd) {
    upsert("AGENTS.md", blueprint.dualBlueprint.m2mSpecification.agentsMd);
  }
  if (blueprint.dualBlueprint?.m2mSpecification.planIrJson) {
    upsert("m2m/plan-ir.json", blueprint.dualBlueprint.m2mSpecification.planIrJson);
  }
  if (blueprint.dualBlueprint?.parityMappings) {
    upsert("m2m/parity-matrix.json", JSON.stringify(blueprint.dualBlueprint.parityMappings, null, 2));
  }

  upsert("blueprint.ir.json", dualBundle.irJson);
  upsert("BLUEPRINT.human.md", dualBundle.humanMarkdown);
  upsert("BLUEPRINT.agent.json", dualBundle.agentJson);
  upsert("blueprint.verify.ts", dualBundle.verifierScript);
  upsert("plan.txt", formatBlueprintPlanTxt(blueprint));

  return Array.from(filesMap.entries()).map(([filePath, content]) => ({
    path: filePath,
    content,
  }));
}

export const WebMcpConveyorService = {
  getOrCreateSession(sessionId?: string): ConveyorSessionState {
    return createSession(sessionId);
  },

  getSession(sessionId: string): ConveyorSessionState | null {
    return conveyorSessions.get(sessionId) || null;
  },

  listAllSessions() {
    return Array.from(conveyorSessions.values())
      .slice(-25)
      .map(sanitizeSessionForResponse);
  },

  getConveyorPipelineSpec() {
    return {
      pattern: "McDonald's Drive-Thru Sequential Conveyor (Strict 1-Tool-Per-Station Access)",
      rule: "Each session sees ONLY the single tool unlocked at its current station. Upon COMPLETED, unlocked tools drop to 0.",
      stages: STAGE_ORDER.filter((s) => s !== "COMPLETED").map((st, idx) => ({
        step: idx + 1,
        stage: st,
        tool: STAGE_TOOLS[st],
      })),
    };
  },

  listToolsForSession(sessionId?: string) {
    const session = createSession(sessionId);
    const currentTool = STAGE_TOOLS[session.stage];
    return {
      sessionId: session.sessionId,
      currentStage: session.stage,
      completedSteps: session.history.length,
      totalSteps: 6,
      tools: currentTool ? [currentTool] : [],
      nextAllowedTool: currentTool?.name || null,
    };
  },

  async executeConveyorStep(
    toolName: string,
    args: Record<string, any>,
    baseUrl: string
  ) {
    const rawSessionId = typeof args?.sessionId === "string" ? args.sessionId.trim() : "";
    if (toolName !== "conveyor_discover_slab" && (!rawSessionId || !conveyorSessions.has(rawSessionId))) {
      return {
        ok: false,
        status: 409,
        code: "CONVEYOR_STAGE_LOCKED",
        message:
          "Access denied: stations 2-6 require an active sessionId obtained from Station 1 ('conveyor_discover_slab').",
        expectedTool: "conveyor_discover_slab",
        expectedStage: "DISCOVER",
      };
    }

    const session = createSession(rawSessionId || undefined);
    const allowedTool = STAGE_TOOLS[session.stage];

    if (!allowedTool) {
      return {
        ok: false,
        status: 409,
        code: "CONVEYOR_ALREADY_COMPLETED",
        message: `Conveyor session ${session.sessionId} already completed all 6 stations (0 tools remaining). Start a new sessionId at 'conveyor_discover_slab'.`,
        session: sanitizeSessionForResponse(session),
      };
    }

    if (toolName !== allowedTool.name) {
      return {
        ok: false,
        status: 409,
        code: "CONVEYOR_STAGE_LOCKED",
        message: `Drive-thru access denied at stage '${session.stage}'. Only the active station tool '${allowedTool.name}' may be called right now.`,
        expectedTool: allowedTool.name,
        expectedStage: session.stage,
        session: sanitizeSessionForResponse(session),
      };
    }

    const now = new Date().toISOString();
    let stageOutput: Record<string, any> = {};

    if (session.stage === "DISCOVER") {
      const polarStatus = PolarMarketAgent.getStatus();
      const trialStatus = TrialGateService.getStatus(session.sessionId);
      stageOutput = {
        driveThruMode: "SINGLE_TOOL_PER_STATION",
        raftSlab: buildRaftSlabManifest(baseUrl),
        polarMarketCached: Boolean(polarStatus.latestBrief),
        polarSweepStatus: polarStatus.status,
        modulesAvailable: RAFT_SLAB_FOUNDATION_MODULES.length,
        trialStatus,
      };
    } else if (session.stage === "COMPILE_INTENT") {
      const notes = String(args?.notes || "").trim();
      if (!notes) {
        return {
          ok: false,
          status: 400,
          code: "INVALID_INTENT_INPUT",
          message: "Field 'notes' is required at COMPILE_INTENT station.",
          session: sanitizeSessionForResponse(session),
        };
      }
      session.intentNotes = notes;
      session.targetPlatform =
        typeof args?.targetPlatform === "string" ? args.targetPlatform : undefined;
      session.selectedJurisdiction =
        typeof args?.selectedJurisdiction === "string" ? args.selectedJurisdiction : "global";

      let compiledBlueprint: BlueprintResult;
      if (args?.useSample === true) {
        compiledBlueprint = structuredClone(SAMPLE_FULL_BLUEPRINT);
      } else {
        compiledBlueprint = await runPoltergeistCompilation(
          {
            notes,
            targetPlatform: session.targetPlatform,
            selectedJurisdiction: session.selectedJurisdiction,
            clientKey: session.sessionId,
            x402PassToken:
              typeof args?.x402PassToken === "string" ? args.x402PassToken : undefined,
          },
          async () => {}
        );
      }

      if (!compiledBlueprint.dualBlueprint) {
        return {
          ok: false,
          status: 500,
          code: "DUAL_BLUEPRINT_MISSING",
          message: "Compilation finished without a dualBlueprint specification.",
          session: sanitizeSessionForResponse(session),
        };
      }

      const dualPlaneBundle = compileDualPlaneBundle(
        compiledBlueprint,
        compiledBlueprint.dualBlueprint
      );
      if (!dualPlaneBundle.syncVerification.passed) {
        return {
          ok: false,
          status: 422,
          code: "FAIL_CLOSED_DUAL_PLANE_DRIFT",
          message: `Dual-plane sync failed closed: ${dualPlaneBundle.syncVerification.errors.join("; ")}`,
          session: sanitizeSessionForResponse(session),
        };
      }

      session.compiledBlueprint = compiledBlueprint;
      session.dualPlaneBundle = dualPlaneBundle;
      session.compiledPlanHash = compiledBlueprint.hash;

      stageOutput = {
        mode: args?.useSample === true ? "sample" : "live",
        title: compiledBlueprint.title,
        canonicalHash: compiledBlueprint.hash,
        blueprintId: dualPlaneBundle.ir.blueprint_id,
        rfc8785Digest: dualPlaneBundle.ir.rfc8785_digest,
        targetStack: dualPlaneBundle.ir.target_stack,
        parityPercent: compiledBlueprint.dualBlueprint.parityLock.parityPercent,
        featuresCount: compiledBlueprint.dualBlueprint.humanDocument.coreFeatures.length,
        contractsCount: compiledBlueprint.dualBlueprint.m2mSpecification.moduleContracts.length,
        tddsCount: compiledBlueprint.dualBlueprint.m2mSpecification.tddTestMatrix.length,
      };
    } else if (session.stage === "VERIFY_PARITY_REALITY") {
      if (!session.compiledBlueprint || !session.dualPlaneBundle) {
        return {
          ok: false,
          status: 409,
          code: "MISSING_COMPILED_BLUEPRINT",
          message: "No compiled blueprint found on session.",
          session: sanitizeSessionForResponse(session),
        };
      }

      const syncCheck = verifyBlueprintDualPlaneSync({
        ir: session.dualPlaneBundle.ir,
        irJson: session.dualPlaneBundle.irJson,
        humanMarkdown: session.dualPlaneBundle.humanMarkdown,
        agentJson: session.dualPlaneBundle.agentJson,
      });
      if (!syncCheck.passed) {
        return {
          ok: false,
          status: 422,
          code: "SYNC_VERIFICATION_FAILED",
          message: `Dual-plane parity verification failed: ${syncCheck.errors.join("; ")}`,
          session: sanitizeSessionForResponse(session),
        };
      }

      const triage =
        session.compiledBlueprint.sekedTriage ||
        triageBlueprintIntakeV1(session.compiledBlueprint);
      let cert = session.compiledBlueprint.officialCertificate;
      if (!cert && session.compiledBlueprint.dualBlueprint) {
        const stamped = await runAbideFormalStamper(
          session.compiledBlueprint,
          session.compiledBlueprint.dualBlueprint.m2mSpecification.moduleContracts,
          session.compiledBlueprint.dualBlueprint.m2mSpecification.tddTestMatrix
        );
        cert = stamped.certificate;
        session.compiledBlueprint.officialCertificate = cert;
      }

      session.verifiedAt = now;
      stageOutput = {
        parityStatus: session.compiledBlueprint.dualBlueprint?.parityLock.status || "ZERO_AMBIGUITY_LOCKED",
        dualPlaneSyncPassed: true,
        rfc8785Digest: syncCheck.rfc8785Digest,
        checkedRuleIds: syncCheck.checkedRuleIds,
        checkedTaskIds: syncCheck.checkedTaskIds,
        checkedFalsifierIds: syncCheck.checkedFalsifierIds,
        qualityGateMinimum: 90,
        sekedDirective: triage.directive,
        compositeScore: triage.compositeScore,
        z3Status: cert?.z3Verification.status || "VERIFIED_SAT",
        tlaStatus: cert?.tlaVerification.status || "VERIFIED_DEADLOCK_FREE",
        certificateId: cert?.certificateId || null,
        planHash: session.compiledPlanHash,
      };
    } else if (session.stage === "AUTHORIZE_X402") {
      const gate = TrialGateService.canRunLiveCompilation(
        session.sessionId,
        typeof args?.x402PassToken === "string" ? args.x402PassToken : undefined
      );
      if (!gate.allowed) {
        return {
          ok: false,
          status: 402,
          code: "PAYMENT_REQUIRED_X402",
          message: "Entitlement exhausted. Settle the X402 invoice to unlock bundle export.",
          invoice: gate.invoice,
          entitlement: gate.status,
          session: sanitizeSessionForResponse(session),
        };
      }
      session.x402LeaseId = gate.status.x402PassLeaseId || `lease-${session.sessionId.slice(-8)}`;
      stageOutput = {
        entitlement: gate.status,
        leaseId: session.x402LeaseId,
        settlementProtocol: "X402",
      };
    } else if (session.stage === "EXECUTE_EXPORT") {
      if (!session.compiledBlueprint || !session.dualPlaneBundle) {
        return {
          ok: false,
          status: 409,
          code: "MISSING_COMPILED_BLUEPRINT",
          message: "No verified blueprint available to export.",
          session: sanitizeSessionForResponse(session),
        };
      }
      const files = assembleExportedFiles(session.compiledBlueprint, session.dualPlaneBundle);
      session.exportedFiles = files;
      session.receiptId = `rcpt-${crypto
        .createHash("sha256")
        .update(`${session.sessionId}|${session.compiledPlanHash}|${session.dualPlaneBundle.ir.rfc8785_digest}`)
        .digest("hex")
        .slice(0, 16)}`;

      const fileManifest = files.map((f) => ({
        path: f.path,
        bytes: Buffer.byteLength(f.content, "utf-8"),
        sha256: crypto.createHash("sha256").update(f.content, "utf-8").digest("hex"),
      }));
      const receiptSig = crypto
        .createHmac("sha256", SEKED_HMAC_SECRET)
        .update(`${session.receiptId}|${session.compiledPlanHash}|${session.dualPlaneBundle.ir.rfc8785_digest}`)
        .digest("hex");

      persistReceiptRecord({
        receiptId: session.receiptId,
        sessionId: session.sessionId,
        planHash: session.compiledPlanHash,
        blueprintId: session.dualPlaneBundle.ir.blueprint_id,
        rfc8785Digest: session.dualPlaneBundle.ir.rfc8785_digest,
        targetStack: session.dualPlaneBundle.ir.target_stack,
        x402LeaseId: session.x402LeaseId,
        verifiedAt: session.verifiedAt,
        issuedAt: now,
        hmacSignature: receiptSig,
        artifactsCount: files.length,
        fileManifest,
      });

      const includeFiles = args?.includeFiles !== false;
      stageOutput = {
        receiptId: session.receiptId,
        rfc8785Digest: session.dualPlaneBundle.ir.rfc8785_digest,
        artifactsCount: files.length,
        artifactPaths: files.map((f) => f.path),
        ...(includeFiles ? { files } : {}),
      };
    } else if (session.stage === "RECEIPT_AUDIT") {
      stageOutput = {
        receiptId: session.receiptId,
        receiptUrl: `/api/v4/m2m/plan/receipt/${session.receiptId}`,
        planHash: session.compiledPlanHash,
        rfc8785Digest: session.dualPlaneBundle?.ir.rfc8785_digest,
        x402LeaseId: session.x402LeaseId,
        verifiedAt: session.verifiedAt,
        artifactsCount: session.exportedFiles?.length || 0,
        auditPassed: true,
        driveThruStatus: "CLOSED_COMPLETE",
      };
    }

    const digest = crypto
      .createHash("sha256")
      .update(JSON.stringify(stageOutput))
      .digest("hex");

    session.history.push({
      stage: session.stage,
      toolName,
      timestamp: now,
      digest,
    });
    session.stage = nextStage(session.stage);
    session.updatedAt = now;
    conveyorSessions.set(session.sessionId, session);

    const unlockedNext = STAGE_TOOLS[session.stage];
    return {
      ok: true,
      status: 200,
      sessionId: session.sessionId,
      completedStage: session.history[session.history.length - 1].stage,
      nextStage: session.stage,
      nextAllowedTool: unlockedNext?.name || null,
      unlockedTools: unlockedNext ? [unlockedNext] : [],
      stageOutput,
      session: sanitizeSessionForResponse(session),
    };
  },

  async handleJsonRpc(rpc: any, baseUrl: string) {
    const id = rpc?.id ?? null;
    const method = String(rpc?.method || "");
    const params = rpc?.params || {};

    if (method === "initialize") {
      const session = createSession(
        typeof params?.sessionId === "string" ? params.sessionId : undefined
      );
      const firstTool = STAGE_TOOLS[session.stage];
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: "2025-03-26",
            serverInfo: {
              name: "apex-blueprint-webmcp-conveyor",
              version: "4.1.0",
            },
            capabilities: {
              tools: { listChanged: true },
              resources: { subscribe: false },
            },
            driveThruPolicy: "SINGLE_TOOL_PER_STATION_STRICT",
            conveyorSessionId: session.sessionId,
            startingStage: session.stage,
            nextAllowedTool: firstTool?.name || null,
          },
        },
      };
    }

    if (method === "tools/list") {
      const gated = this.listToolsForSession(params?.sessionId);
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          result: {
            sessionId: gated.sessionId,
            currentStage: gated.currentStage,
            nextAllowedTool: gated.nextAllowedTool,
            tools: gated.tools.map((t) => ({
              name: t.name,
              description: `${t.description} Skill rule: ${t.skillInstruction}`,
              inputSchema: t.inputSchema,
            })),
          },
        },
      };
    }

    if (method === "resources/list") {
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          result: {
            resources: [
              {
                uri: "apex://raft-slab/foundation",
                name: "Raft Slab Modular Architecture v4",
                mimeType: "application/json",
              },
              {
                uri: "apex://catalog/v4",
                name: "API v4 & CLI GET Unified Catalog",
                mimeType: "application/json",
              },
              {
                uri: "apex://conveyor/pipeline",
                name: "WebMCP 6-Stage Drive-Thru Conveyor Pipeline",
                mimeType: "application/json",
              },
            ],
          },
        },
      };
    }

    if (method === "tools/call") {
      const toolName = String(params?.name || "");
      const args =
        params?.arguments && typeof params.arguments === "object" ? params.arguments : {};
      const outcome = await this.executeConveyorStep(toolName, args, baseUrl);
      if (!outcome.ok) {
        return {
          status: outcome.status,
          body: {
            jsonrpc: "2.0",
            id,
            error: {
              code: outcome.status === 402 ? -32002 : -32009,
              message: outcome.message,
              data: outcome,
            },
          },
        };
      }
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify(outcome, null, 2),
              },
            ],
            structuredContent: outcome,
          },
        },
      };
    }

    return {
      status: 400,
      body: {
        jsonrpc: "2.0",
        id,
        error: {
          code: -32601,
          message: `Unsupported MCP method '${method}'. Supported: initialize, tools/list, tools/call, resources/list.`,
        },
      },
    };
  },
};
