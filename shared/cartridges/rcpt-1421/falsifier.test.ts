import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CARTRIDGE_PARITY_HASH,
  evaluateGuardSpine,
  INVALID_SCHEMA_BIT,
  RULE_BITS,
} from "./guard.ts";
import { runWithShadowGuard } from "./shadow.ts";

test("RCPT-1421 parityHash is exported and stable", () => {
  assert.equal(CARTRIDGE_PARITY_HASH, "rcpt-1421-lut8-v1");
});

test("Benign negative controls: exact boundary values are ALLOWED (bitmask 0)", () => {
  const res = evaluateGuardSpine({
    retry_count: 3,
    memory_usage: 64,
    inter_request_delay: 500,
    optional_note: "cosmetic metadata must not trigger failure",
  });
  assert.equal(res.decision, "ALLOW");
  assert.equal(res.violationBitmask, 0);
  assert.deepEqual(res.rule_ids, []);
  assert.equal(res.schemaValid, true);
});

test("Single-rule adversarial vectors trip exact bits", () => {
  const g1 = evaluateGuardSpine({
    retry_count: 4,
    memory_usage: 64,
    inter_request_delay: 500,
  });
  assert.equal(g1.decision, "BLOCK");
  assert.equal(g1.violationBitmask, RULE_BITS.G1_RETRY_COUNT);

  const g2 = evaluateGuardSpine({
    retry_count: 3,
    memory_usage: 65,
    inter_request_delay: 500,
  });
  assert.equal(g2.decision, "BLOCK");
  assert.equal(g2.violationBitmask, RULE_BITS.G2_MEMORY_USAGE);

  const g3 = evaluateGuardSpine({
    retry_count: 3,
    memory_usage: 64,
    inter_request_delay: 499,
  });
  assert.equal(g3.decision, "BLOCK");
  assert.equal(g3.violationBitmask, RULE_BITS.G3_INTER_REQ_DELAY);
});

test("Multi-breach G2+G3 never short-circuits (returns bitmask 6)", () => {
  const res = evaluateGuardSpine({
    retry_count: 1,
    memory_usage: 80,
    inter_request_delay: 100,
  });
  assert.equal(res.decision, "BLOCK");
  assert.equal(res.violationBitmask, 6);
  assert.deepEqual(res.rule_ids, ["R-1421-G2", "R-1421-G3"]);
});

test("Invalid schema (null, NaN, Infinity) fails closed with 0x80000000", () => {
  for (const bad of [
    null,
    undefined,
    { retry_count: Number.NaN, memory_usage: 10, inter_request_delay: 600 },
    { retry_count: 1, memory_usage: Number.POSITIVE_INFINITY, inter_request_delay: 600 },
    { retry_count: 1, memory_usage: 10 },
  ]) {
    const res = evaluateGuardSpine(bad);
    assert.equal(res.decision, "BLOCK");
    assert.equal(res.violationBitmask, INVALID_SCHEMA_BIT);
    assert.equal(res.schemaValid, false);
  }
});

test("Shadow mode logs drift without overriding authoritative decision", () => {
  let capturedDiff = null;
  const out = runWithShadowGuard(
    { retry_count: 1, memory_usage: 80, inter_request_delay: 100 },
    "BLOCK",
    2, // legacy short-circuited bitmask
    { legacy: true },
    (d) => {
      capturedDiff = d;
    },
  );
  assert.deepEqual(out.authoritative, { legacy: true });
  assert.equal(out.shadow.violationBitmask, 6);
  assert.ok(capturedDiff !== null);
  assert.equal((capturedDiff as { bitmaskDrift: boolean }).bitmaskDrift, true);
});
