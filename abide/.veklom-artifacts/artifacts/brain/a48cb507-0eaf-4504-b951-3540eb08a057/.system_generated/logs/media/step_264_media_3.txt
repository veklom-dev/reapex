/**
 * Real-Time Bus Telemetry State Machine
 *
 * Controls the orthogonal hardware bus visual & semantic state
 * driven by incoming telemetry signals from background agent workers.
 */

export type BusSignalState =
  | 'BLUEPRINT'       // Stage 01 Plan: Dashed Cyan
  | 'PENDING'         // Stage 02 Build / Sandbox Running: Pulsing Amber
  | 'VERIFIED'        // Stage 03 Test Passed: Electric Data-Bus Cyan / Emerald
  | 'FALSIFIED_SAFE'  // Stage 04 Stress Poke Survived: Shielded Cyan
  | 'SEALED_GOLD'     // Stage 05 Signed & Merkle Sealed: Proof Gold
  | 'FAULT';          // Incompatible Physics / Security Breach / Test Fail: Die-Edge Crimson

export type BusTelemetryEvent =
  | { type: 'WIRE_SNAPPED' }
  | { type: 'WORKER_COMPILE_START'; jobId: string }
  | { type: 'SCHEMA_COMPATIBLE'; latencyMs: number; costUsd: number }
  | { type: 'COMPATIBILITY_FAULT'; code: string; reason: string; suggestedPillar?: string }
  | { type: 'FALSIFICATION_START' }
  | { type: 'FALSIFICATION_PASSED'; probesSurvived: number }
  | { type: 'FALSIFICATION_CRACKED'; code: string; reason: string }
  | { type: 'HUMAN_DCO_SEALED'; merkleHash: string }
  | { type: 'RESET_BLUEPRINT' };

export interface BusMachineSnapshot {
  state: BusSignalState;
  strokeColor: string;
  labelBadge: string;
  isDashed: boolean;
  isAnimated: boolean;
  pulseSpeed: 'none' | 'normal' | 'fast';
  latencyMs: number | null;
  costUsd: number | null;
  faultCode: string | null;
  faultReason: string | null;
  suggestedFixPillar: string | null;
  probesSurvived: number;
  merkleHash: string | null;
}

export const BUS_STATE_COLORS: Record<BusSignalState, string> = {
  BLUEPRINT: '#00D8F0',
  PENDING: '#F59E0B',
  VERIFIED: '#00D8F0',
  FALSIFIED_SAFE: '#34C759',
  SEALED_GOLD: '#E6D35C',
  FAULT: '#D94B4B',
};

export function createInitialBusSnapshot(): BusMachineSnapshot {
  return {
    state: 'BLUEPRINT',
    strokeColor: BUS_STATE_COLORS.BLUEPRINT,
    labelBadge: 'BLUEPRINT',
    isDashed: true,
    isAnimated: false,
    pulseSpeed: 'none',
    latencyMs: null,
    costUsd: null,
    faultCode: null,
    faultReason: null,
    suggestedFixPillar: null,
    probesSurvived: 0,
    merkleHash: null,
  };
}

export function transitionBusState(
  current: BusMachineSnapshot,
  event: BusTelemetryEvent
): BusMachineSnapshot {
  switch (event.type) {
    case 'WIRE_SNAPPED':
    case 'RESET_BLUEPRINT':
      return createInitialBusSnapshot();

    case 'WORKER_COMPILE_START':
      return {
        ...current,
        state: 'PENDING',
        strokeColor: BUS_STATE_COLORS.PENDING,
        labelBadge: 'COMPILING',
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'fast',
        faultCode: null,
        faultReason: null,
      };

    case 'SCHEMA_COMPATIBLE':
      return {
        ...current,
        state: 'VERIFIED',
        strokeColor: BUS_STATE_COLORS.VERIFIED,
        labelBadge: `${event.latencyMs}ms OK`,
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'normal',
        latencyMs: event.latencyMs,
        costUsd: event.costUsd,
        faultCode: null,
        faultReason: null,
        suggestedFixPillar: null,
      };

    case 'COMPATIBILITY_FAULT':
      return {
        ...current,
        state: 'FAULT',
        strokeColor: BUS_STATE_COLORS.FAULT,
        labelBadge: event.code,
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'fast',
        faultCode: event.code,
        faultReason: event.reason,
        suggestedFixPillar: event.suggestedPillar ?? null,
        merkleHash: null,
      };

    case 'FALSIFICATION_START':
      if (current.state === 'FAULT') return current;
      return {
        ...current,
        state: 'PENDING',
        strokeColor: BUS_STATE_COLORS.PENDING,
        labelBadge: 'STRESS POKE',
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'fast',
      };

    case 'FALSIFICATION_PASSED':
      if (current.state === 'FAULT') return current;
      return {
        ...current,
        state: 'FALSIFIED_SAFE',
        strokeColor: BUS_STATE_COLORS.FALSIFIED_SAFE,
        labelBadge: `${event.probesSurvived} PROBES OK`,
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'normal',
        probesSurvived: event.probesSurvived,
        faultCode: null,
        faultReason: null,
      };

    case 'FALSIFICATION_CRACKED':
      return {
        ...current,
        state: 'FAULT',
        strokeColor: BUS_STATE_COLORS.FAULT,
        labelBadge: event.code,
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'fast',
        faultCode: event.code,
        faultReason: event.reason,
        merkleHash: null,
      };

    case 'HUMAN_DCO_SEALED':
      if (current.state === 'FAULT') return current;
      return {
        ...current,
        state: 'SEALED_GOLD',
        strokeColor: BUS_STATE_COLORS.SEALED_GOLD,
        labelBadge: 'SEALED PROOF',
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'normal',
        merkleHash: event.merkleHash,
      };
  }
}
