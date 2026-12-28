import test from "node:test";
import assert from "node:assert/strict";
import {
  generateDeterministicTweak,
  mergeAiAuditWithStaticScan,
  runDeterministicAudit,
  scanBlueprintStatic,
} from "./judgeEngine";
import { SAMPLE_BLUEPRINTS } from "./sampleBlueprints";
import { RUBRIC_CATEGORIES, ZERO_TOLERANCE_GATES } from "./standardsCatalog";

test("rubric categories sum to 100 points / 90 minimum floor and 13 Zero Tolerance gates exist", () => {
  const totalMax = RUBRIC_CATEGORIES.reduce((sum, c) => sum + c.maxPoints, 0);
  const totalMin = RUBRIC_CATEGORIES.reduce((sum, c) => sum + c.minRequired, 0);
  assert.equal(totalMax, 100);
  assert.equal(totalMin, 90);
  assert.equal(ZERO_TOLERANCE_GATES.length, 13);
});

test("static scanner catches RN Zero Tolerance violations, buffer import, and self-grading rationalizations", () => {
  const failingSample = SAMPLE_BLUEPRINTS[2];
  const scan = scanBlueprintStatic(
    `${failingSample.content}\nimport { Buffer } from "buffer";\nimport { Animated } from "react-native";`,
    failingSample.targetStack,
    failingSample.artifactStage
  );

  const codes = new Set(scan.violations.map((v) => v.ruleCode));
  assert.equal(codes.has("ZT-01"), true, "should catch console.log");
  assert.equal(codes.has("ZT-02"), true, "should catch Zustand object-returning selector");
  assert.equal(codes.has("ZT-03"), true, "should catch mocked image analysis / TODO stub");
  assert.equal(codes.has("ZT-04"), true, "should catch Alert.alert and CameraView className");
  assert.equal(codes.has("ZT-07"), true, "should catch self-grading rationalizations");
  assert.equal(codes.has("RN-01"), true, "should catch TouchableOpacity");
  assert.equal(codes.has("RN-02"), true, "should catch deprecated Camera import");
  assert.equal(codes.has("RN-03"), true, "should catch Node buffer import in RN");
  assert.equal(codes.has("RN-04"), true, "should catch legacy react-native Animated");
  assert.ok(scan.rationalizationFlags.length >= 2, "should flag YAGNI and probably works");
});

test("implementation-plan scanner catches ZT-06 placeholders, ZT-07 rationalizations, ZT-08 mock/sleep anti-patterns, and ZT-10 missing paths", () => {
  const planSample = SAMPLE_BLUEPRINTS[1];
  const scan = scanBlueprintStatic(
    planSample.content,
    planSample.targetStack,
    planSample.artifactStage
  );

  const codes = new Set(scan.violations.map((v) => v.ruleCode));
  assert.equal(codes.has("ZT-06"), true, "should catch TBD / 'similar to Task 1' / vague error handling");
  assert.equal(codes.has("ZT-07"), true, "should catch self-grading rationalizations");
  assert.equal(codes.has("ZT-08"), true, "should catch sleep(1000) and -mock test ID");
  assert.equal(codes.has("ZT-10"), true, "should catch missing Create/Modify/Test file paths");
  assert.ok(scan.rationalizationFlags.length >= 3, "should detect multiple rationalization rules");
});

test("Veklom Raft/MCP scanner catches ZT-11 fabricated telemetry and ZT-12 permissive schema & hint-based auth", () => {
  const veklomSample = SAMPLE_BLUEPRINTS[3];
  const scan = scanBlueprintStatic(
    veklomSample.content,
    veklomSample.targetStack,
    veklomSample.artifactStage
  );

  const codes = new Set(scan.violations.map((v) => v.ruleCode));
  assert.equal(codes.has("ZT-11"), true, "should catch mockHardwareMetrics & missing Raft Slab control plane");
  assert.equal(codes.has("ZT-12"), true, "should catch additionalProperties: true & trusting readOnlyHint for auth");
  assert.equal(codes.has("VKM-01"), true, "should flag missing CLI --json/--dry-run ergonomics");
});

test("Veklom Spatial 3D IDE scanner catches missing Inspector Onion and Headless Core (ZT-13)", () => {
  const scan = scanBlueprintStatic(
    "A 3D viewport scene builder with React Three Fiber buttons and color pickers for placing cubes in a browser.",
    "spatial-kinetic-3d-ide",
    "design-spec"
  );

  const codes = new Set(scan.violations.map((v) => v.ruleCode));
  assert.equal(codes.has("ZT-13"), true, "should enforce Inspector Onion and Headless Core");
});

test("agent-skill scanner catches missing YAML frontmatter, Windows paths, and missing pressure checks", () => {
  const scan = scanBlueprintStatic(
    "This skill explains how to run scripts\\build.ps1 quickly for every task.",
    "systems-architecture",
    "agent-skill"
  );

  const codes = new Set(scan.violations.map((v) => v.ruleCode));
  assert.equal(codes.has("ZT-10"), true, "should require YAML frontmatter with Use when");
  assert.equal(codes.has("SKILL-02"), true, "should flag Windows backslash paths");
  assert.equal(codes.has("SKILL-03"), true, "should flag missing pressure/rationalization discipline");
});

test("gold-standard Apex Blueprint passes >= 90/100 with strengths, unverifiable claims, and Completion Certificate", () => {
  const goldSample = SAMPLE_BLUEPRINTS[0];
  const report = runDeterministicAudit(
    {
      projectName: goldSample.projectName,
      sourceApp: goldSample.sourceApp,
      targetStack: goldSample.targetStack,
      artifactStage: goldSample.artifactStage,
      blueprintVersion: goldSample.blueprintVersion,
      blueprintContent: goldSample.content,
      auditMode: "deterministic-static",
    },
    "TEST-PASS-01"
  );

  assert.equal(report.verdict, "PASS");
  assert.equal(report.specCompliance, "compliant");
  assert.equal(report.zeroTolerancePassed, true);
  assert.ok(report.totalScore >= 90, `expected >= 90, got ${report.totalScore}`);
  assert.ok(report.strengths.length > 0, "should acknowledge concrete strengths");
  assert.ok(report.unverifiableClaims.length > 0, "should surface unverifiable runtime claims");
  assert.notEqual(report.certificate, null);
  assert.equal(report.certificate?.artifactStage, "design-spec");
  assert.ok(report.certificate?.signatureHash.startsWith("APX-"));
});

test("deterministic blueprint tweaker upgrades failing plans, RN drafts, and Veklom Raft/MCP specs into 90+ PASS with positive scoreDelta", () => {
  for (const sample of [SAMPLE_BLUEPRINTS[1], SAMPLE_BLUEPRINTS[2], SAMPLE_BLUEPRINTS[3]]) {
    const initial = runDeterministicAudit(
      {
        projectName: sample.projectName,
        sourceApp: sample.sourceApp,
        targetStack: sample.targetStack,
        artifactStage: sample.artifactStage,
        blueprintVersion: sample.blueprintVersion,
        blueprintContent: sample.content,
        auditMode: "deterministic-static",
      },
      `TEST-BEFORE-${sample.id}`
    );

    assert.equal(initial.verdict, "REJECT", `${sample.id} should initially REJECT`);

    const tweaked = generateDeterministicTweak(initial);
    assert.ok(tweaked.changesApplied.length >= 3, "should record concrete patches applied");

    const reAudited = runDeterministicAudit(
      {
        projectName: initial.projectName,
        sourceApp: initial.sourceApp,
        targetStack: initial.targetStack,
        artifactStage: initial.artifactStage,
        blueprintVersion: tweaked.tweakedVersion,
        blueprintContent: tweaked.tweakedContent,
        auditMode: "deterministic-static",
        previousAuditId: initial.id,
        previousScore: initial.totalScore,
      },
      `TEST-AFTER-${sample.id}`
    );

    assert.equal(
      reAudited.verdict,
      "PASS",
      `${sample.id} tweaked blueprint should PASS (got ${reAudited.totalScore}, violations: ${reAudited.violations.map((v) => v.ruleCode).join(", ")})`
    );
    assert.equal(reAudited.zeroTolerancePassed, true);
    assert.ok(reAudited.totalScore >= 90);
    assert.ok((reAudited.scoreDelta ?? 0) > 20, `expected strong positive scoreDelta, got ${reAudited.scoreDelta}`);
  }
});

test("Zero Tolerance violation overrides high AI scores and forces REJECT", () => {
  const merged = mergeAiAuditWithStaticScan(
    {
      projectName: "Leaky Console App",
      sourceApp: "Apex Blueprint",
      targetStack: "web-fullstack",
      artifactStage: "code-implementation",
      blueprintVersion: "1.0",
      blueprintContent:
        "Complete architecture schema, API contract, error states, WCAG accessibility, 60fps micro-interactions, unit tests with expect(true).toBe(true), real-time OTA workflows. Debug helper: console.log('test');",
      auditMode: "hybrid-ai",
    },
    {
      summary: "Strong overall architecture.",
      strengths: ["Clean REST endpoint layout"],
      unverifiableClaims: ["Database failover not verified live"],
      categories: [
        { id: "visual_dopamine", score: 25, rationale: "Great", findings: [] },
        { id: "functionality_completeness", score: 25, rationale: "Great", findings: [] },
        { id: "performance_optimization", score: 15, rationale: "Great", findings: [] },
        { id: "ux_usability", score: 15, rationale: "Great", findings: [] },
        { id: "innovation_features", score: 10, rationale: "Great", findings: [] },
        { id: "code_architecture", score: 10, rationale: "Great", findings: [] },
      ],
    },
    "TEST-OVERRIDE-01"
  );

  assert.equal(merged.verdict, "REJECT");
  assert.equal(merged.specCompliance, "issues_found");
  assert.equal(merged.zeroTolerancePassed, false);
  assert.equal(merged.certificate, null);
  const codeCat = merged.categories.find((c) => c.id === "code_architecture");
  assert.ok(codeCat && codeCat.score < codeCat.minRequired);
  assert.ok(merged.remediationDirective.includes("ZT-01"));
});

test("severely underspecified blueprint triggers ZT-05 blocker and cannot pass", () => {
  const report = runDeterministicAudit(
    {
      projectName: "Vague Idea",
      sourceApp: "External CLI",
      targetStack: "systems-architecture",
      artifactStage: "design-spec",
      blueprintVersion: "0.1",
      blueprintContent: "Build an app that does everything quickly.",
      auditMode: "deterministic-static",
    },
    "TEST-SHORT-01"
  );

  assert.equal(report.verdict, "REJECT");
  assert.equal(report.zeroTolerancePassed, false);
  assert.ok(report.violations.some((v) => v.ruleCode === "ZT-05"));
});

test("prohibition rules stating FORBIDDEN/Do NOT use console.log or TouchableOpacity do not trigger false positives, while placeholder seals still fail ZT-07", () => {
  const guardrailSpec = [
    "# Clean Spec Guardrails",
    "FORBIDDEN: Do NOT use TouchableOpacity, alert(), or console.log() in user flows.",
    "Always use Pressable, custom UI error modals, and structured server telemetry.",
    "Never use Alert.alert() in production screens.",
  ].join("\n");

  const cleanScan = scanBlueprintStatic(
    guardrailSpec,
    "react-native-expo",
    "design-spec"
  );
  const cleanCodes = new Set(cleanScan.violations.map((v) => v.ruleCode));
  assert.equal(cleanCodes.has("ZT-01"), false, "prohibition line must not falsely trip ZT-01");
  assert.equal(cleanCodes.has("ZT-04"), false, "prohibition line must not falsely trip ZT-04");
  assert.equal(cleanCodes.has("RN-01"), false, "prohibition line must not falsely trip RN-01");

  const leakySpec = `${guardrailSpec}\nSAMPLE_REFERENCE_SEAL_LIVE_COMPILE_ISSUES_HMAC_SHA256\nconst debug = () => console.log("leak");\n<TouchableOpacity onPress={save} />`;
  const leakyScan = scanBlueprintStatic(
    leakySpec,
    "react-native-expo",
    "design-spec"
  );
  const leakyCodes = new Set(leakyScan.violations.map((v) => v.ruleCode));
  assert.equal(leakyCodes.has("ZT-01"), true, "actual console.log usage must still trip ZT-01");
  assert.equal(leakyCodes.has("RN-01"), true, "actual TouchableOpacity usage must still trip RN-01");
  assert.equal(leakyCodes.has("ZT-07"), true, "unverified SAMPLE_REFERENCE_SEAL must trip ZT-07");
});

