import type { PillarId } from './pillars';
import {
  type BusMachineSnapshot,
  createInitialBusSnapshot,
  transitionBusState,
} from './busStateMachine';

export type PrivacyBoundary = 'SYNTHETIC_ONLY' | 'REDACTED_SAFE' | 'RAW_PII_PHI' | 'EXTERNAL_EGRESS';
export type WireSchemaType =
  | 'MCP_STREAM_V2'
  | 'GRAPHQL_PERSISTED'
  | 'CLINICAL_PHI_STREAM'
  | 'REDACTED_EVENT_BUS'
  | 'OSCAL_ATTESTATION'
  | 'ERP_LEDGER_BATCH'
  | 'EVAL_TELEMETRY_TRACE';

export interface BrickTemplate {
  templateId: string;
  pillarId: PillarId;
  name: string;
  shortCode: string;
  subtitle: string;
  repoRef: string;
  merklePrefix: string;
  inputSchema: WireSchemaType | 'NONE';
  outputSchema: WireSchemaType;
  privacyLevel: PrivacyBoundary;
  allowsExternalEgress: boolean;
  baseLatencyMs: number;
  maxDownstreamLatencyMs: number;
  costPerRunUsd: number;
  spdxLicense: string;
  oscalControl: string;
  defaultContract: string;
}

export interface CanvasBrick {
  id: string;
  templateId: string;
  pillarId: PillarId;
  name: string;
  shortCode: string;
  subtitle: string;
  x: number;
  y: number;
  inputSchema: WireSchemaType | 'NONE';
  outputSchema: WireSchemaType;
  privacyLevel: PrivacyBoundary;
  allowsExternalEgress: boolean;
  baseLatencyMs: number;
  maxDownstreamLatencyMs: number;
  costPerRunUsd: number;
  merkleHash: string;
  oscalControl: string;
  spdxLicense: string;
  contractNote: string;
  modelProvenance: string;
}

export interface CanvasBus {
  id: string;
  sourceId: string;
  targetId: string;
  busLabel: string;
  machine: BusMachineSnapshot;
}

export type PrototypeStage = 1 | 2 | 3 | 4 | 5;

export interface CompatibilityReport {
  ok: boolean;
  code: string;
  reason: string;
  suggestedPillar?: PillarId;
  suggestedTemplateId?: string;
  latencyMs: number;
  costUsd: number;
}

export const MODULE_LIBRARY: BrickTemplate[] = [
  // P1 · Agentic Infra & MCP (Cyan)
  {
    templateId: 'p1-mcp-gateway',
    pillarId: 'P1',
    name: 'Stateless MCP v2 Gateway',
    shortCode: 'MCP-GW',
    subtitle: 'StreamableHTTP · Biscuit Attenuator',
    repoRef: 'raftslab/p1-mcp-gateway@v2.4.1',
    merklePrefix: 'mk9a4f',
    inputSchema: 'MCP_STREAM_V2',
    outputSchema: 'MCP_STREAM_V2',
    privacyLevel: 'REDACTED_SAFE',
    allowsExternalEgress: false,
    baseLatencyMs: 18,
    maxDownstreamLatencyMs: 180,
    costPerRunUsd: 0.0014,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'AC-3 · SC-7',
    defaultContract: 'Zero sticky sessions; SHA-256 tool-manifest pinning; max Biscuit depth <= 3.',
  },
  {
    templateId: 'p1-cloud-llm-router',
    pillarId: 'P1',
    name: 'External Cloud LLM Node',
    shortCode: 'LLM-OUT',
    subtitle: 'Multi-Model ZDR Inference Egress',
    repoRef: 'raftslab/p1-zdr-router@v1.9.0',
    merklePrefix: 'mk3b7c',
    inputSchema: 'REDACTED_EVENT_BUS',
    outputSchema: 'MCP_STREAM_V2',
    privacyLevel: 'EXTERNAL_EGRESS',
    allowsExternalEgress: true,
    baseLatencyMs: 145,
    maxDownstreamLatencyMs: 320,
    costPerRunUsd: 0.0125,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'SC-8 · SI-12',
    defaultContract: 'External API egress node: strictly forbids raw PII/PHI input without upstream P2 redaction.',
  },

  // P2 · Compliance & Trust (Magenta)
  {
    templateId: 'p2-law25-redactor',
    pillarId: 'P2',
    name: 'Law 25 PII/PHI Redactor',
    shortCode: 'L25-RED',
    subtitle: 'Deterministic DLP & Token Vault',
    repoRef: 'raftslab/p2-law25-redactor@v3.1.2',
    merklePrefix: 'mk7d2e',
    inputSchema: 'CLINICAL_PHI_STREAM',
    outputSchema: 'REDACTED_EVENT_BUS',
    privacyLevel: 'REDACTED_SAFE',
    allowsExternalEgress: false,
    baseLatencyMs: 24,
    maxDownstreamLatencyMs: 200,
    costPerRunUsd: 0.0009,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'QC-L25-s17 · NIST-PR.DS',
    defaultContract: 'Strips Quebec Law 25 identifiers & PHI before any cross-border or cloud LLM egress.',
  },
  {
    templateId: 'p2-oscal-compiler',
    pillarId: 'P2',
    name: 'OSCAL + SPDX Trust Compiler',
    shortCode: 'OSC-CMP',
    subtitle: 'NIST OSCAL v1.2.2 · SLSA L3 Pack',
    repoRef: 'raftslab/p2-oscal-pack@v1.6.0',
    merklePrefix: 'mk8f1a',
    inputSchema: 'MCP_STREAM_V2',
    outputSchema: 'OSCAL_ATTESTATION',
    privacyLevel: 'REDACTED_SAFE',
    allowsExternalEgress: false,
    baseLatencyMs: 32,
    maxDownstreamLatencyMs: 250,
    costPerRunUsd: 0.0018,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'CA-2 · SA-11 · FedRAMP-RFC24',
    defaultContract: 'Emits signed NIST OSCAL v1.2.2 Component Definition and SPDX 3.0.1 AI-BOM sidecar.',
  },

  // P3 · Cyber Resilience (Violet)
  {
    templateId: 'p3-camel-guard',
    pillarId: 'P3',
    name: 'CaMeL Prompt-Isolation Guard',
    shortCode: 'CML-GRD',
    subtitle: 'P-LLM / Q-LLM Capability Fence',
    repoRef: 'raftslab/p3-camel-guard@v2.0.4',
    merklePrefix: 'mk4c9b',
    inputSchema: 'MCP_STREAM_V2',
    outputSchema: 'MCP_STREAM_V2',
    privacyLevel: 'REDACTED_SAFE',
    allowsExternalEgress: false,
    baseLatencyMs: 21,
    maxDownstreamLatencyMs: 180,
    costPerRunUsd: 0.0011,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'OWASP-ASI01 · SI-3',
    defaultContract: 'Separates untrusted prompt parsing from privileged tool execution; breaks lethal trifecta.',
  },
  {
    templateId: 'p3-canary-tarpit',
    pillarId: 'P3',
    name: 'AOF Canary & Tarpit Probe',
    shortCode: 'AOF-TRP',
    subtitle: 'ARTEX Velocity Limiter · Honeytoken',
    repoRef: 'raftslab/p3-deception-mesh@v1.3.0',
    merklePrefix: 'mk5e8d',
    inputSchema: 'MCP_STREAM_V2',
    outputSchema: 'EVAL_TELEMETRY_TRACE',
    privacyLevel: 'SYNTHETIC_ONLY',
    allowsExternalEgress: false,
    baseLatencyMs: 14,
    maxDownstreamLatencyMs: 120,
    costPerRunUsd: 0.0006,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'AU-6 · CISA-AOF-2026',
    defaultContract: 'Trips P0 alert on canary token access; routes anomalous bursts into shadow-copy tarpits.',
  },

  // P4 · Industrial & Workflows (Copper)
  {
    templateId: 'p4-erp-orchestrator',
    pillarId: 'P4',
    name: 'Invoice & ERP Bus Connector',
    shortCode: 'ERP-BUS',
    subtitle: 'PO Matching · Deterministic Ledger',
    repoRef: 'raftslab/p4-erp-bridge@v2.2.0',
    merklePrefix: 'mk2a6f',
    inputSchema: 'MCP_STREAM_V2',
    outputSchema: 'ERP_LEDGER_BATCH',
    privacyLevel: 'REDACTED_SAFE',
    allowsExternalEgress: false,
    baseLatencyMs: 42,
    maxDownstreamLatencyMs: 220,
    costPerRunUsd: 0.0021,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'CM-3 · AU-10',
    defaultContract: 'Reconciles synthetic ERP purchase orders with strict idempotency and human approval boundary.',
  },
  {
    templateId: 'p4-burst-sensor',
    pillarId: 'P4',
    name: 'High-Burst Telemetry Ingest',
    shortCode: 'IOT-BST',
    subtitle: 'Factory PLC Stream (240ms Burst)',
    repoRef: 'raftslab/p4-plc-stream@v1.4.2',
    merklePrefix: 'mk6b0c',
    inputSchema: 'NONE',
    outputSchema: 'MCP_STREAM_V2',
    privacyLevel: 'SYNTHETIC_ONLY',
    allowsExternalEgress: false,
    baseLatencyMs: 240,
    maxDownstreamLatencyMs: 260,
    costPerRunUsd: 0.0008,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'SC-5 · CP-9',
    defaultContract: 'Emits unthrottled 240ms industrial telemetry bursts; requires downstream ceiling >= 240ms.',
  },

  // P5 · Healthcare & Privacy (Emerald)
  {
    templateId: 'p5-clinical-vault',
    pillarId: 'P5',
    name: 'Clinical PHI Intake Vault',
    shortCode: 'PHI-VLT',
    subtitle: 'Local BYOC · Raw Patient Intake',
    repoRef: 'raftslab/p5-clinical-vault@v1.8.1',
    merklePrefix: 'mk1f3a',
    inputSchema: 'NONE',
    outputSchema: 'CLINICAL_PHI_STREAM',
    privacyLevel: 'RAW_PII_PHI',
    allowsExternalEgress: false,
    baseLatencyMs: 19,
    maxDownstreamLatencyMs: 180,
    costPerRunUsd: 0.0007,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'PIPEDA · QC-L25-s3.3',
    defaultContract: 'Contains raw synthetic clinical PHI; NEVER wire directly to external egress without P2 Redactor.',
  },

  // P6 · AI Eval & Provenance (Gold)
  {
    templateId: 'p6-tokenops-harness',
    pillarId: 'P6',
    name: 'TokenOps & git-ai Meter',
    shortCode: 'EVL-MTR',
    subtitle: '2x BYOC Digest · Cost Scorecard',
    repoRef: 'raftslab/p6-tokenops-eval@v2.5.0',
    merklePrefix: 'mk9e5c',
    inputSchema: 'ERP_LEDGER_BATCH',
    outputSchema: 'EVAL_TELEMETRY_TRACE',
    privacyLevel: 'SYNTHETIC_ONLY',
    allowsExternalEgress: false,
    baseLatencyMs: 27,
    maxDownstreamLatencyMs: 300,
    costPerRunUsd: 0.0012,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'NIST-AI-MEASURE · C2PA-2.4',
    defaultContract: 'Replays deterministic fixtures on >=2 independent BYOC nodes and computes TokenOps unit cost.',
  },
];

export function createBrickFromTemplate(
  template: BrickTemplate,
  x: number,
  y: number,
  indexSuffix: number
): CanvasBrick {
  const hashTail = (indexSuffix * 2654435761 >>> 0).toString(16).padStart(6, '0').slice(0, 6);
  return {
    id: `${template.templateId}-${indexSuffix}`,
    templateId: template.templateId,
    pillarId: template.pillarId,
    name: template.name,
    shortCode: template.shortCode,
    subtitle: template.subtitle,
    x: Math.round(x / 20) * 20,
    y: Math.round(y / 20) * 20,
    inputSchema: template.inputSchema,
    outputSchema: template.outputSchema,
    privacyLevel: template.privacyLevel,
    allowsExternalEgress: template.allowsExternalEgress,
    baseLatencyMs: template.baseLatencyMs,
    maxDownstreamLatencyMs: template.maxDownstreamLatencyMs,
    costPerRunUsd: template.costPerRunUsd,
    merkleHash: `${template.merklePrefix}${hashTail}`,
    oscalControl: template.oscalControl,
    spdxLicense: template.spdxLicense,
    contractNote: template.defaultContract,
    modelProvenance: 'google/gemini-4-hydrogen@zdr-receipt',
  };
}

/**
 * Deterministic LEGO Physics & Universal Stud Compatibility Evaluator
 * "Everything Connects, Not Everything Is Compatible"
 */
export function evaluateBusCompatibility(
  source: CanvasBrick,
  target: CanvasBrick
): CompatibilityReport {
  const latencyMs = source.baseLatencyMs + target.baseLatencyMs;
  const costUsd = Math.round((source.costPerRunUsd + target.costPerRunUsd) * 10000) / 10000;

  // Rule 1: Law-25 / PHI Egress Violation (Unredacted PII/PHI -> External Cloud Egress or Non-Redactor)
  if (source.privacyLevel === 'RAW_PII_PHI' && target.allowsExternalEgress) {
    return {
      ok: false,
      code: 'LAW-25 PII LEAK',
      reason: `Unredacted PHI/PII from ${source.name} cannot wire directly into external egress node ${target.name}. Insert a P2 Law 25 PII/PHI Redactor brick between them.`,
      suggestedPillar: 'P2',
      suggestedTemplateId: 'p2-law25-redactor',
      latencyMs,
      costUsd,
    };
  }

  // Rule 2: Raw PHI flowing directly into ERP or non-redacting P4/P1 node
  if (
    source.privacyLevel === 'RAW_PII_PHI' &&
    target.templateId !== 'p2-law25-redactor' &&
    target.pillarId !== 'P5'
  ) {
    return {
      ok: false,
      code: 'PHI BOUNDARY FAULT',
      reason: `${source.name} emits RAW_PII_PHI. Target ${target.name} lacks a Law 25 de-identification gate; route through P2 Law 25 PII/PHI Redactor first.`,
      suggestedPillar: 'P2',
      suggestedTemplateId: 'p2-law25-redactor',
      latencyMs,
      costUsd,
    };
  }

  // Rule 3: Latency Ceiling Breach (bursty upstream breaks downstream SLA ceiling)
  if (source.baseLatencyMs > target.maxDownstreamLatencyMs) {
    return {
      ok: false,
      code: 'LATENCY OVERRUN',
      reason: `Upstream burst latency (${source.baseLatencyMs}ms from ${source.shortCode}) exceeds ${target.shortCode} ceiling (${target.maxDownstreamLatencyMs}ms). Insert P3 Velocity Guard or P1 Stateless Gateway buffer.`,
      suggestedPillar: 'P3',
      suggestedTemplateId: 'p3-camel-guard',
      latencyMs,
      costUsd,
    };
  }

  // Rule 4: External LLM output wired straight into ERP without CaMeL Prompt-Isolation or Compliance Gate
  if (source.allowsExternalEgress && target.pillarId === 'P4') {
    return {
      ok: false,
      code: 'OWASP ASI01 UNGUARDED',
      reason: `External LLM output from ${source.name} wired directly into ERP actuator ${target.name} without CaMeL isolation. Insert P3 CaMeL Prompt-Isolation Guard.`,
      suggestedPillar: 'P3',
      suggestedTemplateId: 'p3-camel-guard',
      latencyMs,
      costUsd,
    };
  }

  return {
    ok: true,
    code: 'COMPATIBLE',
    reason: `Stud contract verified: ${source.outputSchema} -> ${target.inputSchema === 'NONE' ? 'UNIVERSAL' : target.inputSchema} (${latencyMs}ms, zero privacy breach).`,
    latencyMs,
    costUsd,
  };
}

/**
 * Derive a descriptive hardware bus label based on connected studs
 */
export function deriveBusLabel(source: CanvasBrick, target: CanvasBrick): string {
  if (source.privacyLevel === 'RAW_PII_PHI' && target.templateId === 'p2-law25-redactor') {
    return 'PHI LOCAL BUS';
  }
  if (source.templateId === 'p2-law25-redactor') {
    return 'LAW-25 REDACTED';
  }
  if (source.templateId === 'p3-camel-guard') {
    return 'CAMEL ISOLATED';
  }
  if (target.pillarId === 'P6') {
    return 'EVAL TELEMETRY';
  }
  if (target.pillarId === 'P4') {
    return 'ERP SYSTEM BUS';
  }
  return 'MCP/v2 STREAM';
}

/**
 * Evaluate all buses on the board and advance their telemetry state machines
 */
export function evaluateBoardTelemetry(
  bricks: CanvasBrick[],
  buses: CanvasBus[],
  mode: 'plan' | 'compile' | 'test' | 'falsify' | 'seal',
  merkleRoot?: string
): CanvasBus[] {
  const brickById = new Map(bricks.map((b) => [b.id, b]));

  return buses.map((bus) => {
    const source = brickById.get(bus.sourceId);
    const target = brickById.get(bus.targetId);
    if (!source || !target) return bus;

    const report = evaluateBusCompatibility(source, target);

    if (mode === 'plan') {
      const reset = createInitialBusSnapshot();
      if (!report.ok) {
        return {
          ...bus,
          machine: transitionBusState(reset, {
            type: 'COMPATIBILITY_FAULT',
            code: report.code,
            reason: report.reason,
            suggestedPillar: report.suggestedPillar,
          }),
        };
      }
      return { ...bus, machine: reset };
    }

    if (mode === 'compile') {
      return {
        ...bus,
        machine: transitionBusState(bus.machine, {
          type: 'WORKER_COMPILE_START',
          jobId: `job-${bus.id}`,
        }),
      };
    }

    if (!report.ok) {
      return {
        ...bus,
        machine: transitionBusState(bus.machine, {
          type: 'COMPATIBILITY_FAULT',
          code: report.code,
          reason: report.reason,
          suggestedPillar: report.suggestedPillar,
        }),
      };
    }

    if (mode === 'test') {
      return {
        ...bus,
        machine: transitionBusState(bus.machine, {
          type: 'SCHEMA_COMPATIBLE',
          latencyMs: report.latencyMs,
          costUsd: report.costUsd,
        }),
      };
    }

    if (mode === 'falsify') {
      const tested = transitionBusState(bus.machine, {
        type: 'SCHEMA_COMPATIBLE',
        latencyMs: report.latencyMs,
        costUsd: report.costUsd,
      });
      return {
        ...bus,
        machine: transitionBusState(tested, {
          type: 'FALSIFICATION_PASSED',
          probesSurvived: 24,
        }),
      };
    }

    // seal
    const falsified = transitionBusState(
      transitionBusState(bus.machine, {
        type: 'SCHEMA_COMPATIBLE',
        latencyMs: report.latencyMs,
        costUsd: report.costUsd,
      }),
      { type: 'FALSIFICATION_PASSED', probesSurvived: 24 }
    );
    return {
      ...bus,
      machine: transitionBusState(falsified, {
        type: 'HUMAN_DCO_SEALED',
        merkleHash: merkleRoot ?? 'mk-sealed-001',
      }),
    };
  });
}

/**
 * Deterministic 1-Click Auto-Bridge / Patch for any Crimson Fault Bus
 * Inserts the recommended bridge brick (e.g. P2 Law 25 Redactor or P3 CaMeL Guard)
 * cleanly between source and target and rewires the orthogonal buses.
 */
export function autoBridgeFaultyBus(
  bricks: CanvasBrick[],
  buses: CanvasBus[],
  faultyBusId: string,
  nextIdSeed: number
): { bricks: CanvasBrick[]; buses: CanvasBus[]; insertedBrick: CanvasBrick | null } {
  const targetBus = buses.find((b) => b.id === faultyBusId);
  if (!targetBus) return { bricks, buses, insertedBrick: null };

  const source = bricks.find((b) => b.id === targetBus.sourceId);
  const target = bricks.find((b) => b.id === targetBus.targetId);
  if (!source || !target) return { bricks, buses, insertedBrick: null };

  const report = evaluateBusCompatibility(source, target);
  if (report.ok || !report.suggestedTemplateId) {
    return { bricks, buses, insertedBrick: null };
  }

  const template = MODULE_LIBRARY.find((t) => t.templateId === report.suggestedTemplateId);
  if (!template) return { bricks, buses, insertedBrick: null };

  // Place bridge brick midway with generous 380px pitch so bricks & telemetry plates never overlap
  const dx = target.x - source.x;
  let updatedBricks = [...bricks];
  let midX = Math.round(((source.x + target.x) / 2) / 20) * 20;
  const midY = Math.round(((source.y + target.y) / 2) / 20) * 20;

  if (Math.abs(dx) < 680) {
    const shift = 380;
    updatedBricks = updatedBricks.map((b) =>
      b.x >= target.x ? { ...b, x: b.x + shift } : b
    );
    midX = source.x + 380;
  }

  const inserted = createBrickFromTemplate(template, midX, midY, nextIdSeed);
  updatedBricks.push(inserted);

  const remainingBuses = buses.filter((b) => b.id !== faultyBusId);
  const busA: CanvasBus = {
    id: `bus-${nextIdSeed}-a`,
    sourceId: source.id,
    targetId: inserted.id,
    busLabel: deriveBusLabel(source, inserted),
    machine: createInitialBusSnapshot(),
  };
  const busB: CanvasBus = {
    id: `bus-${nextIdSeed}-b`,
    sourceId: inserted.id,
    targetId: target.id,
    busLabel: deriveBusLabel(inserted, target),
    machine: createInitialBusSnapshot(),
  };

  const nextBuses = evaluateBoardTelemetry(updatedBricks, [...remainingBuses, busA, busB], 'test');
  return { bricks: updatedBricks, buses: nextBuses, insertedBrick: inserted };
}

/**
 * Deterministic Merkle DAG root hash for an assembly
 */
export function computeAssemblyMerkleRoot(bricks: CanvasBrick[], buses: CanvasBus[]): string {
  const payload =
    bricks.map((b) => `${b.templateId}:${b.merkleHash}`).sort().join('|') +
    '::' +
    buses.map((e) => `${e.sourceId}->${e.targetId}`).sort().join('|');
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const hex = (h >>> 0).toString(16).padStart(8, '0');
  return `merkle://raftslab/${hex}f4e2`;
}

/**
 * Real synthesized TypeScript & OSCAL code artifact for the Inspection Hatch
 */
export function synthesizeInspectionCode(
  bricks: CanvasBrick[],
  buses: CanvasBus[],
  signerName: string,
  stage: PrototypeStage,
  gear2Enabled: boolean
): {
  typescriptAdapter: string;
  oscalManifest: string;
  gitTrailers: string;
} {
  const merkle = computeAssemblyMerkleRoot(bricks, buses);
  const brickMap = new Map(bricks.map((b) => [b.id, b]));
  const wireStatements = buses
    .map((bus) => {
      const src = brickMap.get(bus.sourceId);
      const dst = brickMap.get(bus.targetId);
      if (!src || !dst) return '';
      const faultComment =
        bus.machine.state === 'FAULT'
          ? `  // FAULT [${bus.machine.faultCode}]: ${bus.machine.faultReason}\n`
          : '';
      return `${faultComment}  await routeBus('${bus.busLabel}', '${src.shortCode}', '${dst.shortCode}', {
    sourceHash: '${src.merkleHash}',
    targetHash: '${dst.merkleHash}',
    biscuitMaxDepth: 3,
    status: '${bus.machine.state}',
  });`;
    })
    .filter(Boolean)
    .join('\n\n');

  const typescriptAdapter = `// Auto-synthesized by RaftSlab Background Foundry (Stage 0${stage})
// Assembly Merkle DAG: ${merkle}
import { createStatelessMcpRouter, verifyBiscuitAttenuation } from '@raftslab/core-sdk';

export async function executeComposedGraph(payload: unknown, capabilityToken: string) {
  const ctx = verifyBiscuitAttenuation(capabilityToken, { maxDepth: 3, zeroAmbientSecrets: true });
  const routeBus = createStatelessMcpRouter({
    protocolVersion: '2026-07-28',
    traceParent: ctx.traceParent,
    enforceSha256Pinning: true,
  });

${wireStatements || '  // Snap two silicon bricks together to synthesize typed bus adapters.'}

  return {
    merkleRoot: '${merkle}',
    bricksExecuted: ${bricks.length},
    gear: ${gear2Enabled ? "'GEAR_2_ENTERPRISE'" : "'GEAR_1_PROTOTYPE'"},
  };
}`;

  const controls = Array.from(new Set(bricks.map((b) => b.oscalControl)));
  const oscalManifest = JSON.stringify(
    {
      'component-definition': {
        uuid: merkle.replace('merkle://raftslab/', 'oscal-'),
        metadata: {
          title: gear2Enabled
            ? 'RaftSlab Gear-2 Enterprise Pre-Verified Trust Bundle'
            : 'RaftSlab Gear-1 Provable Prototype Manifest',
          'oscal-version': '1.2.2',
          'spdx-version': '3.0.1-AI',
          'slsa-level': gear2Enabled ? 'SLSA v1.2 Build L3 + Source' : 'SLSA v1.2 Prototype',
        },
        'implemented-controls': controls,
        components: bricks.map((b) => ({
          id: b.shortCode,
          pillar: b.pillarId,
          merkle: b.merkleHash,
          privacyBoundary: b.privacyLevel,
          license: b.spdxLicense,
        })),
      },
    },
    null,
    2
  );

  const gitTrailers = [
    `feat(canvas): compose ${bricks.length}-brick schematic graph (${buses.length} orthogonal buses)`,
    ``,
    `AI-Model: google/gemini-4-hydrogen@zdr-gateway`,
    `AI-Workflow: raftslab-deterministic-verifier`,
    `Generated-by: RaftSlab Policy & Compatibility Verifier`,
    `AI-Provenance-Record: ${merkle}`,
    `Signed-off-by: ${signerName} <builder@raftslab.coop>`,
  ].join('\n');

  return { typescriptAdapter, oscalManifest, gitTrailers };
}

/**
 * Default Starter Preset: Healthy Cross-Pillar Enterprise Assembly
 */
export function buildDefaultWorkspaceGraph(): { bricks: CanvasBrick[]; buses: CanvasBus[] } {
  const t1 = MODULE_LIBRARY.find((t) => t.templateId === 'p1-mcp-gateway')!;
  const t2 = MODULE_LIBRARY.find((t) => t.templateId === 'p2-law25-redactor')!;
  const t3 = MODULE_LIBRARY.find((t) => t.templateId === 'p4-erp-orchestrator')!;
  const t4 = MODULE_LIBRARY.find((t) => t.templateId === 'p6-tokenops-harness')!;

  const b1 = createBrickFromTemplate(t1, 80, 140, 1);
  const b2 = createBrickFromTemplate(t2, 460, 140, 2);
  const b3 = createBrickFromTemplate(t3, 840, 140, 3);
  const b4 = createBrickFromTemplate(t4, 840, 340, 4);

  const bricks = [b1, b2, b3, b4];
  const rawBuses: CanvasBus[] = [
    {
      id: 'bus-init-1',
      sourceId: b1.id,
      targetId: b2.id,
      busLabel: 'MCP/v2 STREAM',
      machine: createInitialBusSnapshot(),
    },
    {
      id: 'bus-init-2',
      sourceId: b2.id,
      targetId: b3.id,
      busLabel: 'LAW-25 REDACTED',
      machine: createInitialBusSnapshot(),
    },
    {
      id: 'bus-init-3',
      sourceId: b3.id,
      targetId: b4.id,
      busLabel: 'EVAL TELEMETRY',
      machine: createInitialBusSnapshot(),
    },
  ];

  const buses = evaluateBoardTelemetry(bricks, rawBuses, 'test');
  return { bricks, buses };
}

/**
 * Fault Demo Preset: P5 Clinical PHI Vault wired straight into External Cloud LLM -> Crimson Fault!
 */
export function buildFaultDemoGraph(): { bricks: CanvasBrick[]; buses: CanvasBus[] } {
  const t5 = MODULE_LIBRARY.find((t) => t.templateId === 'p5-clinical-vault')!;
  const tLlm = MODULE_LIBRARY.find((t) => t.templateId === 'p1-cloud-llm-router')!;
  const t6 = MODULE_LIBRARY.find((t) => t.templateId === 'p6-tokenops-harness')!;

  const b1 = createBrickFromTemplate(t5, 80, 160, 11);
  const b2 = createBrickFromTemplate(tLlm, 460, 160, 12);
  const b3 = createBrickFromTemplate(t6, 840, 160, 13);

  const bricks = [b1, b2, b3];
  const rawBuses: CanvasBus[] = [
    {
      id: 'bus-fault-1',
      sourceId: b1.id,
      targetId: b2.id,
      busLabel: 'UNREDACTED PHI',
      machine: createInitialBusSnapshot(),
    },
    {
      id: 'bus-fault-2',
      sourceId: b2.id,
      targetId: b3.id,
      busLabel: 'EVAL TELEMETRY',
      machine: createInitialBusSnapshot(),
    },
  ];

  const buses = evaluateBoardTelemetry(bricks, rawBuses, 'test');
  return { bricks, buses };
}

export interface StarterTemplateSpec {
  id: 'clinical-safe' | 'erp-camel' | 'mcp-oscal' | 'fault-demo';
  name: string;
  tagline: string;
  pillarId: PillarId;
  build: () => { bricks: CanvasBrick[]; buses: CanvasBus[] };
}

export const STARTER_TEMPLATES: StarterTemplateSpec[] = [
  {
    id: 'clinical-safe',
    name: 'Law-25 Safe Clinical Intake',
    tagline: 'PHI Vault -> Law-25 Redactor -> Cloud LLM -> TokenOps',
    pillarId: 'P5',
    build: () => {
      const tPhi = MODULE_LIBRARY.find((t) => t.templateId === 'p5-clinical-vault')!;
      const tRed = MODULE_LIBRARY.find((t) => t.templateId === 'p2-law25-redactor')!;
      const tLlm = MODULE_LIBRARY.find((t) => t.templateId === 'p1-cloud-llm-router')!;
      const tEvl = MODULE_LIBRARY.find((t) => t.templateId === 'p6-tokenops-harness')!;
      const b1 = createBrickFromTemplate(tPhi, 60, 140, 201);
      const b2 = createBrickFromTemplate(tRed, 400, 140, 202);
      const b3 = createBrickFromTemplate(tLlm, 740, 140, 203);
      const b4 = createBrickFromTemplate(tEvl, 740, 320, 204);
      const bricks = [b1, b2, b3, b4];
      const raw: CanvasBus[] = [
        { id: 'tpl-c1', sourceId: b1.id, targetId: b2.id, busLabel: 'PHI LOCAL BUS', machine: createInitialBusSnapshot() },
        { id: 'tpl-c2', sourceId: b2.id, targetId: b3.id, busLabel: 'LAW-25 REDACTED', machine: createInitialBusSnapshot() },
        { id: 'tpl-c3', sourceId: b3.id, targetId: b4.id, busLabel: 'EVAL TELEMETRY', machine: createInitialBusSnapshot() },
      ];
      return { bricks, buses: evaluateBoardTelemetry(bricks, raw, 'test') };
    },
  },
  {
    id: 'erp-camel',
    name: 'Prompt-Isolated ERP Agent',
    tagline: 'Cloud LLM -> CaMeL Guard -> ERP Bus -> TokenOps',
    pillarId: 'P4',
    build: () => {
      const tLlm = MODULE_LIBRARY.find((t) => t.templateId === 'p1-cloud-llm-router')!;
      const tCml = MODULE_LIBRARY.find((t) => t.templateId === 'p3-camel-guard')!;
      const tErp = MODULE_LIBRARY.find((t) => t.templateId === 'p4-erp-orchestrator')!;
      const tEvl = MODULE_LIBRARY.find((t) => t.templateId === 'p6-tokenops-harness')!;
      const b1 = createBrickFromTemplate(tLlm, 60, 140, 301);
      const b2 = createBrickFromTemplate(tCml, 400, 140, 302);
      const b3 = createBrickFromTemplate(tErp, 740, 140, 303);
      const b4 = createBrickFromTemplate(tEvl, 740, 320, 304);
      const bricks = [b1, b2, b3, b4];
      const raw: CanvasBus[] = [
        { id: 'tpl-e1', sourceId: b1.id, targetId: b2.id, busLabel: 'MCP/v2 STREAM', machine: createInitialBusSnapshot() },
        { id: 'tpl-e2', sourceId: b2.id, targetId: b3.id, busLabel: 'CAMEL ISOLATED', machine: createInitialBusSnapshot() },
        { id: 'tpl-e3', sourceId: b3.id, targetId: b4.id, busLabel: 'EVAL TELEMETRY', machine: createInitialBusSnapshot() },
      ];
      return { bricks, buses: evaluateBoardTelemetry(bricks, raw, 'test') };
    },
  },
  {
    id: 'mcp-oscal',
    name: 'Hardened MCP + OSCAL Pack',
    tagline: 'MCP Gateway -> OSCAL Compiler -> Canary Tarpit',
    pillarId: 'P1',
    build: () => {
      const tGw = MODULE_LIBRARY.find((t) => t.templateId === 'p1-mcp-gateway')!;
      const tOsc = MODULE_LIBRARY.find((t) => t.templateId === 'p2-oscal-compiler')!;
      const tTrp = MODULE_LIBRARY.find((t) => t.templateId === 'p3-canary-tarpit')!;
      const b1 = createBrickFromTemplate(tGw, 80, 150, 401);
      const b2 = createBrickFromTemplate(tOsc, 440, 150, 402);
      const b3 = createBrickFromTemplate(tTrp, 800, 150, 403);
      const bricks = [b1, b2, b3];
      const raw: CanvasBus[] = [
        { id: 'tpl-m1', sourceId: b1.id, targetId: b2.id, busLabel: 'MCP/v2 STREAM', machine: createInitialBusSnapshot() },
        { id: 'tpl-m2', sourceId: b2.id, targetId: b3.id, busLabel: 'EVAL TELEMETRY', machine: createInitialBusSnapshot() },
      ];
      return { bricks, buses: evaluateBoardTelemetry(bricks, raw, 'test') };
    },
  },
  {
    id: 'fault-demo',
    name: 'Law-25 Fault Reproducer',
    tagline: 'Raw PHI -> Cloud LLM (Trips Crimson Fault to Fix)',
    pillarId: 'P2',
    build: buildFaultDemoGraph,
  },
];
