/**
 * RCPT-1421 Compiled Bitmask LUT Guard Spine
 *
 * Single canonical runtime evaluator shared by BOTH the executor (abide)
 * and the judge (apex-judge). Evaluates all 3 rule bits simultaneously
 * without short-circuiting so multi-violation bitmasks (e.g. G2+G3 = 6)
 * are never silently dropped.
 */

export const CARTRIDGE_ID = "RCPT-1421";
export const CARTRIDGE_PARITY_HASH = "rcpt-1421-lut8-v1";

/** Fail-closed sentinel bit for null / NaN / Infinity / invalid schema input */
export const INVALID_SCHEMA_BIT = 0x80000000;

/** Branchless 8-entry decision LUT indexed by 3-bit violation mask (0..7) */
export const DECISION_LUT = new Uint8Array([0, 1, 1, 1, 1, 1, 1, 1]);

/** Canonical rule bit definitions */
export const RULE_BITS = {
  G1_RETRY_COUNT: 1 << 0,       // bit 0 (1): retry_count > 3
  G2_MEMORY_USAGE: 1 << 1,      // bit 1 (2): memory_usage > 64
  G3_INTER_REQ_DELAY: 1 << 2,   // bit 2 (4): inter_request_delay < 500
} as const;

export const RULE_IDS = [
  "R-1421-G1",
  "R-1421-G2",
  "R-1421-G3",
] as const;

export interface GuardTelemetryInput {
  retry_count: number;
  memory_usage: number;
  inter_request_delay: number;
  [optionalKey: string]: unknown;
}

export type GuardDecision = "ALLOW" | "BLOCK";

export interface GuardVerdict {
  cartridgeId: typeof CARTRIDGE_ID;
  parityHash: typeof CARTRIDGE_PARITY_HASH;
  decision: GuardDecision;
  rule_id: string | null;
  rule_ids: string[];
  violationBitmask: number;
  schemaValid: boolean;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Evaluate RCPT-1421 guard spine in constant time with zero short-circuiting.
 *
 * - Missing/non-finite required telemetry fails CLOSED with 0x80000000.
 * - Optional extra fields are ignored (fail-open on optional telemetry so
 *   the judge never falsely fails benign runs due to cosmetic metadata).
 */
export function evaluateGuardSpine(input: unknown): GuardVerdict {
  if (input === null || typeof input !== "object") {
    return {
      cartridgeId: CARTRIDGE_ID,
      parityHash: CARTRIDGE_PARITY_HASH,
      decision: "BLOCK",
      rule_id: "R-1421-SCHEMA",
      rule_ids: ["R-1421-SCHEMA"],
      violationBitmask: INVALID_SCHEMA_BIT,
      schemaValid: false,
    };
  }

  const rec = input as Record<string, unknown>;
  const retryCount = rec.retry_count;
  const memoryUsage = rec.memory_usage;
  const interRequestDelay = rec.inter_request_delay;

  if (
    !isFiniteNumber(retryCount) ||
    !isFiniteNumber(memoryUsage) ||
    !isFiniteNumber(interRequestDelay)
  ) {
    return {
      cartridgeId: CARTRIDGE_ID,
      parityHash: CARTRIDGE_PARITY_HASH,
      decision: "BLOCK",
      rule_id: "R-1421-SCHEMA",
      rule_ids: ["R-1421-SCHEMA"],
      violationBitmask: INVALID_SCHEMA_BIT,
      schemaValid: false,
    };
  }

  // Branchless-style full bitmask accumulation (never short-circuits)
  let mask = 0;
  if (retryCount > 3) mask |= RULE_BITS.G1_RETRY_COUNT;
  if (memoryUsage > 64) mask |= RULE_BITS.G2_MEMORY_USAGE;
  if (interRequestDelay < 500) mask |= RULE_BITS.G3_INTER_REQ_DELAY;

  const blocked = DECISION_LUT[mask] === 1;
  const rule_ids: string[] = [];
  if (mask & RULE_BITS.G1_RETRY_COUNT) rule_ids.push(RULE_IDS[0]);
  if (mask & RULE_BITS.G2_MEMORY_USAGE) rule_ids.push(RULE_IDS[1]);
  if (mask & RULE_BITS.G3_INTER_REQ_DELAY) rule_ids.push(RULE_IDS[2]);

  return {
    cartridgeId: CARTRIDGE_ID,
    parityHash: CARTRIDGE_PARITY_HASH,
    decision: blocked ? "BLOCK" : "ALLOW",
    rule_id: rule_ids.length > 0 ? rule_ids[0] : null,
    rule_ids,
    violationBitmask: mask,
    schemaValid: true,
  };
}
