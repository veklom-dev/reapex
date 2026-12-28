import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateGovernor,
  computeClosedLoopDistribution,
  type GovernorDirective,
} from './governor';

test('exhaustive 100,000-state audit has zero NaN/Inf and respects <=0.85x anti-Ponzi ceiling', () => {
  const counts: Record<GovernorDirective, number> = {
    HALT_FREEZE: 0,
    COOLDOWN_WAIT: 0,
    EXPAND_PILLAR: 0,
    EXECUTE_STEADY: 0,
    FORTIFY_SOLVENCY: 0,
    CLARIFY_RUBRIC: 0,
    FILTER_GRIND: 0,
    STABILIZE_AUDIT: 0,
    THROTTLE_SCALE_BACK: 0,
  };

  let total = 0;
  for (let V = 0; V <= 9; V++) {
    for (let F = 0; F <= 9; F++) {
      for (let Q = 0; Q <= 9; Q++) {
        for (let D = 0; D <= 9; D++) {
          for (let S = 0; S <= 9; S++) {
            const res = evaluateGovernor({ V, F, Q, D, S });
            assert.equal(Number.isFinite(res.sigma), true);
            assert.equal(Number.isFinite(res.ci), true);
            assert.equal(Number.isFinite(res.si), true);
            assert.equal(res.payoutCapRatio <= 0.85, true);
            assert.equal(res.payoutCapRatio >= 0.65, true);
            counts[res.directive]++;
            total++;
          }
        }
      }
    }
  }

  assert.equal(total, 100000);
  // Every one of the 9 directives must be reachable
  for (const [directive, count] of Object.entries(counts)) {
    assert.ok(count > 0, `Directive ${directive} must be reachable`);
  }
});

test('calibrated EXPAND_PILLAR is reachable at peak load (V=8, D=8, S=9, F=1, Q=8)', () => {
  const res = evaluateGovernor({ V: 8, F: 1, Q: 8, D: 8, S: 9 });
  assert.equal(res.directive, 'EXPAND_PILLAR');
  assert.equal(res.si, 1.125);
  assert.equal(res.payoutCapRatio, 0.85);
});

test('10x AI slop flood triggers HALT_FREEZE and tightens payout cap to 0.65x', () => {
  const res = evaluateGovernor({ V: 3, F: 9, Q: 2, D: 5, S: 6 });
  assert.equal(res.directive, 'HALT_FREEZE');
  assert.equal(res.payoutCapRatio, 0.65);
  assert.equal(res.maxConcurrentPrs, 0);
});

test('closed-loop distribution enforces 65/35 Ledger A/B split and Merkle pillar royalty attribution', () => {
  const dist = computeClosedLoopDistribution(100000, 0.85, { P1: 2, P2: 1, P4: 1 });
  assert.equal(dist.builderTotalCad, 85000);
  assert.equal(dist.ledgerAVestedCad, 55250);
  assert.equal(dist.ledgerBContinuityCad, 29750);
  assert.equal(dist.reserveAndOpsCad, 15000);
  assert.equal(dist.merkleRoyaltyBreakdown.length, 3);
  const p1 = dist.merkleRoyaltyBreakdown.find((r) => r.pillarId === 'P1');
  assert.equal(p1?.sharePct, 50);
  assert.equal(p1?.amountCad, 14875);
});
