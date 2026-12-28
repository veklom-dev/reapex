/**
 * Calibrated 100,000-State Bounded Deterministic Community Governor
 *
 * Five bounded integer telemetry primitives (0..9):
 *   V: Verified Output Velocity
 *   F: Friction / Slop / Dispute Load
 *   Q: Audit Clarity / Reproducibility
 *   D: External B2B Demand Pull
 *   S: Structural Solvency & Anti-Capture Stability
 */

export interface GovernorInputs {
  V: number; // 0..9
  F: number; // 0..9
  Q: number; // 0..9
  D: number; // 0..9
  S: number; // 0..9
}

export type GovernorDirective =
  | 'HALT_FREEZE'
  | 'COOLDOWN_WAIT'
  | 'EXPAND_PILLAR'
  | 'EXECUTE_STEADY'
  | 'FORTIFY_SOLVENCY'
  | 'CLARIFY_RUBRIC'
  | 'FILTER_GRIND'
  | 'STABILIZE_AUDIT'
  | 'THROTTLE_SCALE_BACK';

export interface GovernorEvaluation {
  inputs: GovernorInputs;
  sigma: number; // (V + D) / (F + 1)
  ci: number; // Q / (F + 1)
  si: number; // (V + D > 0) ? (2 * S) / (V + D) : 2.0
  directive: GovernorDirective;
  priority: number;
  payoutCapRatio: number; // Hard anti-Ponzi ceiling (0.65..0.85)
  maxConcurrentPrs: number;
  workBondCad: number;
  actionSummary: string;
  severity: 'nominal' | 'caution' | 'critical' | 'growth';
}

export function clampPrimitive(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(9, Math.round(value)));
}

export function evaluateGovernor(raw: GovernorInputs): GovernorEvaluation {
  const V = clampPrimitive(raw.V);
  const F = clampPrimitive(raw.F);
  const Q = clampPrimitive(raw.Q);
  const D = clampPrimitive(raw.D);
  const S = clampPrimitive(raw.S);

  const load = V + D;
  const sigma = load / (F + 1);
  const ci = Q / (F + 1);
  const si = load > 0 ? (2 * S) / load : 2.0;

  // Priority 1: HALT_FREEZE
  if (F >= 8 && Q <= 2) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'HALT_FREEZE',
      priority: 1,
      payoutCapRatio: 0.65,
      maxConcurrentPrs: 0,
      workBondCad: 25,
      actionSummary: 'Circuit-breaker active: freeze unvouched intake and continuity releases; convene emergency Sortition Jury audit.',
      severity: 'critical',
    };
  }

  // Priority 2: COOLDOWN_WAIT
  if (sigma < 0.5 && D <= 2) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'COOLDOWN_WAIT',
      priority: 2,
      payoutCapRatio: 0.85,
      maxConcurrentPrs: 1,
      workBondCad: 10,
      actionSummary: 'Dormant incubation posture: pause new bounties, redirect commons ops to B2B discovery, open zero-forfeiture grace window.',
      severity: 'caution',
    };
  }

  // Priority 3: EXPAND_PILLAR (calibrated SI >= 1.0 and S >= 7 so peak load V=8, D=8, S=9 is reachable)
  if (sigma >= 3.0 && ci >= 2.0 && si >= 1.0 && S >= 7) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'EXPAND_PILLAR',
      priority: 3,
      payoutCapRatio: 0.85,
      maxConcurrentPrs: 3,
      workBondCad: 0,
      actionSummary: 'Surplus verification & solvency confirmed: lift throughput caps, unlock Pillar 7+ Sandbox incubation gate, full payout velocity.',
      severity: 'growth',
    };
  }

  // Priority 4: EXECUTE_STEADY
  if (sigma >= 2.0 && ci >= 1.5 && si >= 0.75 && S >= 5) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'EXECUTE_STEADY',
      priority: 4,
      payoutCapRatio: 0.85,
      maxConcurrentPrs: 2,
      workBondCad: 10,
      actionSummary: 'Nominal production velocity: standard 30-day epoch settlement (65% Ledger A / 35% Ledger B) and standard VOUCHED.td gates.',
      severity: 'nominal',
    };
  }

  // Priority 5: FORTIFY_SOLVENCY
  if (sigma >= 1.5 && S <= 3) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'FORTIFY_SOLVENCY',
      priority: 5,
      payoutCapRatio: 0.65,
      maxConcurrentPrs: 2,
      workBondCad: 10,
      actionSummary: 'Solvency fortification: retain 35% of settled B2B revenue into Solvency Reserve until headroom S >= 5; suspend expansion.',
      severity: 'critical',
    };
  }

  // Priority 6: CLARIFY_RUBRIC
  if (sigma >= 1.0 && ci < 0.5) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'CLARIFY_RUBRIC',
      priority: 6,
      payoutCapRatio: 0.75,
      maxConcurrentPrs: 1,
      workBondCad: 10,
      actionSummary: 'Signal clarity degraded: freeze ambiguous specs and require deterministic replay + ZDR gateway receipts on every submission.',
      severity: 'caution',
    };
  }

  // Priority 7: FILTER_GRIND
  if (F >= 5 && D >= 6 && S >= 5) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'FILTER_GRIND',
      priority: 7,
      payoutCapRatio: 0.78,
      maxConcurrentPrs: 1,
      workBondCad: 10,
      actionSummary: 'Slop-flood defense under strong demand: tighten open PR cap to 1/builder, enforce $10 refundable objective bond and reproducer pre-checks.',
      severity: 'caution',
    };
  }

  // Priority 8: STABILIZE_AUDIT
  if (sigma >= 1.0 && si < 0.75) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'STABILIZE_AUDIT',
      priority: 8,
      payoutCapRatio: 0.75,
      maxConcurrentPrs: 1,
      workBondCad: 10,
      actionSummary: 'Load outrunning structural stability: cap intake velocity and convene random drand Sortition audit of employer concentration.',
      severity: 'caution',
    };
  }

  // Priority 9: Default fallback
  return {
    inputs: { V, F, Q, D, S },
    sigma,
    ci,
    si,
    directive: 'THROTTLE_SCALE_BACK',
    priority: 9,
    payoutCapRatio: 0.75,
    maxConcurrentPrs: 1,
    workBondCad: 10,
    actionSummary: 'Conservative damping: throttle new intake, preserve reviewer bandwidth, and prioritize backlog verification.',
    severity: 'caution',
  };
}

export interface GovernorPreset {
  id: string;
  label: string;
  description: string;
  inputs: GovernorInputs;
}

export const GOVERNOR_PRESETS: GovernorPreset[] = [
  {
    id: 'steady',
    label: 'Nominal Production',
    description: 'Healthy B2B flow, low slop friction, strong solvency headroom.',
    inputs: { V: 6, F: 2, Q: 7, D: 6, S: 7 },
  },
  {
    id: 'expand',
    label: 'Peak Expansion (P7+ Gate)',
    description: 'Peak verified throughput & enterprise pull with calibrated SI >= 1.0.',
    inputs: { V: 8, F: 1, Q: 8, D: 8, S: 9 },
  },
  {
    id: 'slop-flood',
    label: '10x AI Slop Flood',
    description: 'Simulated cURL-style unverified submission deluge collapsing clarity.',
    inputs: { V: 3, F: 9, Q: 2, D: 5, S: 6 },
  },
  {
    id: 'demand-grind',
    label: 'Monetization Surge + Farmers',
    description: 'High enterprise B2B pull paired with mercenary PR pressure.',
    inputs: { V: 5, F: 6, Q: 5, D: 8, S: 6 },
  },
  {
    id: 'reserve-shock',
    label: 'Reserve Fortification',
    description: 'Throughput outpaces reserve runway; governor tightens cap to 0.65x.',
    inputs: { V: 5, F: 2, Q: 6, D: 5, S: 2 },
  },
];

/**
 * Closed-loop financial distribution engine
 * Splits settled external B2B revenue under the governor's hard anti-Ponzi ceiling:
 *  - Builder total <= payoutCapRatio * grossSettledCad (max 85%)
 *  - Ledger A (Direct Vested Milestone Pay): 65% of builder share (0% forfeiture)
 *  - Ledger B (30-Day Pillar Epoch Continuity Pool): 35% of builder share
 *  - Infrastructure, Audits & Solvency Reserve: remainder (15%..35%)
 */
export interface LedgerDistribution {
  grossExternalRevenueCad: number;
  payoutCapRatio: number;
  builderTotalCad: number;
  ledgerAVestedCad: number;
  ledgerBContinuityCad: number;
  reserveAndOpsCad: number;
  merkleRoyaltyBreakdown: { pillarId: string; sharePct: number; amountCad: number }[];
}

export function computeClosedLoopDistribution(
  grossExternalRevenueCad: number,
  payoutCapRatio: number,
  pillarBrickCounts: Record<string, number>
): LedgerDistribution {
  const safeRev = Math.max(0, grossExternalRevenueCad);
  const clampedCap = Math.max(0.5, Math.min(0.85, payoutCapRatio));
  const builderTotalCad = Math.round(safeRev * clampedCap * 100) / 100;
  const ledgerAVestedCad = Math.round(builderTotalCad * 0.65 * 100) / 100;
  const ledgerBContinuityCad = Math.round((builderTotalCad - ledgerAVestedCad) * 100) / 100;
  const reserveAndOpsCad = Math.round((safeRev - builderTotalCad) * 100) / 100;

  const entries = Object.entries(pillarBrickCounts).filter(([, count]) => count > 0);
  const totalBricks = entries.reduce((sum, [, count]) => sum + count, 0);

  const merkleRoyaltyBreakdown =
    totalBricks === 0
      ? []
      : entries.map(([pillarId, count]) => {
          const sharePct = Math.round((count / totalBricks) * 1000) / 10;
          const amountCad = Math.round(ledgerBContinuityCad * (count / totalBricks) * 100) / 100;
          return { pillarId, sharePct, amountCad };
        });

  return {
    grossExternalRevenueCad: safeRev,
    payoutCapRatio: clampedCap,
    builderTotalCad,
    ledgerAVestedCad,
    ledgerBContinuityCad,
    reserveAndOpsCad,
    merkleRoyaltyBreakdown,
  };
}

/**
 * Fixed, Non-Fluctuating 3-Tier Contribution Model & Community-Wide Waterfall
 * Zero passive payouts for lurking; transparent rules same every 30-day epoch.
 */
export interface ContributionTierSpec {
  tier: 0 | 1 | 2 | 3;
  name: string;
  weight: number;
  requirements: string;
}

export const CONTRIBUTION_TIERS: ContributionTierSpec[] = [
  {
    tier: 0,
    name: 'Observer / Hangout',
    weight: 0,
    requirements: 'Welcome to chat, learn, and spectate. Complete Tier 1 verified actions to qualify for epoch payouts.',
  },
  {
    tier: 1,
    name: 'Tier 1 · Active Contributor',
    weight: 1.0,
    requirements: '>= 1 saved workspace or build log AND >= 2 peer reviews/comments/verification runs in the epoch.',
  },
  {
    tier: 2,
    name: 'Tier 2 · Core Builder',
    weight: 2.5,
    requirements: '>= 2 sealed 24-probe prototypes (or 1 verified milestone) AND >= 4 reviews/verification runs.',
  },
  {
    tier: 3,
    name: 'Tier 3 · Pillar Steward',
    weight: 4.0,
    requirements: '>= 4 sealed prototypes/milestones AND >= 8 verification/review contributions across the 30-day epoch.',
  },
];

export interface BuilderContributionMetrics {
  sealedCount: number;
  workspacesSaved: number;
  postsPublished: number;
  commentsAndReviews: number;
  verificationRuns: number;
}

export function evaluateContributionTier(m: BuilderContributionMetrics): ContributionTierSpec {
  const reviewActions = m.commentsAndReviews + m.verificationRuns;
  const buildActions = m.workspacesSaved + m.postsPublished;

  if (m.sealedCount >= 4 && reviewActions >= 8) {
    return CONTRIBUTION_TIERS[3];
  }
  if (m.sealedCount >= 2 && reviewActions >= 4) {
    return CONTRIBUTION_TIERS[2];
  }
  if (buildActions >= 1 && reviewActions >= 2) {
    return CONTRIBUTION_TIERS[1];
  }
  return CONTRIBUTION_TIERS[0];
}

export interface CommunityWaterfallSplit {
  grossCad: number;
  communityTreasuryCad: number; // 15% self-sustaining community treasury
  originatingPillarCad: number; // 75% of 85% builder pool -> lobby that did the work
  crossPillarCommonsCad: number; // 10% of 85% builder pool -> all Tier 1-3 builders across pillars
}

export function computeCommunityWaterfall(grossCad: number): CommunityWaterfallSplit {
  const safe = Math.max(0, grossCad);
  const communityTreasuryCad = Math.round(safe * 0.15 * 100) / 100;
  const builderPool = Math.round((safe - communityTreasuryCad) * 100) / 100;
  const crossPillarCommonsCad = Math.round(builderPool * 0.1 * 100) / 100;
  const originatingPillarCad = Math.round((builderPool - crossPillarCommonsCad) * 100) / 100;
  return {
    grossCad: safe,
    communityTreasuryCad,
    originatingPillarCad,
    crossPillarCommonsCad,
  };
}
