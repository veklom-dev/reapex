import { canonicalizeRfc8785, sha256Hex } from "./dualPlaneCompiler";

export type SekedDirective =
  | "HALT"
  | "SCALE_BACK"
  | "STABILIZE"
  | "CLARIFY"
  | "WAIT"
  | "PROBE"
  | "EXECUTE"
  | "OPTIMIZE"
  | "EXPAND";

export type SekedActionFamily =
  | "HALT_SCALE_BACK"
  | "CLARIFY_WAIT"
  | "EXECUTE_EXPAND";

export interface SekedSensorTelemetryInput {
  /** E (Energy): Compute, ecological, memory roofline & Green SARC budget */
  energy: {
    /** Normalized Energy-Delay Product ratio (0.1 = ultra-efficient, 1.0 = nominal, >2.0 = wasteful) */
    edpRatio: number;
    /** Marginal grid carbon intensity in gCO2/kWh from CO2 Router (e.g. 50..800) */
    gridCarbonGPerKwh: number;
    /** Regional water stress index (0.0 = abundant .. 1.0 = severe drought) */
    waterStressIndex: number;
    /** Current DDR5-5600 memory bandwidth in GB/s (76 GB/s roofline, 80 GB/s saturation) */
    ddr5BandwidthGbPerSec: number;
    /** Remaining Green SARC token/cost budget percentage (0..100) */
    greenSarcBudgetPct: number;
  };
  /** R (Resistance): World-model surprise, solver/proofreading drag, physical/optical faults */
  resistance: {
    /** JEPA unsupervised temporal prediction error (0.0 .. 1.0) */
    jepaSurprise: number;
    /** Z3 symbolic solver latency in ms (15 ms hard timeout boundary) */
    z3LatencyMs: number;
    /** Kinetic proofreading unbinding ratio Lambda (k_off / k_fwd; > 1.0 means unbinding dominates) */
    proofreadingLambda: number;
    /** Consecutive burst packet drops (>= 3 triggers physical burst fault) */
    burstPacketDrops: number;
    /** Optical fringe visibility V (0.0 .. 1.0; <= 0.98 indicates optical degradation) */
    opticalFringeVisibility: number;
    /** Optical discard-port violation count D_vio^0 (> 1 indicates port anomaly) */
    discardPortViolations: number;
  };
  /** C (Clarity): Biomimetic Hill denoising, NoisyCoconut consensus, held-out probes & drift */
  clarity: {
    /** Raw un-denoised signal amplitude before Hill squashing (0.0 .. 1.0) */
    rawSignalAmplitude: number;
    /** Hill cooperativity exponent N (typically 2..6) */
    hillExponentN: number;
    /** Hill half-activation noise threshold theta (typically 0.25..0.55) */
    hillThresholdTheta: number;
    /** NoisyCoconut agreement count across 5 noise-perturbed latent paths (0..5) */
    noisyCoconutAgreements: number;
    /** Held-out linear probe R^2 (separates faithful state recovery from signal collapse, 0..1) */
    heldOutProbeR2: number;
    /** Raw latent variance metric (can look healthy even during finite-sample signal collapse, 0..1) */
    latentVariance: number;
    /** Finite-sample noise std-dev sigma for sigma^2 * sqrt(d / T) bound */
    sampleNoiseSigma: number;
    /** Latent dimension d */
    latentDimD: number;
    /** Effective sample window length T */
    sampleCountT: number;
    /** Effective rank / IsoScore isotropy metric (0..1) */
    isoScore: number;
    /** Top singular-value spectral drift sigma_1 (> 0.03 triggers spectral drift sentinel) */
    spectralDriftSigma1: number;
    /** Maximum Mean Discrepancy (MMD) distribution drift (0..0.5; > 0.05 triggers drift sentinel) */
    mmdDrift: number;
  };
  /** D (Drive): Phase-space momentum (LeHami / BiJEPA) & step-level trajectory value */
  drive: {
    /** Normalized canonical momentum magnitude |p_t| from Savitzky-Golay stencil (0..1) */
    canonicalMomentum: number;
    /** BiJEPA forward-backward cycle consistency X <-> Y (0..1; prevents shortcut trajectories) */
    biJepaConsistency: number;
    /** KV-PRM O(L) trajectory value score (0..1) */
    kvPrmScore: number;
    /** KV-PRM inference latency in ms (nominal ~4.6 ms at 8B) */
    kvPrmLatencyMs: number;
    /** Uncertainty Head (UHead) confidence score (0..1) */
    uHeadConfidence: number;
    /** Programmatic verifier V_P(x, d) convergence score (0..1) */
    programmaticVerifierScore: number;
  };
  /** S (Stability): Symplectic volume preservation & structural integrity under load */
  stability: {
    /** LeHami symplectic Jacobian log-determinant |log|det J|| (0.0 = exact volume preservation) */
    jacobianLogDetAbs: number;
    /** Structural integrity under load (0..1, e.g. zero-tolerance gate pass ratio) */
    structuralIntegrity: number;
    /** Baseline checkpoint freshness / rollback readiness (0..1) */
    baselineCheckpointHealth: number;
  };
}

export interface SekedDenoiseDiagnostics {
  hillFilteredSignal: number;
  finiteSampleNoiseFloor: number;
  signalCollapseDetected: boolean;
  spectralDriftTriggered: boolean;
  mmdDriftTriggered: boolean;
  ddr5NearRoofline: boolean;
  ddr5Saturated: boolean;
  z3TimeoutRisk: boolean;
  proofreadingUnbindingDominant: boolean;
  burstDropAnomaly: boolean;
  opticalAnomaly: boolean;
  symplecticDriftAnomaly: boolean;
  activeSentinelAlerts: string[];
}

export interface SekedPrimitives {
  E: number;
  R: number;
  C: number;
  D: number;
  S: number;
}

export interface SekedPrimitiveBreakdown {
  key: keyof SekedPrimitives;
  name: string;
  measures: string;
  quantized: number;
  rawNormalized: number;
  status: "healthy" | "degraded" | "critical";
  signals: Array<{ label: string; value: string; alert?: boolean }>;
}

export interface SekedRuntimeBinding {
  actionFamily: SekedActionFamily;
  directive: SekedDirective;
  runtimeAction: string;
  enforcementGate: string;
  permitMode: "VEKLOM_CAPPO_SINGLE_USE" | "Z3_OR_NOISYCOCONUT_HOLD" | "CO2_SARC_DENY_OR_THROTTLE";
  stochasticResetRequired: boolean;
  summary: string;
}

export interface SekedCompilationResult {
  schemaVersion: "1.0.0";
  compiledAt: string;
  stateCode: string;
  primitives: SekedPrimitives;
  metrics: {
    sigma: number;
    clarityIndex: number;
    stabilityIndex: number;
  };
  directive: SekedDirective;
  actionFamily: SekedActionFamily;
  denoise: SekedDenoiseDiagnostics;
  runtimeBinding: SekedRuntimeBinding;
  breakdown: SekedPrimitiveBreakdown[];
  rfc8785Digest: string;
  cappoPermit?: {
    permitId: string;
    scope: "run_now";
    singleUse: true;
    boundStateCode: string;
    boundDigest: string;
    expiresAt: string;
  };
}

export interface SekedPreset {
  id: string;
  label: string;
  description: string;
  expectedFamily: SekedActionFamily;
  telemetry: SekedSensorTelemetryInput;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function roundTo(value: number, decimals = 3): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function quantize0To9(normalized01: number): number {
  return Math.round(clamp(normalized01, 0, 1) * 9);
}

/**
 * Kinetic proofreading Hill function:
 * phi_{N, theta}(x) = x^N / (x^N + theta^N)
 * Squashes small-amplitude noise below threshold theta toward 0 while preserving strong signal.
 */
export function hillSquash(x: number, n: number, theta: number): number {
  const safeX = clamp(x, 0, 1);
  const safeN = clamp(n, 1, 12);
  const safeTheta = clamp(theta, 0.01, 0.99);
  if (safeX === 0) return 0;
  const xPow = safeX ** safeN;
  const thetaPow = safeTheta ** safeN;
  return roundTo(xPow / (xPow + thetaPow), 4);
}

/**
 * Finite-sample spurious noise covariance floor of order sigma^2 * sqrt(d / T).
 * Used to catch latent signal collapse when encoder variance looks healthy on finite samples.
 */
export function computeNoiseCollapseBound(
  noiseSigma: number,
  latentDimD: number,
  sampleCountT: number
): number {
  const s = clamp(noiseSigma, 0, 10);
  const d = Math.max(1, Number.isFinite(latentDimD) ? latentDimD : 1);
  const t = Math.max(1, Number.isFinite(sampleCountT) ? sampleCountT : 1);
  return roundTo(s * s * Math.sqrt(d / t), 4);
}

export function validateSekedTelemetryInput(raw: unknown): SekedSensorTelemetryInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("SEKED telemetry payload must be a structured JSON object.");
  }
  const candidate = raw as Partial<SekedSensorTelemetryInput>;
  if (
    !candidate.energy ||
    !candidate.resistance ||
    !candidate.clarity ||
    !candidate.drive ||
    !candidate.stability
  ) {
    throw new Error(
      "SEKED telemetry requires all five objective sensor groups: energy, resistance, clarity, drive, and stability."
    );
  }

  const num = (val: unknown, fallback: number, min: number, max: number): number => {
    if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
    return clamp(val, min, max);
  };

  return {
    energy: {
      edpRatio: num(candidate.energy.edpRatio, 1.0, 0.1, 5.0),
      gridCarbonGPerKwh: num(candidate.energy.gridCarbonGPerKwh, 180, 0, 1200),
      waterStressIndex: num(candidate.energy.waterStressIndex, 0.25, 0, 1),
      ddr5BandwidthGbPerSec: num(candidate.energy.ddr5BandwidthGbPerSec, 44, 0, 80),
      greenSarcBudgetPct: num(candidate.energy.greenSarcBudgetPct, 82, 0, 100),
    },
    resistance: {
      jepaSurprise: num(candidate.resistance.jepaSurprise, 0.18, 0, 1),
      z3LatencyMs: num(candidate.resistance.z3LatencyMs, 4.2, 0, 40),
      proofreadingLambda: num(candidate.resistance.proofreadingLambda, 0.45, 0, 4),
      burstPacketDrops: Math.round(num(candidate.resistance.burstPacketDrops, 0, 0, 20)),
      opticalFringeVisibility: num(candidate.resistance.opticalFringeVisibility, 0.995, 0.5, 1),
      discardPortViolations: Math.round(num(candidate.resistance.discardPortViolations, 0, 0, 20)),
    },
    clarity: {
      rawSignalAmplitude: num(candidate.clarity.rawSignalAmplitude, 0.84, 0, 1),
      hillExponentN: num(candidate.clarity.hillExponentN, 4, 1, 12),
      hillThresholdTheta: num(candidate.clarity.hillThresholdTheta, 0.35, 0.05, 0.9),
      noisyCoconutAgreements: Math.round(num(candidate.clarity.noisyCoconutAgreements, 5, 0, 5)),
      heldOutProbeR2: num(candidate.clarity.heldOutProbeR2, 0.88, 0, 1),
      latentVariance: num(candidate.clarity.latentVariance, 0.78, 0, 1),
      sampleNoiseSigma: num(candidate.clarity.sampleNoiseSigma, 0.22, 0.01, 3),
      latentDimD: Math.round(num(candidate.clarity.latentDimD, 256, 4, 16384)),
      sampleCountT: Math.round(num(candidate.clarity.sampleCountT, 4096, 16, 1_000_000)),
      isoScore: num(candidate.clarity.isoScore, 0.82, 0, 1),
      spectralDriftSigma1: num(candidate.clarity.spectralDriftSigma1, 0.012, 0, 0.5),
      mmdDrift: num(candidate.clarity.mmdDrift, 0.018, 0, 0.5),
    },
    drive: {
      canonicalMomentum: num(candidate.drive.canonicalMomentum, 0.82, 0, 1),
      biJepaConsistency: num(candidate.drive.biJepaConsistency, 0.9, 0, 1),
      kvPrmScore: num(candidate.drive.kvPrmScore, 0.86, 0, 1),
      kvPrmLatencyMs: num(candidate.drive.kvPrmLatencyMs, 4.6, 0.5, 50),
      uHeadConfidence: num(candidate.drive.uHeadConfidence, 0.84, 0, 1),
      programmaticVerifierScore: num(candidate.drive.programmaticVerifierScore, 0.92, 0, 1),
    },
    stability: {
      jacobianLogDetAbs: num(candidate.stability.jacobianLogDetAbs, 0.015, 0, 2),
      structuralIntegrity: num(candidate.stability.structuralIntegrity, 0.94, 0, 1),
      baselineCheckpointHealth: num(candidate.stability.baselineCheckpointHealth, 0.96, 0, 1),
    },
  };
}

/**
 * Stage 1 -> Stage 2 -> Stage 3 stateless SEKED Closed-Loop Telemetry Compiler:
 * 1. Denoise raw telemetry with Hill function, finite-sample collapse sentinel, & spectral/MMD drift checks
 * 2. Quantize verified primitives [E][R][C][D][S] (0..9) and compute sigma, CI, and SI
 * 3. Compile into one of the 9 unambiguous SEKED directives bound to runtime actions
 */
export function compileSekedTelemetry(
  rawInput: SekedSensorTelemetryInput
): SekedCompilationResult {
  const input = validateSekedTelemetryInput(rawInput);
  const alerts: string[] = [];

  // --- STAGE 1: DENOISE & SENTINEL GATES ---
  const hillFilteredSignal = hillSquash(
    input.clarity.rawSignalAmplitude,
    input.clarity.hillExponentN,
    input.clarity.hillThresholdTheta
  );
  const finiteSampleNoiseFloor = computeNoiseCollapseBound(
    input.clarity.sampleNoiseSigma,
    input.clarity.latentDimD,
    input.clarity.sampleCountT
  );

  // Signal Collapse Sentinel: encoder looks healthy on latentVariance yet fails held-out probe R^2
  // or falls into finite-sample noise floor / low IsoScore effective rank
  const signalCollapseDetected =
    (input.clarity.latentVariance >= 0.5 && input.clarity.heldOutProbeR2 < 0.45) ||
    input.clarity.heldOutProbeR2 <= finiteSampleNoiseFloor ||
    input.clarity.isoScore < 0.35;

  const spectralDriftTriggered = input.clarity.spectralDriftSigma1 > 0.03;
  const mmdDriftTriggered = input.clarity.mmdDrift > 0.05;

  const ddr5NearRoofline = input.energy.ddr5BandwidthGbPerSec >= 76;
  const ddr5Saturated = input.energy.ddr5BandwidthGbPerSec >= 80;
  const z3TimeoutRisk = input.resistance.z3LatencyMs >= 15;
  const proofreadingUnbindingDominant = input.resistance.proofreadingLambda > 1.0;
  const burstDropAnomaly = input.resistance.burstPacketDrops >= 3;
  const opticalAnomaly =
    input.resistance.opticalFringeVisibility <= 0.98 ||
    input.resistance.discardPortViolations > 1;
  const symplecticDriftAnomaly = input.stability.jacobianLogDetAbs > 0.12;

  if (signalCollapseDetected) {
    alerts.push(
      `Signal collapse sentinel tripped: held-out probe R² (${input.clarity.heldOutProbeR2.toFixed(
        2
      )}) vs noise floor σ²√(d/T)=${finiteSampleNoiseFloor.toFixed(3)} despite latent variance ${input.clarity.latentVariance.toFixed(2)}.`
    );
  }
  if (spectralDriftTriggered) {
    alerts.push(
      `Spectral drift alert: σ₁=${input.clarity.spectralDriftSigma1.toFixed(3)} exceeds 0.030 threshold.`
    );
  }
  if (mmdDriftTriggered) {
    alerts.push(
      `MMD distribution drift alert: MMD=${input.clarity.mmdDrift.toFixed(3)} exceeds 0.050 threshold.`
    );
  }
  if (ddr5Saturated) {
    alerts.push(
      `DDR5-5600 memory bandwidth saturated at ${input.energy.ddr5BandwidthGbPerSec.toFixed(1)} GB/s (80 GB/s hard wall).`
    );
  } else if (ddr5NearRoofline) {
    alerts.push(
      `DDR5-5600 memory bandwidth breached 76 GB/s roofline (${input.energy.ddr5BandwidthGbPerSec.toFixed(1)} GB/s).`
    );
  }
  if (z3TimeoutRisk) {
    alerts.push(
      `Z3 symbolic solver reached ${input.resistance.z3LatencyMs.toFixed(1)} ms (>= 15.0 ms timeout boundary).`
    );
  }
  if (proofreadingUnbindingDominant) {
    alerts.push(
      `Kinetic proofreading unbinding dominates (Λ=${input.resistance.proofreadingLambda.toFixed(2)} > 1.0).`
    );
  }
  if (burstDropAnomaly) {
    alerts.push(
      `Physical burst packet drops detected (${input.resistance.burstPacketDrops} consecutive drops >= 3).`
    );
  }
  if (opticalAnomaly) {
    alerts.push(
      `Optical fault: fringe visibility V=${input.resistance.opticalFringeVisibility.toFixed(3)} (<=0.98) / discard port D_vio^0=${input.resistance.discardPortViolations}.`
    );
  }
  if (symplecticDriftAnomaly) {
    alerts.push(
      `LeHami symplectic volume drift: |log|det J||=${input.stability.jacobianLogDetAbs.toFixed(3)} deviates from 0.`
    );
  }

  // --- STAGE 2: QUANTIZE [E][R][C][D][S] ONTO 0..9 ---
  // E (Energy): Compute EDP, grid carbon, water stress, DDR5 roofline headroom, Green SARC budget
  const edpScore = clamp(1 - (input.energy.edpRatio - 0.5) / 2.5, 0, 1);
  const carbonScore = clamp(1 - input.energy.gridCarbonGPerKwh / 750, 0, 1);
  const waterScore = clamp(1 - input.energy.waterStressIndex, 0, 1);
  const ddr5HeadroomScore = ddr5Saturated
    ? 0
    : clamp((76 - input.energy.ddr5BandwidthGbPerSec) / 56 + 0.15, 0, 1);
  const sarcBudgetScore = clamp(input.energy.greenSarcBudgetPct / 100, 0, 1);

  let energyNormalized =
    0.22 * edpScore +
    0.18 * carbonScore +
    0.10 * waterScore +
    0.25 * ddr5HeadroomScore +
    0.25 * sarcBudgetScore;
  if (ddr5Saturated) energyNormalized = Math.min(energyNormalized, 0.22);
  if (sarcBudgetScore < 0.15) energyNormalized = Math.min(energyNormalized, 0.2);

  // R (Resistance): JEPA surprise, Z3 latency, kinetic proofreading Lambda, burst drops, optical faults
  const z3Drag = clamp(input.resistance.z3LatencyMs / 15, 0, 1.2);
  const lambdaDrag = clamp(input.resistance.proofreadingLambda / 1.8, 0, 1.2);
  const burstDrag = clamp(input.resistance.burstPacketDrops / 5, 0, 1);
  const opticalDrag = clamp(
    (input.resistance.opticalFringeVisibility <= 0.98
      ? (0.99 - input.resistance.opticalFringeVisibility) * 14
      : 0) +
      (input.resistance.discardPortViolations > 1
        ? clamp(input.resistance.discardPortViolations / 4, 0.35, 1)
        : 0),
    0,
    1
  );

  let resistanceNormalized = clamp(
    0.30 * input.resistance.jepaSurprise +
      0.24 * Math.min(1, z3Drag) +
      0.18 * Math.min(1, lambdaDrag) +
      0.14 * burstDrag +
      0.14 * opticalDrag,
    0,
    1
  );
  if (z3TimeoutRisk || opticalAnomaly || burstDropAnomaly) {
    resistanceNormalized = Math.max(resistanceNormalized, 0.62);
  }
  if (ddr5Saturated) {
    resistanceNormalized = Math.max(resistanceNormalized, 0.72);
  }

  // C (Clarity): Denoised Hill signal, NoisyCoconut 5-path consensus, held-out probe R^2, IsoScore
  const consensusScore = clamp(input.clarity.noisyCoconutAgreements / 5, 0, 1);
  let clarityNormalized =
    0.26 * hillFilteredSignal +
    0.30 * consensusScore +
    0.28 * input.clarity.heldOutProbeR2 +
    0.16 * input.clarity.isoScore;

  // Denoise before quantizing: collapse or drift sentinels prevent noise/pareidolia from inflating C
  if (signalCollapseDetected) {
    clarityNormalized = Math.min(clarityNormalized * 0.45, 0.34);
  }
  if (spectralDriftTriggered) {
    clarityNormalized = Math.min(clarityNormalized * 0.72, 0.46);
  }
  if (mmdDriftTriggered) {
    clarityNormalized = Math.min(clarityNormalized * 0.75, 0.48);
  }
  if (input.clarity.noisyCoconutAgreements <= 2) {
    clarityNormalized = Math.min(clarityNormalized, 0.42);
  }
  clarityNormalized = clamp(clarityNormalized, 0, 1);

  // D (Drive): LeHami canonical momentum, BiJEPA cycle consistency, KV-PRM, UHeads, programmatic verifier V_P
  const kvLatencyPenalty = input.drive.kvPrmLatencyMs > 12 ? 0.85 : 1.0;
  let driveNormalized =
    (0.22 * input.drive.canonicalMomentum +
      0.22 * input.drive.biJepaConsistency +
      0.22 * input.drive.kvPrmScore +
      0.14 * input.drive.uHeadConfidence +
      0.20 * input.drive.programmaticVerifierScore) *
    kvLatencyPenalty;

  // Prevent signal collapse or shortcut trajectories from inflating D
  if (signalCollapseDetected) {
    driveNormalized = Math.min(driveNormalized * 0.65, 0.55);
  }
  if (input.drive.biJepaConsistency < 0.45) {
    driveNormalized = Math.min(driveNormalized, 0.45);
  }
  driveNormalized = clamp(driveNormalized, 0, 1);

  // S (Stability): LeHami symplectic volume preservation (|log|det J|| ~ 0), structural integrity, baseline health
  const symplecticScore = clamp(1 - input.stability.jacobianLogDetAbs / 0.35, 0, 1);
  let stabilityNormalized =
    0.45 * symplecticScore +
    0.35 * input.stability.structuralIntegrity +
    0.20 * input.stability.baselineCheckpointHealth;
  if (symplecticDriftAnomaly) {
    stabilityNormalized = Math.min(stabilityNormalized, 0.48);
  }
  if (opticalAnomaly && burstDropAnomaly) {
    stabilityNormalized = Math.min(stabilityNormalized, 0.4);
  }
  stabilityNormalized = clamp(stabilityNormalized, 0, 1);

  const primitives: SekedPrimitives = {
    E: quantize0To9(energyNormalized),
    R: quantize0To9(resistanceNormalized),
    C: quantize0To9(clarityNormalized),
    D: quantize0To9(driveNormalized),
    S: quantize0To9(stabilityNormalized),
  };

  const stateCode = `${primitives.E}${primitives.R}${primitives.C}${primitives.D}${primitives.S}`;

  // Stateless SEKED compiler invariants: sigma, CI, SI
  const sigma = roundTo((primitives.E + primitives.D) / (primitives.R + 2), 2);
  const clarityPenalty =
    signalCollapseDetected || spectralDriftTriggered || mmdDriftTriggered ? 0.82 : 1.0;
  const clarityIndex = roundTo(clamp((primitives.C / 9) * clarityPenalty, 0, 1), 2);
  const highResistanceDrain = Math.max(0, primitives.R - 6) / 9;
  const stabilityIndex = roundTo(
    clamp((primitives.S / 9) * (1 - highResistanceDrain), 0, 1),
    2
  );

  // --- STAGE 3: COMPILE INTO ONE OF 9 UNAMBIGUOUS DIRECTIVES & BIND RUNTIME ACTION ---
  let directive: SekedDirective;
  let actionFamily: SekedActionFamily;

  if (sigma < 1.0 || stabilityIndex < 0.35 || (ddr5Saturated && primitives.E <= 2)) {
    directive = "HALT";
    actionFamily = "HALT_SCALE_BACK";
  } else if (sigma >= 6.0 || stabilityIndex < 0.5) {
    directive = "SCALE_BACK";
    actionFamily = "HALT_SCALE_BACK";
  } else if (clarityIndex < 0.5) {
    if (z3TimeoutRisk || primitives.R >= 5) {
      directive = "WAIT";
    } else {
      directive = "CLARIFY";
    }
    actionFamily = "CLARIFY_WAIT";
  } else if (sigma < 2.0 || stabilityIndex < 0.65) {
    if (sigma < 1.5 || z3TimeoutRisk) {
      directive = "WAIT";
      actionFamily = "CLARIFY_WAIT";
    } else {
      directive = "STABILIZE";
      actionFamily = "HALT_SCALE_BACK";
    }
  } else if (clarityIndex < 0.65) {
    directive = "PROBE";
    actionFamily = "CLARIFY_WAIT";
  } else if (sigma >= 4.5 && clarityIndex >= 0.78 && stabilityIndex >= 0.78) {
    directive = "EXPAND";
    actionFamily = "EXECUTE_EXPAND";
  } else if (sigma >= 3.2 && primitives.R >= 2 && clarityIndex >= 0.72) {
    directive = "OPTIMIZE";
    actionFamily = "EXECUTE_EXPAND";
  } else {
    directive = "EXECUTE";
    actionFamily = "EXECUTE_EXPAND";
  }

  const runtimeBinding = buildRuntimeBinding({
    directive,
    actionFamily,
    sigma,
    clarityIndex,
    stabilityIndex,
    z3TimeoutRisk,
    signalCollapseDetected,
  });

  const breakdown: SekedPrimitiveBreakdown[] = [
    {
      key: "E",
      name: "Energy",
      measures: "Available fuel for action",
      quantized: primitives.E,
      rawNormalized: roundTo(energyNormalized, 3),
      status: primitives.E >= 6 ? "healthy" : primitives.E >= 3 ? "degraded" : "critical",
      signals: [
        { label: "EDP Ratio", value: `${input.energy.edpRatio.toFixed(2)}x` },
        {
          label: "CO2 Router",
          value: `${Math.round(input.energy.gridCarbonGPerKwh)} gCO2/kWh`,
          alert: input.energy.gridCarbonGPerKwh > 450,
        },
        {
          label: "DDR5-5600 BW",
          value: `${input.energy.ddr5BandwidthGbPerSec.toFixed(1)} / 76 GB/s`,
          alert: ddr5NearRoofline,
        },
        {
          label: "Green SARC Budget",
          value: `${Math.round(input.energy.greenSarcBudgetPct)}%`,
          alert: input.energy.greenSarcBudgetPct < 25,
        },
      ],
    },
    {
      key: "R",
      name: "Resistance",
      measures: "Friction opposing movement",
      quantized: primitives.R,
      rawNormalized: roundTo(resistanceNormalized, 3),
      status: primitives.R <= 3 ? "healthy" : primitives.R <= 5 ? "degraded" : "critical",
      signals: [
        {
          label: "JEPA Surprise",
          value: input.resistance.jepaSurprise.toFixed(2),
          alert: input.resistance.jepaSurprise > 0.55,
        },
        {
          label: "Z3 Solver Latency",
          value: `${input.resistance.z3LatencyMs.toFixed(1)} / 15 ms`,
          alert: z3TimeoutRisk,
        },
        {
          label: "Proofreading Λ",
          value: input.resistance.proofreadingLambda.toFixed(2),
          alert: proofreadingUnbindingDominant,
        },
        {
          label: "Optical V / Drops",
          value: `V=${input.resistance.opticalFringeVisibility.toFixed(3)} · ${input.resistance.burstPacketDrops} drops`,
          alert: opticalAnomaly || burstDropAnomaly,
        },
      ],
    },
    {
      key: "C",
      name: "Clarity",
      measures: "Signal-to-noise in thought",
      quantized: primitives.C,
      rawNormalized: roundTo(clarityNormalized, 3),
      status: primitives.C >= 6 ? "healthy" : primitives.C >= 4 ? "degraded" : "critical",
      signals: [
        {
          label: "Hill φ(x)",
          value: `${hillFilteredSignal.toFixed(3)} (N=${input.clarity.hillExponentN}, θ=${input.clarity.hillThresholdTheta.toFixed(2)})`,
          alert: hillFilteredSignal < 0.5,
        },
        {
          label: "NoisyCoconut",
          value: `${input.clarity.noisyCoconutAgreements}/5 consensus`,
          alert: input.clarity.noisyCoconutAgreements < 4,
        },
        {
          label: "Probe R² vs Noise",
          value: `R²=${input.clarity.heldOutProbeR2.toFixed(2)} (floor ${finiteSampleNoiseFloor.toFixed(3)})`,
          alert: signalCollapseDetected,
        },
        {
          label: "σ₁ / MMD Drift",
          value: `σ₁=${input.clarity.spectralDriftSigma1.toFixed(3)} · MMD=${input.clarity.mmdDrift.toFixed(3)}`,
          alert: spectralDriftTriggered || mmdDriftTriggered,
        },
      ],
    },
    {
      key: "D",
      name: "Drive",
      measures: "Directional pull toward outcome",
      quantized: primitives.D,
      rawNormalized: roundTo(driveNormalized, 3),
      status: primitives.D >= 6 ? "healthy" : primitives.D >= 4 ? "degraded" : "critical",
      signals: [
        {
          label: "LeHami |p_t|",
          value: input.drive.canonicalMomentum.toFixed(2),
        },
        {
          label: "BiJEPA X↔Y",
          value: input.drive.biJepaConsistency.toFixed(2),
          alert: input.drive.biJepaConsistency < 0.55,
        },
        {
          label: "KV-PRM (O(L))",
          value: `${input.drive.kvPrmScore.toFixed(2)} (${input.drive.kvPrmLatencyMs.toFixed(1)} ms)`,
        },
        {
          label: "Verifier V_P",
          value: input.drive.programmaticVerifierScore.toFixed(2),
          alert: input.drive.programmaticVerifierScore < 0.55,
        },
      ],
    },
    {
      key: "S",
      name: "Stability",
      measures: "Structural integrity under load",
      quantized: primitives.S,
      rawNormalized: roundTo(stabilityNormalized, 3),
      status: primitives.S >= 7 ? "healthy" : primitives.S >= 4 ? "degraded" : "critical",
      signals: [
        {
          label: "Symplectic |log|det J||",
          value: input.stability.jacobianLogDetAbs.toFixed(3),
          alert: symplecticDriftAnomaly,
        },
        {
          label: "Load Integrity",
          value: `${Math.round(input.stability.structuralIntegrity * 100)}%`,
          alert: input.stability.structuralIntegrity < 0.7,
        },
        {
          label: "Baseline Checkpoint",
          value: `${Math.round(input.stability.baselineCheckpointHealth * 100)}% ready`,
        },
      ],
    },
  ];

  const compiledAt = new Date().toISOString();
  const canonicalPayload = canonicalizeRfc8785({
    schema_version: "1.0.0",
    state_code: stateCode,
    primitives,
    metrics: { sigma, clarityIndex, stabilityIndex },
    directive,
    action_family: actionFamily,
    denoise: {
      hillFilteredSignal,
      finiteSampleNoiseFloor,
      signalCollapseDetected,
      spectralDriftTriggered,
      mmdDriftTriggered,
    },
  });
  const rfc8785Digest = `sha256:${sha256Hex(canonicalPayload)}`;

  return {
    schemaVersion: "1.0.0",
    compiledAt,
    stateCode,
    primitives,
    metrics: {
      sigma,
      clarityIndex,
      stabilityIndex,
    },
    directive,
    actionFamily,
    denoise: {
      hillFilteredSignal,
      finiteSampleNoiseFloor,
      signalCollapseDetected,
      spectralDriftTriggered,
      mmdDriftTriggered,
      ddr5NearRoofline,
      ddr5Saturated,
      z3TimeoutRisk,
      proofreadingUnbindingDominant,
      burstDropAnomaly,
      opticalAnomaly,
      symplecticDriftAnomaly,
      activeSentinelAlerts: alerts,
    },
    runtimeBinding,
    breakdown,
    rfc8785Digest,
  };
}

function buildRuntimeBinding(params: {
  directive: SekedDirective;
  actionFamily: SekedActionFamily;
  sigma: number;
  clarityIndex: number;
  stabilityIndex: number;
  z3TimeoutRisk: boolean;
  signalCollapseDetected: boolean;
}): SekedRuntimeBinding {
  const { directive, actionFamily, sigma, clarityIndex, stabilityIndex, z3TimeoutRisk, signalCollapseDetected } =
    params;

  if (actionFamily === "HALT_SCALE_BACK") {
    const isDeny = directive === "HALT";
    return {
      actionFamily,
      directive,
      runtimeAction: isDeny
        ? "CO2 Router / SARC DENY + Stochastic Reset to Verified Baseline"
        : "CO2 Router / SARC THROTTLE + Stochastic Reset Guard",
      enforcementGate: "Fail-Closed Containment Interlock (HTTP 423 / Reset)",
      permitMode: "CO2_SARC_DENY_OR_THROTTLE",
      stochasticResetRequired: true,
      summary: isDeny
        ? `σ=${sigma.toFixed(2)}, SI=${stabilityIndex.toFixed(2)} breached containment floor. Execution denied by CO2 Router / Green SARC and rolled back via stochastic resetting to the last verified checkpoint.`
        : `σ=${sigma.toFixed(2)}, SI=${stabilityIndex.toFixed(2)} exceeded damping envelope. Throttling throughput via CO2 Router / SARC and staging stochastic reset until symplectic stability recovers.`,
    };
  }

  if (actionFamily === "CLARIFY_WAIT") {
    const needsZ3 = directive === "WAIT" || z3TimeoutRisk;
    return {
      actionFamily,
      directive,
      runtimeAction: needsZ3
        ? "Escalate to 15 ms Z3 Symbolic Gate + NoisyCoconut 5-Path Resample"
        : "Trigger NoisyCoconut 5-Path Counterfactual Consensus Sampling",
      enforcementGate: needsZ3 ? "15 ms Z3 Formal Verifier Gate" : "NoisyCoconut Counterfactual Consensus Gate",
      permitMode: "Z3_OR_NOISYCOCONUT_HOLD",
      stochasticResetRequired: false,
      summary: signalCollapseDetected
        ? `Input-boundary collapse sentinel suppressed unverified clarity (CI=${clarityIndex.toFixed(2)} < 0.50). Holding commit pending 5-path NoisyCoconut consensus and external probe verification.`
        : `Clarity/friction envelope (CI=${clarityIndex.toFixed(2)}, σ=${sigma.toFixed(2)}) requires verification before commit. Escalating to ${needsZ3 ? "the 15 ms Z3 symbolic gate" : "NoisyCoconut 5-path counterfactual sampling"}.`,
    };
  }

  return {
    actionFamily,
    directive,
    runtimeAction: `Authorize run_now (${directive}) under Single-Use VEKLOM CAPPO Capability Permit`,
    enforcementGate: "VEKLOM CAPPO Single-Use Execution Permit",
    permitMode: "VEKLOM_CAPPO_SINGLE_USE",
    stochasticResetRequired: false,
    summary: `All objective sensors cleared denoising & drift sentinels (σ=${sigma.toFixed(2)} ∈ [2.0, 6.0), CI=${clarityIndex.toFixed(2)} ≥ 0.50, SI=${stabilityIndex.toFixed(2)}). Authorizing bounded run_now execution via single-use CAPPO permit.`,
  };
}

export const SEKED_TELEMETRY_PRESETS: SekedPreset[] = [
  {
    id: "nominal-execute",
    label: "Nominal CAPPO Execute",
    description:
      "Clean DDR5 headroom, low carbon, 5/5 NoisyCoconut consensus, strong probe R², and exact symplectic stability -> run_now under CAPPO permit.",
    expectedFamily: "EXECUTE_EXPAND",
    telemetry: {
      energy: {
        edpRatio: 0.72,
        gridCarbonGPerKwh: 115,
        waterStressIndex: 0.18,
        ddr5BandwidthGbPerSec: 42.5,
        greenSarcBudgetPct: 88,
      },
      resistance: {
        jepaSurprise: 0.14,
        z3LatencyMs: 3.4,
        proofreadingLambda: 0.38,
        burstPacketDrops: 0,
        opticalFringeVisibility: 0.996,
        discardPortViolations: 0,
      },
      clarity: {
        rawSignalAmplitude: 0.88,
        hillExponentN: 4,
        hillThresholdTheta: 0.35,
        noisyCoconutAgreements: 5,
        heldOutProbeR2: 0.91,
        latentVariance: 0.82,
        sampleNoiseSigma: 0.18,
        latentDimD: 256,
        sampleCountT: 4096,
        isoScore: 0.86,
        spectralDriftSigma1: 0.011,
        mmdDrift: 0.014,
      },
      drive: {
        canonicalMomentum: 0.85,
        biJepaConsistency: 0.92,
        kvPrmScore: 0.88,
        kvPrmLatencyMs: 4.6,
        uHeadConfidence: 0.87,
        programmaticVerifierScore: 0.94,
      },
      stability: {
        jacobianLogDetAbs: 0.008,
        structuralIntegrity: 0.96,
        baselineCheckpointHealth: 0.98,
      },
    },
  },
  {
    id: "signal-collapse",
    label: "Latent Signal Collapse (Clarify)",
    description:
      "Latent variance looks healthy (0.81), yet held-out probe R² collapses to 0.24 near σ²√(d/T) with σ₁=0.054 spectral drift and 2/5 NoisyCoconut agreement.",
    expectedFamily: "CLARIFY_WAIT",
    telemetry: {
      energy: {
        edpRatio: 0.95,
        gridCarbonGPerKwh: 190,
        waterStressIndex: 0.22,
        ddr5BandwidthGbPerSec: 52.0,
        greenSarcBudgetPct: 76,
      },
      resistance: {
        jepaSurprise: 0.28,
        z3LatencyMs: 6.2,
        proofreadingLambda: 0.62,
        burstPacketDrops: 0,
        opticalFringeVisibility: 0.992,
        discardPortViolations: 0,
      },
      clarity: {
        rawSignalAmplitude: 0.64,
        hillExponentN: 4,
        hillThresholdTheta: 0.4,
        noisyCoconutAgreements: 2,
        heldOutProbeR2: 0.24,
        latentVariance: 0.81,
        sampleNoiseSigma: 0.72,
        latentDimD: 512,
        sampleCountT: 2048,
        isoScore: 0.28,
        spectralDriftSigma1: 0.054,
        mmdDrift: 0.072,
      },
      drive: {
        canonicalMomentum: 0.76,
        biJepaConsistency: 0.74,
        kvPrmScore: 0.72,
        kvPrmLatencyMs: 5.1,
        uHeadConfidence: 0.68,
        programmaticVerifierScore: 0.7,
      },
      stability: {
        jacobianLogDetAbs: 0.025,
        structuralIntegrity: 0.88,
        baselineCheckpointHealth: 0.95,
      },
    },
  },
  {
    id: "bandwidth-carbon-halt",
    label: "DDR5 Saturation & Carbon Halt",
    description:
      "DDR5-5600 hits 80 GB/s saturation, Green SARC budget drops to 11%, carbon spikes to 690 gCO2/kWh, and proofreading Λ=1.65 -> HALT + stochastic reset.",
    expectedFamily: "HALT_SCALE_BACK",
    telemetry: {
      energy: {
        edpRatio: 2.65,
        gridCarbonGPerKwh: 690,
        waterStressIndex: 0.82,
        ddr5BandwidthGbPerSec: 80.0,
        greenSarcBudgetPct: 11,
      },
      resistance: {
        jepaSurprise: 0.74,
        z3LatencyMs: 16.4,
        proofreadingLambda: 1.65,
        burstPacketDrops: 4,
        opticalFringeVisibility: 0.971,
        discardPortViolations: 3,
      },
      clarity: {
        rawSignalAmplitude: 0.42,
        hillExponentN: 4,
        hillThresholdTheta: 0.35,
        noisyCoconutAgreements: 2,
        heldOutProbeR2: 0.48,
        latentVariance: 0.56,
        sampleNoiseSigma: 0.35,
        latentDimD: 256,
        sampleCountT: 2048,
        isoScore: 0.52,
        spectralDriftSigma1: 0.041,
        mmdDrift: 0.061,
      },
      drive: {
        canonicalMomentum: 0.31,
        biJepaConsistency: 0.41,
        kvPrmScore: 0.38,
        kvPrmLatencyMs: 14.2,
        uHeadConfidence: 0.42,
        programmaticVerifierScore: 0.35,
      },
      stability: {
        jacobianLogDetAbs: 0.24,
        structuralIntegrity: 0.42,
        baselineCheckpointHealth: 0.94,
      },
    },
  },
  {
    id: "z3-optical-wait",
    label: "Z3 Timeout & Optical Fringe Wait",
    description:
      "Z3 latency hits 15.8 ms timeout with optical fringe visibility V=0.974 and discard-port anomaly D_vio^0=2 -> WAIT at 15 ms symbolic gate.",
    expectedFamily: "CLARIFY_WAIT",
    telemetry: {
      energy: {
        edpRatio: 1.05,
        gridCarbonGPerKwh: 190,
        waterStressIndex: 0.22,
        ddr5BandwidthGbPerSec: 60.0,
        greenSarcBudgetPct: 76,
      },
      resistance: {
        jepaSurprise: 0.52,
        z3LatencyMs: 15.8,
        proofreadingLambda: 1.18,
        burstPacketDrops: 1,
        opticalFringeVisibility: 0.974,
        discardPortViolations: 2,
      },
      clarity: {
        rawSignalAmplitude: 0.56,
        hillExponentN: 4,
        hillThresholdTheta: 0.42,
        noisyCoconutAgreements: 3,
        heldOutProbeR2: 0.62,
        latentVariance: 0.68,
        sampleNoiseSigma: 0.26,
        latentDimD: 256,
        sampleCountT: 4096,
        isoScore: 0.66,
        spectralDriftSigma1: 0.036,
        mmdDrift: 0.044,
      },
      drive: {
        canonicalMomentum: 0.72,
        biJepaConsistency: 0.8,
        kvPrmScore: 0.76,
        kvPrmLatencyMs: 6.2,
        uHeadConfidence: 0.74,
        programmaticVerifierScore: 0.78,
      },
      stability: {
        jacobianLogDetAbs: 0.032,
        structuralIntegrity: 0.88,
        baselineCheckpointHealth: 0.96,
      },
    },
  },
];
