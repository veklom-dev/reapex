export interface RaftSlabModuleSpec {
  id: string;
  name: string;
  layer: "FOUNDATION" | "CONTRACT" | "ECONOMY" | "CONVEYOR" | "VERIFICATION";
  provides: string[];
  consumes: string[];
  interconnectProtocol: string;
  apiV4Endpoint: string;
  cliGetCommand: string;
}

export const RAFT_SLAB_VERSION = "4.0.0";

export const RAFT_SLAB_FOUNDATION_MODULES: RaftSlabModuleSpec[] = [
  {
    id: "slab-identity-policy",
    name: "Identity, Jurisdiction & Truth Gate",
    layer: "FOUNDATION",
    provides: ["tenant.identity", "jurisdiction.profile", "reality.grounding"],
    consumes: [],
    interconnectProtocol: "Interlink-CAPI v4 / Ed25519 Attestation",
    apiV4Endpoint: "/api/v4/raft-slab",
    cliGetCommand: "apex raft-slab get",
  },
  {
    id: "slab-m2m-contracts",
    name: "Zero-Drift Dual-Parity Contract Engine",
    layer: "CONTRACT",
    provides: ["human.blueprint", "m2m.plan_ir", "parity.matrix"],
    consumes: ["tenant.identity", "reality.grounding"],
    interconnectProtocol: "PlanIR v4.02 + AGENTS.md Lock",
    apiV4Endpoint: "/api/v4/m2m/intent/compile",
    cliGetCommand: "apex catalog get",
  },
  {
    id: "slab-x402-settlement",
    name: "X402 Programmable Escrow & Solvency Floor",
    layer: "ECONOMY",
    provides: ["x402.quote", "x402.lease", "x402.margin_guard"],
    consumes: ["m2m.plan_ir", "tenant.identity"],
    interconnectProtocol: "HTTP 402 + Base L2 USDC / Stripe Escrow",
    apiV4Endpoint: "/api/v4/m2m/plan/authorize",
    cliGetCommand: "apex trial get",
  },
  {
    id: "slab-webmcp-conveyor",
    name: "WebMCP Deterministic Conveyor-Belt Router",
    layer: "CONVEYOR",
    provides: ["mcp.tools.gated", "conveyor.stage_lock", "agent.skill_step"],
    consumes: ["m2m.plan_ir", "x402.lease"],
    interconnectProtocol: "WebMCP JSON-RPC 2.0 (Stage-Locked)",
    apiV4Endpoint: "/api/v4/conveyor",
    cliGetCommand: "apex conveyor get",
  },
  {
    id: "slab-verification-gate",
    name: "90+ Quality Control & Cryptographic Proof Gate",
    layer: "VERIFICATION",
    provides: ["quality.scorecard_90", "receipt.sha256", "seked.triage"],
    consumes: ["m2m.plan_ir", "x402.margin_guard"],
    apiV4Endpoint: "/api/v4/m2m/plan/receipt",
    cliGetCommand: "apex receipt get <id>",
    interconnectProtocol: "SHA-256 Canonical Proof + Z3/TLA+ Invariant Check",
  },
];

export function buildRaftSlabManifest(baseUrl: string) {
  return {
    slabVersion: RAFT_SLAB_VERSION,
    philosophy:
      "Structural Raft Slab foundation: every software module connects over typed, deterministic boundaries so independent systems compose seamlessly without fragmentation.",
    entrypoint: baseUrl,
    interconnectStandard: "Interlink-CAPI / API v4 + WebMCP Conveyor",
    modules: RAFT_SLAB_FOUNDATION_MODULES,
    modularCompositionGuarantees: [
      "1:1 Human <-> Machine contract parity prevents silent drift across IDEs and external agent teams.",
      "Every module exposes both an API v4 HTTP endpoint and an aligned CLI GET inspection command.",
      "Probabilistic models execute through the sequential stage-locked WebMCP conveyor belt.",
    ],
  };
}
