import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  compileDualPlaneBundle,
  computeRfc8785Digest,
} from "../core/dual-plane-compiler";
import { buildExecutableTddFile } from "../server/services/AbideFormalStamper";
import { WebMcpConveyorService } from "../server/services/WebMcpConveyorService";
import { SAMPLE_FULL_BLUEPRINT } from "../data/sampleDualBlueprint";

test("Single-IR Dual-Projection sanitizes before RFC-8785 hashing and emits zero console.log in blueprint.verify.ts", () => {
  const polluted = structuredClone(SAMPLE_FULL_BLUEPRINT);
  polluted.dualBlueprint!.humanDocument.executiveSummary += " Avoid console.log('debug') in prod.";
  polluted.dualBlueprint!.m2mSpecification.moduleContracts[0].errorInvariants.push(
    "Replace console.log('x') with structured telemetry."
  );

  const bundle = compileDualPlaneBundle(polluted, polluted.dualBlueprint!);
  assert.equal(bundle.syncVerification.passed, true, bundle.syncVerification.errors.join("; "));
  assert.equal(/console\.(log|error)\s*\(/.test(bundle.verifierScript), false);
  assert.equal(/console\.(log|error)\s*\(/.test(bundle.irJson), false);
  assert.equal(/console\.(log|error)\s*\(/.test(bundle.humanMarkdown), false);

  const parsedIr = JSON.parse(bundle.irJson);
  const { rfc8785_digest, ...payloadOnly } = parsedIr;
  assert.equal(computeRfc8785Digest(payloadOnly), rfc8785_digest);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "abide-dual-test-"));
  try {
    fs.writeFileSync(path.join(tmpDir, "blueprint.ir.json"), bundle.irJson, "utf8");
    fs.writeFileSync(path.join(tmpDir, "BLUEPRINT.human.md"), bundle.humanMarkdown, "utf8");
    fs.writeFileSync(path.join(tmpDir, "BLUEPRINT.agent.json"), bundle.agentJson, "utf8");
    fs.writeFileSync(path.join(tmpDir, "blueprint.verify.ts"), bundle.verifierScript, "utf8");

    const stdout = execFileSync("npx", ["tsx", path.join(tmpDir, "blueprint.verify.ts")], {
      cwd: tmpDir,
      encoding: "utf8",
    });
    const parsedOut = JSON.parse(stdout.trim());
    assert.equal(parsedOut.status, "VERIFIED_SYNCED");
    assert.equal(parsedOut.digest, rfc8785_digest);

    // Fail-closed test: corrupt Plane A and expect exit != 0
    fs.writeFileSync(path.join(tmpDir, "BLUEPRINT.human.md"), "# TAMPERED", "utf8");
    assert.throws(() => {
      execFileSync("npx", ["tsx", path.join(tmpDir, "blueprint.verify.ts")], {
        cwd: tmpDir,
        encoding: "utf8",
        stdio: "pipe",
      });
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("buildExecutableTddFile emits complete RED (400/401/409/500) and GREEN (200 + sessionId) test file", () => {
  const file = buildExecutableTddFile(
    {
      contractId: "CON-002",
      requirementIds: ["REQ-002"],
      boundedContext: "IPC Context",
      taskEndpoint: "POST /ipc/v1/shm/session",
      language: "TypeScript",
      filePath: "src/shm/controller.ts",
      exportedSymbols: ["openShmSession"],
      rbacRoles: ["Developer", "SecurityAdmin"],
      inputSchema: JSON.stringify({
        type: "object",
        additionalProperties: false,
        required: ["segmentName", "ringBytes"],
        properties: {
          segmentName: { type: "string" },
          ringBytes: { type: "integer", minimum: 4096 },
        },
      }),
      outputSchema: JSON.stringify({
        type: "object",
        additionalProperties: false,
        required: ["sessionId", "status"],
        properties: {
          sessionId: { type: "string" },
          status: { type: "string", enum: ["MAPPED"] },
        },
      }),
      errorInvariants: ["Reject Win32 handle failure with 500"],
      forbiddenPatterns: [],
      verificationCommand: "npx vitest run tests/con-002.test.ts",
    },
    {
      testId: "TDD-002",
      requirementId: "REQ-002",
      contractId: "CON-002",
      redFailingCondition: "Win32 handle failure returns 500",
      greenPassingAssertion: "Valid sessionId and MAPPED status returned with 200",
      targetFile: "tests/con-002.test.ts",
    }
  );

  assert.equal(file.path, "tests/con-002.test.ts");
  assert.equal(/console\.log/.test(file.content), false);
  assert.match(file.content, /statusCode:\s*400/);
  assert.match(file.content, /unauthorized_guest/);
  assert.match(file.content, /statusCode:\s*409/);
  assert.match(file.content, /statusCode:\s*500/);
  assert.match(file.content, /expect\(res\.httpStatus\)\.toBe\(200\)/);
  assert.match(file.content, /expect\(typeof res\.sessionId\)\.toBe\("string"\)/);
  assert.match(file.content, /from "\.\.\/src\/shm\/controller"/);
});

test("WebMcpConveyorService enforces strict 1-tool-per-station McDonald's Drive-Thru pipeline", async () => {
  // Out-of-order call before DISCOVER must fail closed 409
  const skipAttempt = await WebMcpConveyorService.executeConveyorStep(
    "conveyor_compile_intent",
    { notes: "Should fail without discover" },
    "http://127.0.0.1:3000"
  );
  assert.equal(skipAttempt.ok, false);
  assert.equal(skipAttempt.status, 409);

  // Station 1: DISCOVER
  const s1 = await WebMcpConveyorService.executeConveyorStep(
    "conveyor_discover_slab",
    {},
    "http://127.0.0.1:3000"
  );
  assert.equal(s1.ok, true);
  assert.equal(s1.nextAllowedTool, "conveyor_compile_intent");
  const sessionId = s1.sessionId!;
  assert.equal(WebMcpConveyorService.listToolsForSession(sessionId).tools.length, 1);

  // Trying wrong station must fail 409
  const wrongStation = await WebMcpConveyorService.executeConveyorStep(
    "conveyor_execute_bundle",
    { sessionId },
    "http://127.0.0.1:3000"
  );
  assert.equal(wrongStation.ok, false);
  assert.equal(wrongStation.status, 409);

  // Station 2: COMPILE_INTENT (sample fast path)
  const s2 = await WebMcpConveyorService.executeConveyorStep(
    "conveyor_compile_intent",
    { sessionId, notes: "Sample drive-thru smoke run", useSample: true },
    "http://127.0.0.1:3000"
  );
  assert.equal(s2.ok, true);
  assert.equal(s2.nextAllowedTool, "conveyor_verify_parity");
  assert.equal(WebMcpConveyorService.listToolsForSession(sessionId).tools.length, 1);

  // Station 3: VERIFY_PARITY_REALITY
  const s3 = await WebMcpConveyorService.executeConveyorStep(
    "conveyor_verify_parity",
    { sessionId },
    "http://127.0.0.1:3000"
  );
  assert.equal(s3.ok, true);
  assert.equal(s3.nextAllowedTool, "conveyor_authorize_x402");
  assert.equal(s3.stageOutput?.dualPlaneSyncPassed, true);

  // Station 4: AUTHORIZE_X402
  const s4 = await WebMcpConveyorService.executeConveyorStep(
    "conveyor_authorize_x402",
    { sessionId },
    "http://127.0.0.1:3000"
  );
  assert.equal(s4.ok, true);
  assert.equal(s4.nextAllowedTool, "conveyor_execute_bundle");

  // Station 5: EXECUTE_EXPORT
  const s5 = await WebMcpConveyorService.executeConveyorStep(
    "conveyor_execute_bundle",
    { sessionId, includeFiles: false },
    "http://127.0.0.1:3000"
  );
  assert.equal(s5.ok, true);
  assert.equal(s5.nextAllowedTool, "conveyor_audit_receipt");
  assert.ok(s5.stageOutput?.receiptId);
  assert.ok((s5.stageOutput?.artifactPaths || []).includes("blueprint.ir.json"));
  assert.ok((s5.stageOutput?.artifactPaths || []).includes("blueprint.verify.ts"));

  // Station 6: RECEIPT_AUDIT -> COMPLETED (0 tools remaining)
  const s6 = await WebMcpConveyorService.executeConveyorStep(
    "conveyor_audit_receipt",
    { sessionId },
    "http://127.0.0.1:3000"
  );
  assert.equal(s6.ok, true);
  assert.equal(s6.nextStage, "COMPLETED");
  assert.equal(s6.nextAllowedTool, null);
  assert.equal(WebMcpConveyorService.listToolsForSession(sessionId).tools.length, 0);

  // Calling after COMPLETED must fail 409
  const postComplete = await WebMcpConveyorService.executeConveyorStep(
    "conveyor_audit_receipt",
    { sessionId },
    "http://127.0.0.1:3000"
  );
  assert.equal(postComplete.ok, false);
  assert.equal(postComplete.status, 409);
});
