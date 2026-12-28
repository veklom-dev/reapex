import test from "node:test";
import assert from "node:assert/strict";
import {
  canonicalizeRfc8785,
  compileDualPlanePackage,
  sha256Hex,
  verifyBlueprintDualPlaneSync,
} from "./dualPlaneCompiler";
import { runDeterministicAudit } from "./judgeEngine";
import { SAMPLE_BLUEPRINTS } from "./sampleBlueprints";

test("RFC-8785 JCS sorts nested keys deterministically and SHA-256 matches known test vector", () => {
  const a = canonicalizeRfc8785({ z: 1, a: { d: true, b: [2, 1], c: undefined } });
  const b = canonicalizeRfc8785({ a: { b: [2, 1], d: true }, z: 1 });
  assert.equal(a, '{"a":{"b":[2,1],"d":true},"z":1}');
  assert.equal(a, b);
  // FIPS 180-4 SHA-256("abc")
  assert.equal(
    sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
  );
});

test("compileDualPlanePackage produces synced Human + Agent planes with identical RFC-8785 digest", () => {
  const gold = SAMPLE_BLUEPRINTS[0];
  const report = runDeterministicAudit(
    {
      projectName: gold.projectName,
      sourceApp: gold.sourceApp,
      targetStack: gold.targetStack,
      artifactStage: gold.artifactStage,
      blueprintVersion: gold.blueprintVersion,
      blueprintContent: gold.content,
      auditMode: "deterministic-static",
    },
    "TEST-DP-01"
  );

  const pkg = compileDualPlanePackage(report);
  assert.equal(pkg.syncReport.synced, true);
  assert.equal(pkg.syncReport.fail_closed_gate, "PASS");
  assert.equal(pkg.syncReport.mismatches.length, 0);
  assert.equal(pkg.agentManifest.rfc8785_digest, pkg.canonicalIr.rfc8785_digest);
  assert.equal(pkg.agentManifest.execution_gate, "READY_FOR_AGENT");
  assert.ok(pkg.humanMarkdown.includes(pkg.canonicalIr.rfc8785_digest));
  assert.ok(pkg.verifierScript.includes(pkg.canonicalIr.rfc8785_digest));
  assert.ok(pkg.syncReport.checked_rule_ids >= 7);
  assert.ok(pkg.syncReport.checked_task_ids >= 4);
  assert.equal(pkg.syncReport.checked_falsifier_ids, 3);
});

test("verifyBlueprintDualPlaneSync fails closed (HALT_DRIFT_DETECTED) on tampered digest, dropped invariant, or cyclic DAG", () => {
  const gold = SAMPLE_BLUEPRINTS[0];
  const report = runDeterministicAudit(
    {
      projectName: gold.projectName,
      sourceApp: gold.sourceApp,
      targetStack: gold.targetStack,
      artifactStage: gold.artifactStage,
      blueprintVersion: gold.blueprintVersion,
      blueprintContent: gold.content,
      auditMode: "deterministic-static",
    },
    "TEST-DP-DRIFT"
  );

  const pkg = compileDualPlanePackage(report);

  // 1. Tamper 1 character in Human Plane digest
  const tamperedHuman = pkg.humanMarkdown.replace(
    pkg.canonicalIr.rfc8785_digest,
    "sha256:" + "0".repeat(64)
  );
  const drift1 = verifyBlueprintDualPlaneSync({
    canonicalIr: pkg.canonicalIr,
    humanMarkdown: tamperedHuman,
    agentManifest: pkg.agentManifest,
  });
  assert.equal(drift1.synced, false);
  assert.equal(drift1.fail_closed_gate, "HALT_DRIFT_DETECTED");
  assert.ok(drift1.mismatches.some((m) => m.includes("digest drift")));

  // 2. Drop an invariant from Agent Plane
  const droppedAgent = {
    ...pkg.agentManifest,
    invariants: pkg.agentManifest.invariants.slice(1),
  };
  const drift2 = verifyBlueprintDualPlaneSync({
    canonicalIr: pkg.canonicalIr,
    humanMarkdown: pkg.humanMarkdown,
    agentManifest: droppedAgent,
  });
  assert.equal(drift2.synced, false);
  assert.equal(drift2.fail_closed_gate, "HALT_DRIFT_DETECTED");
  assert.ok(drift2.mismatches.some((m) => m.includes("Invariant rule_id drift")));

  // 3. Inject a dependency cycle in Task DAG
  const cyclicTasks = pkg.agentManifest.task_dag.map((t, idx) =>
    idx === 0 ? { ...t, depends_on: [pkg.agentManifest.task_dag[1].task_id] } : t
  );
  const drift3 = verifyBlueprintDualPlaneSync({
    canonicalIr: pkg.canonicalIr,
    humanMarkdown: pkg.humanMarkdown,
    agentManifest: { ...pkg.agentManifest, task_dag: cyclicTasks },
  });
  assert.equal(drift3.synced, false);
  assert.equal(drift3.fail_closed_gate, "HALT_DRIFT_DETECTED");
  assert.ok(drift3.mismatches.some((m) => m.includes("dependency cycle")));
});
