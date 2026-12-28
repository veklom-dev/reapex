import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultWorkspaceGraph,
  buildFaultDemoGraph,
  autoBridgeFaultyBus,
  evaluateBoardTelemetry,
  computeAssemblyMerkleRoot,
  synthesizeInspectionCode,
} from './compatibility';
import {
  createInitialBusSnapshot,
  transitionBusState,
} from './busStateMachine';

test('bus telemetry state machine transitions BLUEPRINT -> PENDING -> VERIFIED -> FALSIFIED_SAFE -> SEALED_GOLD', () => {
  let snap = createInitialBusSnapshot();
  assert.equal(snap.state, 'BLUEPRINT');

  snap = transitionBusState(snap, { type: 'WORKER_COMPILE_START', jobId: 'j1' });
  assert.equal(snap.state, 'PENDING');
  assert.equal(snap.strokeColor, '#F59E0B');

  snap = transitionBusState(snap, { type: 'SCHEMA_COMPATIBLE', latencyMs: 42, costUsd: 0.002 });
  assert.equal(snap.state, 'VERIFIED');
  assert.equal(snap.strokeColor, '#00D8F0');

  snap = transitionBusState(snap, { type: 'FALSIFICATION_PASSED', probesSurvived: 24 });
  assert.equal(snap.state, 'FALSIFIED_SAFE');
  assert.equal(snap.strokeColor, '#34C759');

  snap = transitionBusState(snap, { type: 'HUMAN_DCO_SEALED', merkleHash: 'merkle://test' });
  assert.equal(snap.state, 'SEALED_GOLD');
  assert.equal(snap.strokeColor, '#E6D35C');
});

test('default cross-pillar graph compiles cleanly with zero faults', () => {
  const { bricks, buses } = buildDefaultWorkspaceGraph();
  assert.equal(bricks.length, 4);
  assert.equal(buses.length, 3);
  for (const bus of buses) {
    assert.equal(bus.machine.state, 'VERIFIED');
  }
});

test('P5 Clinical PHI wired directly to External Cloud LLM flags Crimson Law-25 fault and 1-click Auto-Bridge fixes it', () => {
  const { bricks, buses } = buildFaultDemoGraph();
  const faultBus = buses.find((b) => b.machine.state === 'FAULT');
  assert.ok(faultBus, 'Expected a crimson Law-25 fault bus');
  assert.equal(faultBus.machine.faultCode, 'LAW-25 PII LEAK');
  assert.equal(faultBus.machine.suggestedFixPillar, 'P2');

  const bridged = autoBridgeFaultyBus(bricks, buses, faultBus.id, 99);
  assert.ok(bridged.insertedBrick, 'Expected P2 Law 25 Redactor to be inserted');
  assert.equal(bridged.insertedBrick.templateId, 'p2-law25-redactor');

  // Every bus should now be VERIFIED (zero faults)
  const remainingFaults = bridged.buses.filter((b) => b.machine.state === 'FAULT');
  assert.equal(remainingFaults.length, 0);

  // Sealing produces deterministic Merkle root and valid code hatch output
  const root = computeAssemblyMerkleRoot(bridged.bricks, bridged.buses);
  const sealed = evaluateBoardTelemetry(bridged.bricks, bridged.buses, 'seal', root);
  assert.ok(sealed.every((b) => b.machine.state === 'SEALED_GOLD'));

  const code = synthesizeInspectionCode(bridged.bricks, sealed, 'Maya Chen', 5, true);
  assert.ok(code.gitTrailers.includes('Signed-off-by: Maya Chen'));
  assert.ok(code.oscalManifest.includes('1.2.2'));
});
