/**
 * Shadow-mode comparator for zero-breakage rollout.
 *
 * Keeps the existing guard/judge decision as authoritative while running
 * evaluateGuardSpine() side-by-side and recording any decision or bitmask drift.
 */

import {
  evaluateGuardSpine,
  type GuardDecision,
  type GuardVerdict,
} from "./guard.ts";

export interface ShadowDiffRecord {
  timestamp: string;
  input: unknown;
  existingDecision: GuardDecision;
  existingBitmask: number;
  lutDecision: GuardDecision;
  lutBitmask: number;
  decisionDrift: boolean;
  bitmaskDrift: boolean;
  lutVerdict: GuardVerdict;
}

export interface ShadowEvaluationResult<T> {
  /** Authoritative decision (existing path, unchanged during shadow phase) */
  authoritative: T;
  /** Compiled LUT verdict computed in shadow mode */
  shadow: GuardVerdict;
  /** Non-null only when drift is detected */
  diff: ShadowDiffRecord | null;
}

export function runWithShadowGuard<T>(
  input: unknown,
  existingDecision: GuardDecision,
  existingBitmask: number,
  authoritative: T,
  onDiff?: (diff: ShadowDiffRecord) => void,
): ShadowEvaluationResult<T> {
  const shadow = evaluateGuardSpine(input);
  const decisionDrift = existingDecision !== shadow.decision;
  const bitmaskDrift = existingBitmask !== shadow.violationBitmask;

  let diff: ShadowDiffRecord | null = null;
  if (decisionDrift || bitmaskDrift) {
    diff = {
      timestamp: new Date().toISOString(),
      input,
      existingDecision,
      existingBitmask,
      lutDecision: shadow.decision,
      lutBitmask: shadow.violationBitmask,
      decisionDrift,
      bitmaskDrift,
      lutVerdict: shadow,
    };
    if (onDiff) onDiff(diff);
  }

  return { authoritative, shadow, diff };
}
