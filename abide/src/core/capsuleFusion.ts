import type { ChalkSticker } from "./spatialWorkspace";

export interface CapsuleFusion {
  pairKey: string;
  sourceId: string;
  targetId: string;
  sourceLabel: string;
  targetLabel: string;
  title: string;
  impactLabel: string;
  summary: string;
  emergentRule: string;
  accentColor: string;
}

interface FusionRecipe {
  matchA: RegExp;
  matchB: RegExp;
  title: string;
  impactLabel: string;
  summary: string;
  emergentRule: string;
  accentColor: string;
}

const CURATED_FUSION_RECIPES: FusionRecipe[] = [
  {
    matchA: /instant payments|escrow|payment|payout/i,
    matchB: /live tracking|gps|route|location/i,
    title: "Escrow-Gated GPS Release",
    impactLabel: "Custody + Route",
    summary: "Funds lock upfront and automatically unlock only after GPS check-in and route completion verify cleanly.",
    emergentRule:
      "FUSED ARCHITECTURE [Escrow-Gated GPS Release]: Bind upfront integer-cent payment authorization directly to signed background GPS route completion + timestamped photo check-in before payout eligibility opens.",
    accentColor: "#00F0FF",
  },
  {
    matchA: /instant payments|escrow|payment|payout/i,
    matchB: /dispute|freeze|chargeback|fraud/i,
    title: "15-Min Auto-Freeze Settlement",
    impactLabel: "Custody Guard",
    summary: "Every payout passes through a deterministic dispute hold window that instantly halts transfers if flagged.",
    emergentRule:
      "FUSED ARCHITECTURE [15-Min Auto-Freeze Settlement]: Route every completed payment through a strict 15-minute dispute hold window with immediate escrow freeze and integer-cent reconciliation.",
    accentColor: "#34D399",
  },
  {
    matchA: /live tracking|gps|route/i,
    matchB: /verified trust|identity|background|review|rating/i,
    title: "Verified Check-In Proof Trail",
    impactLabel: "Trust + GPS",
    summary: "Only verified providers can start live sessions, sealing photo + GPS check-ins to an immutable rating trail.",
    emergentRule:
      "FUSED ARCHITECTURE [Verified Check-In Proof Trail]: Gate live GPS session start behind server-verified identity status and seal photo check-ins with two-way 1–5 star ratings.",
    accentColor: "#A78BFA",
  },
  {
    matchA: /verified trust|identity|background/i,
    matchB: /instant payments|escrow|payout|payment/i,
    title: "KYC-Gated Payout Rails",
    impactLabel: "Trust + Money",
    summary: "Blocks unverified accounts from accepting bookings or receiving payouts until identity checks pass.",
    emergentRule:
      "FUSED ARCHITECTURE [KYC-Gated Payout Rails]: Require verified identity & payout onboarding status === PASS server-side before authorizing escrow bookings or releasing payouts.",
    accentColor: "#F59E0B",
  },
  {
    matchA: /live traces|latency|telemetry|health/i,
    matchB: /emergency stop|kill switch|circuit/i,
    title: "Sub-2ms Epoch Circuit Breaker",
    impactLabel: "Zero-Copy Fence",
    summary: "High-frequency telemetry spikes automatically trip an epoch-fenced kill switch before the UI or fleet stalls.",
    emergentRule:
      "FUSED ARCHITECTURE [Sub-2ms Epoch Circuit Breaker]: Stream telemetry through a 64-byte aligned zero-copy ring buffer off the UI thread and trip a monotonic epoch circuit breaker automatically when anomaly thresholds breach.",
    accentColor: "#FB7185",
  },
  {
    matchA: /live traces|latency|telemetry/i,
    matchB: /on-call|shift|alert|escalation/i,
    title: "Follow-the-Sun Shift Escalation",
    impactLabel: "4-6h Shift Sync",
    summary: "P99 anomalies route straight to the active credentialed 4–6 hour shift operator with zero alert fatigue.",
    emergentRule:
      "FUSED ARCHITECTURE [Follow-the-Sun Shift Escalation]: Route critical P99 and failure-rate breaches directly to active simulator-credentialed operators capped at 4–6 hour shifts with seamless regional handoff.",
    accentColor: "#38BDF8",
  },
  {
    matchA: /health monitor|heartbeat/i,
    matchB: /emergency stop|kill switch/i,
    title: "Deadman Fail-Closed Halt",
    impactLabel: "Fail-Closed",
    summary: "Missed heartbeats freeze risky automation immediately and switch to safe read-only fallback mode.",
    emergentRule:
      "FUSED ARCHITECTURE [Deadman Fail-Closed Halt]: Enforce automatic fail-closed circuit isolation if two consecutive health heartbeats fail, preserving in-flight idempotency state cleanly.",
    accentColor: "#F43F5E",
  },
  {
    matchA: /step-locked|station|conveyor|agent/i,
    matchB: /spend limits|budget|cap|x402/i,
    title: "Capped Drive-Thru Autonomy",
    impactLabel: "1-Tool + Budget",
    summary: "Agents see only one task tool at a time and hard-stop the instant their per-step spend ceiling is reached.",
    emergentRule:
      "FUSED ARCHITECTURE [Capped Drive-Thru Autonomy]: Enforce 1-tool-per-station progressive disclosure paired with hard per-task integer-cent spend caps and fail-closed budget guards.",
    accentColor: "#00F0FF",
  },
  {
    matchA: /step-locked|station|conveyor|agent/i,
    matchB: /signed receipts|audit|hash|proof/i,
    title: "Proof-Carrying Agent Pipeline",
    impactLabel: "RFC-8785 Proof",
    summary: "Every single station handoff emits a deterministic SHA-256 receipt linking human rules to machine execution.",
    emergentRule:
      "FUSED ARCHITECTURE [Proof-Carrying Agent Pipeline]: Seal every sequential station transition with an RFC-8785 canonical SHA-256 receipt and verifiable 1:1 parity digest.",
    accentColor: "#34D399",
  },
  {
    matchA: /spend limits|budget|cap/i,
    matchB: /signed receipts|audit|hash/i,
    title: "Auditable Micro-Metered Ledger",
    impactLabel: "Zero-Drift Spend",
    summary: "Every metered unit is budget-checked upfront and written atomically with a tamper-evident receipt hash.",
    emergentRule:
      "FUSED ARCHITECTURE [Auditable Micro-Metered Ledger]: Pair upfront spend-cap checks with atomic BIGINT integer-cent ledger rows and tamper-evident SHA-256 settlement receipts.",
    accentColor: "#FBBF24",
  },
  {
    matchA: /escrow|settlement|split|payout/i,
    matchB: /fraud|dispute|chargeback/i,
    title: "Negative-Balance Chargeback Shield",
    impactLabel: "Dispute Shield",
    summary: "Webhook disputes freeze unsettled splits and record reserve holds automatically before money leaves.",
    emergentRule:
      "FUSED ARCHITECTURE [Negative-Balance Chargeback Shield]: Intercept payment dispute webhooks idempotently to freeze unsettled platform/provider splits and create audit-logged reserve holds.",
    accentColor: "#34D399",
  },
  {
    matchA: /smart automation|workflow|automation/i,
    matchB: /monthly plans|subscription|billing/i,
    title: "Usage-Metered Tiered Automation",
    impactLabel: "Metered Tiers",
    summary: "Plan entitlements automatically govern workflow quotas, overage guards, and upgrade prompts.",
    emergentRule:
      "FUSED ARCHITECTURE [Usage-Metered Tiered Automation]: Gate automated workflows by subscription tier entitlements with atomic usage metering and integer-cent overage guards.",
    accentColor: "#00F0FF",
  },
  {
    matchA: /city launch|geo|region|local/i,
    matchB: /verified trust|dispute|escrow|instant payments/i,
    title: "Geofenced Launch Guardrails",
    impactLabel: "Geo + Trust",
    summary: "Restricts live bookings and payouts strictly inside verified launch zones with local compliance rules.",
    emergentRule:
      "FUSED ARCHITECTURE [Geofenced Launch Guardrails]: Enforce server-side geofence boundary validation before authorizing bookings, payouts, or regional data writes.",
    accentColor: "#F59E0B",
  },
];

export function buildFusionPairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`;
}

export function synthesizeCapsuleFusion(a: ChalkSticker, b: ChalkSticker): CapsuleFusion {
  const pairKey = buildFusionPairKey(a.id, b.id);
  const textA = `${a.label} ${a.noteSnippet} ${a.slotBDetail || ""}`;
  const textB = `${b.label} ${b.noteSnippet} ${b.slotBDetail || ""}`;

  for (const recipe of CURATED_FUSION_RECIPES) {
    const forward = recipe.matchA.test(textA) && recipe.matchB.test(textB);
    const reverse = recipe.matchA.test(textB) && recipe.matchB.test(textA);
    if (forward || reverse) {
      return {
        pairKey,
        sourceId: a.id,
        targetId: b.id,
        sourceLabel: a.label,
        targetLabel: b.label,
        title: recipe.title,
        impactLabel: recipe.impactLabel,
        summary: recipe.summary,
        emergentRule: recipe.emergentRule,
        accentColor: recipe.accentColor,
      };
    }
  }

  // Deterministic architectural fusion for any custom card combination
  const cleanA = a.label.replace(/[^a-zA-Z0-9\s-]/g, "").trim() || "Module A";
  const cleanB = b.label.replace(/[^a-zA-Z0-9\s-]/g, "").trim() || "Module B";
  const shortA = cleanA.split(/\s+/).slice(0, 2).join(" ");
  const shortB = cleanB.split(/\s+/).slice(0, 2).join(" ");

  return {
    pairKey,
    sourceId: a.id,
    targetId: b.id,
    sourceLabel: a.label,
    targetLabel: b.label,
    title: `${shortA} × ${shortB} Sync`,
    impactLabel: "Linked Contract",
    summary: `Connects ${a.label} directly into ${b.label} with shared validation, atomic outbox handoff, and unified error recovery.`,
    emergentRule: `FUSED ARCHITECTURE [${shortA} + ${shortB}]: Wire "${a.label}" (${a.noteSnippet}) directly into "${b.label}" (${b.noteSnippet}) via an idempotent transactional outbox contract with fail-closed validation and unified audit receipts.`,
    accentColor: "#00F0FF",
  };
}

export function computeActiveFusions(
  stickers: ChalkSticker[],
  connections: Array<{ fromId: string; toId: string }>
): CapsuleFusion[] {
  const byId = new Map(stickers.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const out: CapsuleFusion[] = [];

  for (const conn of connections) {
    const a = byId.get(conn.fromId);
    const b = byId.get(conn.toId);
    if (!a || !b || a.id === b.id) continue;
    const key = buildFusionPairKey(a.id, b.id);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(synthesizeCapsuleFusion(a, b));
  }

  return out;
}

export function formatFusionsForPrompt(fusions: CapsuleFusion[]): string {
  if (!fusions.length) return "";
  return [
    "",
    "--- VISUAL BOARD MODULE FUSIONS (WIRED BY ARCHITECT) ---",
    ...fusions.map((f, idx) => `${idx + 1}. ${f.emergentRule}`),
  ].join("\n");
}
