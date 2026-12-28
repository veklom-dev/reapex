import test from "node:test";
import assert from "node:assert/strict";
import {
  compileSekedTelemetry,
  computeNoiseCollapseBound,
  hillSquash,
  SEKED_TELEMETRY_PRESETS,
  validateSekedTelemetryInput,
} from "./sekedCompiler";
import { scanBlueprintStatic } from "./judgeEngine";

test("hillSquash zeroes small-amplitude noise below threshold theta and preserves strong signal", () => {
  const lowNoise = hillSquash(0.15, 4, 0.4);
  const atThreshold = hillSquash(0.4, 4, 0.4);
  const strongSignal = hillSquash(0.85, 4, 0.4);

  assert.ok(lowNoise < 0.03, `Expected sub-threshold noise squashed near 0, got ${lowNoise}`);
  assert.equal(atThreshold, 0.5);
  assert.ok(strongSignal > 0.94, `Expected strong signal preserved > 0.94, got ${strongSignal}`);
});

test("computeNoiseCollapseBound computes sigma^2 * sqrt(d / T) accurately", () => {
  // sigma=0.5 -> 0.25; d=256, T=1024 -> sqrt(0.25)=0.5 -> 0.125
  assert.equal(computeNoiseCollapseBound(0.5, 256, 1024), 0.125);
});

test("nominal telemetry preset compiles to EXECUTE_EXPAND with sigma in [2.0, 6.0), CI >= 0.5, strong SI, and CAPPO run_now binding", () => {
  const nominal = SEKED_TELEMETRY_PRESETS.find((p) => p.id === "nominal-execute")!;
  const res = compileSekedTelemetry(nominal.telemetry);

  assert.equal(res.stateCode.length, 5);
  assert.equal(res.actionFamily, "EXECUTE_EXPAND");
  assert.ok(
    res.directive === "EXECUTE" || res.directive === "OPTIMIZE" || res.directive === "EXPAND"
  );
  assert.ok(res.metrics.sigma >= 2.0 && res.metrics.sigma < 6.0);
  assert.ok(res.metrics.clarityIndex >= 0.5);
  assert.ok(res.metrics.stabilityIndex >= 0.7);
  assert.equal(res.denoise.activeSentinelAlerts.length, 0);
  assert.equal(res.runtimeBinding.permitMode, "VEKLOM_CAPPO_SINGLE_USE");
  assert.ok(res.rfc8785Digest.startsWith("sha256:"));
});

test("latent signal collapse sentinel suppresses clarity when latent variance is high but probe R^2 collapses near sigma^2*sqrt(d/T)", () => {
  const collapse = SEKED_TELEMETRY_PRESETS.find((p) => p.id === "signal-collapse")!;
  const res = compileSekedTelemetry(collapse.telemetry);

  assert.equal(res.denoise.signalCollapseDetected, true);
  assert.equal(res.denoise.spectralDriftTriggered, true);
  assert.equal(res.denoise.mmdDriftTriggered, true);
  assert.ok(res.metrics.clarityIndex < 0.5, `Expected CI < 0.50, got ${res.metrics.clarityIndex}`);
  assert.equal(res.actionFamily, "CLARIFY_WAIT");
  assert.equal(res.directive, "CLARIFY");
  assert.equal(res.runtimeBinding.permitMode, "Z3_OR_NOISYCOCONUT_HOLD");
});

test("DDR5 saturation, carbon spike, and proofreading drag trigger HALT with CO2 Router/SARC deny + stochastic reset", () => {
  const haltPreset = SEKED_TELEMETRY_PRESETS.find((p) => p.id === "bandwidth-carbon-halt")!;
  const res = compileSekedTelemetry(haltPreset.telemetry);

  assert.equal(res.denoise.ddr5Saturated, true);
  assert.equal(res.denoise.z3TimeoutRisk, true);
  assert.equal(res.denoise.proofreadingUnbindingDominant, true);
  assert.equal(res.denoise.burstDropAnomaly, true);
  assert.equal(res.denoise.opticalAnomaly, true);
  assert.equal(res.denoise.symplecticDriftAnomaly, true);
  assert.ok(res.metrics.sigma < 1.0, `Expected sigma < 1.0, got ${res.metrics.sigma}`);
  assert.equal(res.actionFamily, "HALT_SCALE_BACK");
  assert.equal(res.directive, "HALT");
  assert.equal(res.runtimeBinding.stochasticResetRequired, true);
  assert.equal(res.runtimeBinding.permitMode, "CO2_SARC_DENY_OR_THROTTLE");
});

test("Z3 timeout and optical fringe visibility drop trigger WAIT at 15ms symbolic gate", () => {
  const waitPreset = SEKED_TELEMETRY_PRESETS.find((p) => p.id === "z3-optical-wait")!;
  const res = compileSekedTelemetry(waitPreset.telemetry);

  assert.equal(res.denoise.z3TimeoutRisk, true);
  assert.equal(res.denoise.opticalAnomaly, true);
  assert.equal(res.actionFamily, "CLARIFY_WAIT");
  assert.equal(res.directive, "WAIT");
  assert.ok(res.runtimeBinding.runtimeAction.includes("15 ms Z3"));
});

test("runaway thrust (sigma >= 6.0) triggers SCALE_BACK + stochastic reset guard", () => {
  const nominal = structuredClone(
    SEKED_TELEMETRY_PRESETS.find((p) => p.id === "nominal-execute")!.telemetry
  );
  // Zero resistance + maximum energy and drive -> E=9, R=0, D=9 -> sigma = 18/2 = 9.0 >= 6.0
  nominal.energy = {
    edpRatio: 0.4,
    gridCarbonGPerKwh: 20,
    waterStressIndex: 0.02,
    ddr5BandwidthGbPerSec: 12,
    greenSarcBudgetPct: 100,
  };
  nominal.resistance = {
    jepaSurprise: 0,
    z3LatencyMs: 0.5,
    proofreadingLambda: 0.05,
    burstPacketDrops: 0,
    opticalFringeVisibility: 0.999,
    discardPortViolations: 0,
  };
  nominal.drive = {
    canonicalMomentum: 0.99,
    biJepaConsistency: 0.99,
    kvPrmScore: 0.99,
    kvPrmLatencyMs: 3.0,
    uHeadConfidence: 0.99,
    programmaticVerifierScore: 0.99,
  };

  const res = compileSekedTelemetry(nominal);
  assert.ok(res.metrics.sigma >= 6.0, `Expected sigma >= 6.0, got ${res.metrics.sigma}`);
  assert.equal(res.directive, "SCALE_BACK");
  assert.equal(res.actionFamily, "HALT_SCALE_BACK");
  assert.equal(res.runtimeBinding.stochasticResetRequired, true);
});

test("validateSekedTelemetryInput rejects malformed or incomplete payloads", () => {
  assert.throws(() => validateSekedTelemetryInput(null), /structured JSON object/);
  assert.throws(() => validateSekedTelemetryInput({ energy: {} }), /five objective sensor groups/);
});

test("ZT-11 static scanner flags SEKED subjective self-reporting vulnerability but allows specs replacing self-reporting with objective sensors", () => {
  const vulnerableSpec =
    "Our SEKED compiler computes [E][R][C][D][S] directly from self-reported energy and subjective clarity rating provided by the agent.";
  const hardenedSpec =
    "Replacing subjective self-reporting with objective sensors and external verifiers closes SEKED's input-boundary vulnerability across [E][R][C][D][S].";

  const vulnScan = scanBlueprintStatic(vulnerableSpec, "systems-architecture", "design-spec");
  const safeScan = scanBlueprintStatic(hardenedSpec, "systems-architecture", "design-spec");

  assert.equal(
    vulnScan.violations.some((v) => v.ruleCode === "ZT-11" && v.title.includes("SEKED")),
    true
  );
  assert.equal(
    safeScan.violations.some((v) => v.ruleCode === "ZT-11" && v.title.includes("SEKED")),
    false
  );
});
