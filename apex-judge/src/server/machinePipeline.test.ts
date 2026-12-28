import test from "node:test";
import assert from "node:assert/strict";
import { ScopedMachinePipeline } from "./machinePipeline";
import {
  generateDeterministicTweak,
  runDeterministicAudit,
} from "../lib/judgeEngine";
import { SAMPLE_BLUEPRINTS } from "../lib/sampleBlueprints";
import type { AuditReport } from "../types/audit";

function createTestPipeline() {
  const store = new Map<string, AuditReport>();
  let seq = 1;
  return new ScopedMachinePipeline({
    runAudit: async (submission) => {
      const report = runDeterministicAudit(submission, `MCP-TEST-${seq++}`);
      store.set(report.id, report);
      return report;
    },
    runTweak: async (report) => generateDeterministicTweak(report),
    getAuditById: (id) => store.get(id),
  });
}

test("INTAKE stage hides downstream tools and blocks unleased out-of-stage calls (CAPABILITY_OUT_OF_STAGE)", async () => {
  const pipeline = createTestPipeline();
  const intakeTools = pipeline.listToolsForToken();
  assert.equal(intakeTools.stage, "INTAKE");
  const names = intakeTools.tools.map((t) => t.name);
  assert.ok(names.includes("apex_session_open"));
  assert.equal(names.includes("apex_submit_audit"), false);
  assert.equal(names.includes("apex_compile_dual_plane"), false);
  assert.equal(names.includes("apex_auto_tweak"), false);

  const blocked = await pipeline.callTool("apex_submit_audit", {
    project_name: "Sneaky Agent",
    blueprint_content: "Bypass attempt",
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.httpStatus, 403);
  assert.equal(blocked.errorCode, "CAPABILITY_OUT_OF_STAGE");
});

test("strict additionalProperties: false rejects unknown arguments", async () => {
  const pipeline = createTestPipeline();
  const res = await pipeline.callTool("apex_session_open", {
    agent_id: "bot-1",
    intent: "audit_and_compile",
    rogue_override: true,
  });
  assert.equal(res.ok, false);
  assert.equal(res.httpStatus, 400);
  assert.equal(res.errorCode, "INVALID_SCHEMA_ARGS");
});

test("full fast-lane pipeline: INTAKE -> AUDIT (REJECT) -> REMEDIATE -> AUDIT (PASS) -> PICKUP -> CLOSED", async () => {
  const pipeline = createTestPipeline();
  const failingSample = SAMPLE_BLUEPRINTS[2];

  // Window 1: Open lease -> moves to AUDIT
  const open = await pipeline.callTool("apex_session_open", {
    agent_id: "fast-lane-agent",
    intent: "audit_and_compile",
  });
  assert.equal(open.ok, true);
  assert.equal(open.stage, "AUDIT");
  assert.ok(open.leaseToken);
  const token = open.leaseToken!;

  // PICKUP tool must be blocked during AUDIT
  const prematurePickup = await pipeline.callTool(
    "apex_compile_dual_plane",
    {},
    token
  );
  assert.equal(prematurePickup.ok, false);
  assert.equal(prematurePickup.errorCode, "CAPABILITY_OUT_OF_STAGE");

  // Window 2: Submit failing blueprint -> moves to REMEDIATE
  const audit1 = await pipeline.callTool(
    "apex_submit_audit",
    {
      project_name: failingSample.projectName,
      blueprint_content: failingSample.content,
      target_stack: failingSample.targetStack,
      artifact_stage: failingSample.artifactStage,
      audit_mode: "deterministic-static",
    },
    token
  );
  assert.equal(audit1.ok, true);
  assert.equal(audit1.stage, "REMEDIATE");

  // Window 3: Read failing IR and auto-tweak -> transitions back to AUDIT
  const remIr = await pipeline.callTool("apex_get_remediation_ir", {}, token);
  assert.equal(remIr.ok, true);
  const tweak = await pipeline.callTool(
    "apex_auto_tweak",
    { mode: "deterministic-static" },
    token
  );
  assert.equal(tweak.ok, true);
  assert.equal(tweak.stage, "AUDIT");
  const tweakedContent = (tweak.data as { tweaked_content: string }).tweaked_content;

  // Window 2 (Re-Audit): Submit tweaked blueprint -> PASS -> opens PICKUP
  const audit2 = await pipeline.callTool(
    "apex_submit_audit",
    {
      project_name: failingSample.projectName,
      blueprint_content: tweakedContent,
      target_stack: failingSample.targetStack,
      artifact_stage: failingSample.artifactStage,
      audit_mode: "deterministic-static",
    },
    token
  );
  assert.equal(audit2.ok, true);
  assert.equal(audit2.stage, "PICKUP");

  // Window 4: Compile Dual-Plane package -> verify sync PASS
  const compiled = await pipeline.callTool("apex_compile_dual_plane", {}, token);
  assert.equal(compiled.ok, true);
  const compiledData = compiled.data as {
    sync_report: { synced: boolean; fail_closed_gate: string };
  };
  assert.equal(compiledData.sync_report.synced, true);
  assert.equal(compiledData.sync_report.fail_closed_gate, "PASS");

  // Close lease -> immediately revokes all further capability
  const closed = await pipeline.callTool("apex_session_close", {}, token);
  assert.equal(closed.ok, true);
  assert.equal(closed.stage, "CLOSED");
  assert.deepEqual(closed.nextAllowedTools, []);

  const afterClose = await pipeline.callTool("apex_compile_dual_plane", {}, token);
  assert.equal(afterClose.ok, false);
  assert.equal(afterClose.httpStatus, 403);
  assert.equal(afterClose.errorCode, "CAPABILITY_OUT_OF_STAGE");
});
