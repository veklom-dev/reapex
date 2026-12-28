import test from "node:test";
import assert from "node:assert/strict";
import { auditBlueprintForJudge } from "../core/judgeReadinessAudit";
import {
  computeActiveFusions,
  formatFusionsForPrompt,
  synthesizeCapsuleFusion,
} from "../core/capsuleFusion";
import { WORKSPACE_PACKS, INITIAL_CHALK_STICKERS } from "../core/spatialWorkspace";
import { SAMPLE_FULL_BLUEPRINT } from "../data/sampleDualBlueprint";
import { compileDualPlaneBundle, formatBlueprintPlanTxt } from "../core/dual-plane-compiler";
import { buildStackUiBlueprintFilesFromResult } from "../core/uiBlueprintGenerator";
import { reprojectBlueprintToTargetStack } from "../core/reprojectBlueprintStack";
import {
  resolveCanonicalTargetStack,
  deterministicRepairFallbacks,
} from "../server/services/PoltergeistBlueprintService";
import type { BlueprintResult, DualBlueprintOutput } from "../types";

test("Apex Judge Pre-Flight Audit: SAMPLE_FULL_BLUEPRINT passes >= 90/100 with zero blockers", () => {
  const report = auditBlueprintForJudge(SAMPLE_FULL_BLUEPRINT);

  assert.equal(
    report.blockers.length,
    0,
    `Expected 0 Judge blockers, got: ${JSON.stringify(report.blockers, null, 2)}`
  );
  assert.equal(report.dualPlaneSyncPassed, true, "RFC-8785 dual-plane sync must pass");
  assert.equal(report.readyForExternalAudit, true, "Blueprint must be ready for external Judge audit");
  assert.ok(
    report.estimatedStructuralScore >= 90,
    `Expected structural score >= 90, got ${report.estimatedStructuralScore}`
  );

  // Verify formatBlueprintPlanTxt contains zero prohibited debug strings and zero contract truncation
  const txt = formatBlueprintPlanTxt(SAMPLE_FULL_BLUEPRINT);
  assert.equal(/console\.log|console\.error/i.test(txt), false, "plan.txt must contain zero console.log/error");
  assert.ok(txt.includes("CON-001"), "plan.txt must include CON-001");
  assert.ok(txt.includes("CON-005"), "plan.txt must include CON-005 without truncation");
  assert.ok(txt.includes("TDD-001"), "plan.txt must include TDD matrix");

  // Verify dual-plane verifier script contains zero console.log
  const bundle = compileDualPlaneBundle(SAMPLE_FULL_BLUEPRINT, SAMPLE_FULL_BLUEPRINT.dualBlueprint!);
  assert.equal(/console\.log/i.test(bundle.verifierScript), false, "blueprint.verify.ts must contain zero console.log");
});

test("Apex Judge Pre-Flight Audit: detects ZT-01 console.log, ZT-02 self-grading, ZT-04 RBAC drift, and ZT-10 stack mismatch", () => {
  const mutated = structuredClone(SAMPLE_FULL_BLUEPRINT);
  mutated.dualBlueprint!.realityGrounding!.truthfulnessScore = 97;
  mutated.dualBlueprint!.m2mSpecification.moduleContracts[0].rbacRoles.push("ghost_undefined_role");
  mutated.files = [
    ...(mutated.files || []),
    { path: "src/bad.ts", content: "export function demo() { console.log('oops'); }" },
  ];

  const report = auditBlueprintForJudge(mutated, [], { expectedTargetStack: "web-react" });
  assert.equal(report.readyForExternalAudit, false);
  const codes = new Set(report.blockers.map((b) => b.code));
  assert.ok(codes.has("ZT-01"), "Must flag ZT-01 console.log violation");
  assert.ok(codes.has("ZT-02"), "Must flag ZT-02 self-graded truthfulnessScore");
  assert.ok(codes.has("ZT-04"), "Must flag ZT-04 undefined RBAC role");
  assert.ok(codes.has("ZT-10"), "Must flag ZT-10 target stack mismatch");
});

test("resolveCanonicalTargetStack: explicit targetPlatform always overrides keyword heuristics", () => {
  // Even when notes mention "mcp extension" (IDE-like keyword), explicit react-native-expo MUST win
  assert.equal(
    resolveCanonicalTargetStack(
      "co2 router quantum counterfactual mcp extension specification build bundle",
      "react-native-expo",
      "web-react"
    ),
    "react-native-expo"
  );

  // Explicit web-react overrides mobile keywords
  assert.equal(
    resolveCanonicalTargetStack("iOS mobile app for walkers", "web-react"),
    "web-react"
  );

  // Explicit desktop-ide-extension overrides web
  assert.equal(
    resolveCanonicalTargetStack("web analytics dashboard", "desktop-ide-extension"),
    "desktop-ide-extension"
  );

  // Auto mode falls back to domain heuristics
  assert.equal(
    resolveCanonicalTargetStack("Visual Studio Win32 shared memory IDE extension", "auto"),
    "desktop-ide-extension"
  );
  assert.equal(
    resolveCanonicalTargetStack("iPhone and Android Expo dog walker app", "auto"),
    "react-native-expo"
  );
});

test("Systemic Cross-Domain Test (AUD-2026-9665 regression): CO2 Quantum Counterfactual MCP Router targeting Expo / React Native passes >= 95/100 with 0 blockers", () => {
  const notes =
    "CO2 Router Quantum Counterfactual MCP Extension: route carbon-aware workloads across global datacenters with counterfactual emissions auditing, sovereign operator RBAC, and mobile field ops control.";

  // Simulate a raw LLM draft that accidentally emitted web DOM tags and thin UX specs
  const humanDoc: any = {
    title: "CO2 Router Quantum Counterfactual MCP",
    subtitle: "Carbon-aware workload routing with counterfactual emissions receipts",
    targetStack: "web-react", // intentionally wrong — explicit react-native-expo MUST override it
    executiveSummary:
      "Routes compute workloads across low-carbon regions with deterministic integer-cent carbon accounting and counterfactual audit trails.",
    architectureOverview: "Single Node.js 22 API + PostgreSQL 16 + Expo SDK 53 operator app.",
    coreFeatures: [
      {
        requirementId: "REQ-001",
        name: "Carbon-Aware Workload Dispatch",
        plainEnglishDescription: "Route compute batch to lowest-intensity region under latency SLA.",
        userValue: "Cuts scope-2 emissions deterministically.",
      },
      {
        requirementId: "REQ-002",
        name: "Counterfactual Emissions Audit Receipt",
        plainEnglishDescription: "Compute baseline vs routed grams CO2e and seal SHA-256 receipt.",
        userValue: "Verifiable ESG compliance proof.",
      },
      {
        requirementId: "REQ-003",
        name: "Sovereign Operator Policy Gate",
        plainEnglishDescription: "Enforce regional sovereignty caps and emergency route freeze.",
        userValue: "Zero unapproved cross-border compute spillover.",
      },
    ],
    screenFlows: [
      {
        screenName: "Routing Command Dashboard",
        persona: "Sovereign Operator",
        route: "/dashboard",
        componentsAndPrimitives: ["<main>", "<table>", "<button>"], // intentionally web HTML — must be repaired to Expo native!
        states: {
          loading: "Skeleton grid",
          empty: "Configure first region",
          error: "Retry route fetch",
        },
        accessibilityAndErgonomics: "Screen reader support",
      },
    ],
  };

  const m2mRaw: any = {
    strictStackLock: {
      runtimeTargets: ["web-react"],
      nodePackages: ["react"],
      forbiddenSubstitutions: [],
    },
    canonicalEntities: [],
    rbacMatrix: [],
    moduleContracts: [],
    tddTestMatrix: [],
    agentWorkOrders: [],
  };

  const blueprint: BlueprintResult = {
    title: humanDoc.title,
    tagline: humanDoc.subtitle,
    hash: "a1b2c3d4e5f60718293a4b5c6d7e8f90",
    timestamp: new Date().toISOString(),
    capabilities: [
      {
        id: "cap-001",
        name: "Carbon-Aware Dispatch",
        description: "Dispatches workloads to lowest-carbon grid region",
        pricingModel: {
          billingUnit: "Per Dispatch",
          priceFloor: 0.015,
          includedQuota: "1,000 calls/mo",
          overage: "$0.015 / call",
          settlementCompat: "Integer-Cent Metering Ledger",
          costToServe: "$0.004",
          marginEstimate: 73,
        },
        verification: { latencySlo: "P99 < 120ms" },
      } as any,
    ],
    files: [],
  } as BlueprintResult;

  deterministicRepairFallbacks(blueprint, humanDoc, m2mRaw, "global", notes, "react-native-expo");

  assert.equal(humanDoc.targetStack, "react-native-expo");
  assert.ok(m2mRaw.strictStackLock.runtimeTargets.includes("react-native-expo"));

  const dualBlueprint: DualBlueprintOutput = {
    canonicalHash: "a1b2c3d4e5f60718293a4b5c6d7e8f90",
    generatedAt: new Date().toISOString(),
    modelUsed: "deterministic-test-harness",
    humanDocument: humanDoc,
    m2mSpecification: {
      ...m2mRaw,
      agentsMd: "# AGENTS.md",
      planIrJson: "{}",
    },
    parityMappings: humanDoc.coreFeatures.map((f: any, i: number) => ({
      requirementId: f.requirementId,
      humanFeatureName: f.name,
      m2mContractId: m2mRaw.moduleContracts[i]?.contractId || `CON-00${i + 1}`,
      tddTestId: m2mRaw.tddTestMatrix[i]?.testId || `TDD-00${i + 1}`,
      targetFile: m2mRaw.moduleContracts[i]?.filePath || "src/contracts/route.ts",
      parityStatus: "LOCKED",
    })),
    parityLock: {
      status: "ZERO_AMBIGUITY_LOCKED",
      parityPercent: 100,
      requirementCount: humanDoc.coreFeatures.length,
      contractCount: m2mRaw.moduleContracts.length,
      unmappedRequirements: [],
    },
    realityGrounding: {
      summary: "Grounded carbon intensity telemetry to verified regional grid feeds.",
      truthfulnessScore: null,
      assumptionsFilledCount: 2,
      corrections: [],
    },
  };
  blueprint.dualBlueprint = dualBlueprint;

  const bundle = compileDualPlaneBundle(blueprint, dualBlueprint);
  const uiFiles = buildStackUiBlueprintFilesFromResult(blueprint, dualBlueprint);
  blueprint.files = [
    { path: "blueprint.ir.json", content: bundle.irJson },
    { path: "BLUEPRINT.human.md", content: bundle.humanMarkdown },
    { path: "BLUEPRINT.agent.json", content: bundle.agentJson },
    { path: "blueprint.verify.ts", content: bundle.verifierScript },
    ...uiFiles,
  ];

  // Verify Plane A + Plane B + UI starter files carry full Expo SDK 53 Visual Design, 60fps & WCAG 2.1 AA specs
  assert.equal(bundle.ir.target_stack, "react-native-expo");
  assert.equal(bundle.syncVerification.passed, true, `Sync errors: ${bundle.syncVerification.errors.join("; ")}`);
  assert.ok(bundle.humanMarkdown.includes("Visual Design System"), "BLUEPRINT.human.md must include Visual Design System");
  assert.ok(bundle.humanMarkdown.includes("Apple HIG"), "BLUEPRINT.human.md must include Apple HIG for Expo");
  assert.ok(bundle.humanMarkdown.includes("60fps"), "BLUEPRINT.human.md must include 60fps motion budget");
  assert.ok(bundle.humanMarkdown.includes("WCAG 2.1 AA"), "BLUEPRINT.human.md must include WCAG 2.1 AA");
  assert.ok(bundle.humanMarkdown.includes("SCR-001"), "BLUEPRINT.human.md must include SCR-001");
  assert.ok(bundle.humanMarkdown.includes("SafeAreaView"), "Expo screen flows must use SafeAreaView");

  assert.equal(uiFiles.length, 3);
  const primaryScreen = uiFiles.find((f) => f.path === "src/ui/PrimaryWorkspaceScreen.tsx")!;
  assert.ok(primaryScreen.content.includes("SafeAreaView"), "Expo UI file must use SafeAreaView");
  assert.ok(primaryScreen.content.includes("Pressable"), "Expo UI file must use Pressable");
  assert.ok(primaryScreen.content.includes("expo-haptics"), "Expo UI file must include expo-haptics");
  assert.equal(/TouchableOpacity|console\.log/i.test(primaryScreen.content), false, "No TouchableOpacity or console.log");

  const report = auditBlueprintForJudge(blueprint, [], { expectedTargetStack: "react-native-expo" });
  assert.equal(
    report.blockers.length,
    0,
    `Expected 0 Judge blockers on Expo CO2 Router, got: ${JSON.stringify(report.blockers, null, 2)}`
  );
  assert.equal(report.readyForExternalAudit, true);
  assert.ok(
    report.estimatedStructuralScore >= 95,
    `Expected structural score >= 95, got ${report.estimatedStructuralScore} (${JSON.stringify(report.domains)})`
  );
});

test("Systemic Cross-Domain Test: Veklom Modular Command Factory targeting Web React passes >= 95/100 with zero Expo leakage", () => {
  const notes =
    "Veklom Modular Command Factory: zero-copy SharedArrayBuffer ring buffer verified under RCPT-1410, 4-6 hour Follow-the-Sun workforce simulator credentialing, and CapCut-style spatial web canvas.";

  const humanDoc: any = {
    title: "Veklom Modular Command Factory",
    subtitle: "Zero-copy telemetry runtime and spatial command web platform",
    executiveSummary:
      "Unifies a spatial web workspace with off-main-thread SharedArrayBuffer ring buffers and Follow-the-Sun credentialed shifts.",
    architectureOverview: "React 19 spatial web shell + Worker SharedArrayBuffer ring + Node.js 22 API + PostgreSQL 16.",
    coreFeatures: [
      {
        requirementId: "REQ-001",
        name: "Spatial Workspace Canvas",
        plainEnglishDescription: "60fps keyboard-accessible spatial canvas with isolated telemetry panes.",
        userValue: "Prevents operator fatigue during high-frequency streams.",
      },
      {
        requirementId: "REQ-002",
        name: "Follow-the-Sun Shift Handoff",
        plainEnglishDescription: "Verify 4-6 hour operator simulator credentials before shift lock.",
        userValue: "Prevents cognitive overload errors.",
      },
    ],
    screenFlows: [],
  };

  const m2mRaw: any = {
    strictStackLock: { runtimeTargets: [], nodePackages: [], forbiddenSubstitutions: [] },
    canonicalEntities: [],
    rbacMatrix: [],
    moduleContracts: [],
    tddTestMatrix: [],
    agentWorkOrders: [],
  };

  const blueprint: BlueprintResult = {
    title: humanDoc.title,
    tagline: humanDoc.subtitle,
    hash: "f0e1d2c3b4a5968778695a4b3c2d1e0f",
    timestamp: new Date().toISOString(),
    capabilities: [
      {
        id: "cap-001",
        name: "Zero-Copy Ring Commit",
        description: "Commits telemetry epoch deterministically",
        pricingModel: {
          billingUnit: "Per Epoch",
          priceFloor: 0.015,
          includedQuota: "1,000 calls/mo",
          overage: "$0.015 / call",
          settlementCompat: "Integer-Cent Metering Ledger",
          costToServe: "$0.004",
          marginEstimate: 73,
        },
        verification: { latencySlo: "P99 < 2ms" },
      } as any,
    ],
    files: [],
  } as BlueprintResult;

  deterministicRepairFallbacks(blueprint, humanDoc, m2mRaw, "global", notes, "web-react");

  assert.equal(humanDoc.targetStack, "web-react");
  assert.ok(
    m2mRaw.canonicalEntities.some((e: any) => e.entity === "telemetry_ring_epochs"),
    "Must synthesize telemetry_ring_epochs entity"
  );
  assert.ok(
    m2mRaw.canonicalEntities.some((e: any) => e.entity === "operator_shift_credentials"),
    "Must synthesize operator_shift_credentials entity"
  );

  const dualBlueprint: DualBlueprintOutput = {
    canonicalHash: "f0e1d2c3b4a5968778695a4b3c2d1e0f",
    generatedAt: new Date().toISOString(),
    modelUsed: "deterministic-test-harness",
    humanDocument: humanDoc,
    m2mSpecification: {
      ...m2mRaw,
      agentsMd: "# AGENTS.md",
      planIrJson: "{}",
    },
    parityMappings: humanDoc.coreFeatures.map((f: any, i: number) => ({
      requirementId: f.requirementId,
      humanFeatureName: f.name,
      m2mContractId: m2mRaw.moduleContracts[i]?.contractId || `CON-00${i + 1}`,
      tddTestId: m2mRaw.tddTestMatrix[i]?.testId || `TDD-00${i + 1}`,
      targetFile: m2mRaw.moduleContracts[i]?.filePath || "src/contracts/ring.ts",
      parityStatus: "LOCKED",
    })),
    parityLock: {
      status: "ZERO_AMBIGUITY_LOCKED",
      parityPercent: 100,
      requirementCount: humanDoc.coreFeatures.length,
      contractCount: m2mRaw.moduleContracts.length,
      unmappedRequirements: [],
    },
    realityGrounding: {
      summary: "Grounded zero-copy SharedArrayBuffer ring isolation and shift caps.",
      truthfulnessScore: null,
      assumptionsFilledCount: 1,
      corrections: [],
    },
  };
  blueprint.dualBlueprint = dualBlueprint;

  const bundle = compileDualPlaneBundle(blueprint, dualBlueprint);
  const uiFiles = buildStackUiBlueprintFilesFromResult(blueprint, dualBlueprint);
  blueprint.files = [
    { path: "blueprint.ir.json", content: bundle.irJson },
    { path: "BLUEPRINT.human.md", content: bundle.humanMarkdown },
    { path: "BLUEPRINT.agent.json", content: bundle.agentJson },
    { path: "blueprint.verify.ts", content: bundle.verifierScript },
    ...uiFiles,
  ];

  const primaryScreen = uiFiles.find((f) => f.path === "src/ui/PrimaryWorkspaceScreen.tsx")!;
  assert.ok(primaryScreen.content.includes("<main"), "Web UI file must use semantic HTML <main>");
  assert.equal(/react-native|expo-haptics|SafeAreaView/i.test(primaryScreen.content), false, "Zero Expo leakage on web-react");

  const report = auditBlueprintForJudge(blueprint, [], { expectedTargetStack: "web-react" });
  assert.equal(
    report.blockers.length,
    0,
    `Expected 0 Judge blockers on Web Veklom Command Factory, got: ${JSON.stringify(report.blockers, null, 2)}`
  );
  assert.equal(report.readyForExternalAudit, true);
  assert.ok(
    report.estimatedStructuralScore >= 95,
    `Expected structural score >= 95, got ${report.estimatedStructuralScore}`
  );
});

test("Systemic Zero-LLM Stack Re-Projection (AUD-2026-5190 regression): Sovereign Agentic Falsification Engine switches web-react <-> react-native-expo at 100/100 with 0 blockers", () => {
  // Start with a web-react blueprint (simulating AUD-2026-5190 generated under Auto/Web)
  const webSource = reprojectBlueprintToTargetStack(SAMPLE_FULL_BLUEPRINT, "web-react");
  webSource.title = "Sovereign Agentic Falsification Engine & SKILL.md Orchestrator";
  webSource.dualBlueprint!.humanDocument.title = webSource.title;

  const webReport = auditBlueprintForJudge(webSource, [], { expectedTargetStack: "web-react" });
  assert.equal(webReport.blockers.length, 0, `Web blockers: ${JSON.stringify(webReport.blockers)}`);
  assert.equal(webReport.estimatedStructuralScore, 100);

  // Instant zero-LLM re-projection onto react-native-expo
  const expoReprojected = reprojectBlueprintToTargetStack(webSource, "react-native-expo");
  assert.equal(expoReprojected.dualBlueprint!.humanDocument.targetStack, "react-native-expo");

  const expoBundle = compileDualPlaneBundle(expoReprojected, expoReprojected.dualBlueprint!);
  assert.equal(expoBundle.syncVerification.passed, true);
  assert.equal(expoBundle.ir.target_stack, "react-native-expo");
  assert.ok(expoBundle.humanMarkdown.includes("NativeWind v3"), "Must document NativeWind v3 styling & inline style guardrails");
  assert.ok(expoBundle.humanMarkdown.includes("individual Zustand primitive selectors"), "Must document individual Zustand primitive selector rules");
  assert.ok(expoBundle.humanMarkdown.includes("SafeAreaProvider"), "Must use SafeAreaProvider/SafeAreaView");
  assert.ok(expoBundle.humanMarkdown.includes("Pressable"), "Must use Pressable >=44x44pt");
  assert.equal(/<header>|<nav>|<main>|<table>/i.test(expoBundle.humanMarkdown), false, "Must strip web semantic HTML tags when projected to Expo");

  const expoUiScreen = expoReprojected.files.find((f) => f.path === "src/ui/PrimaryWorkspaceScreen.tsx")!;
  assert.ok(expoUiScreen.content.includes("SafeAreaView"), "Expo starter screen must use SafeAreaView");
  assert.ok(expoUiScreen.content.includes("expo-haptics"), "Expo starter screen must include expo-haptics");

  const expoReport = auditBlueprintForJudge(expoReprojected, [], {
    expectedTargetStack: "react-native-expo",
  });
  assert.equal(
    expoReport.blockers.length,
    0,
    `Expected 0 Judge blockers after Expo re-projection, got: ${JSON.stringify(expoReport.blockers, null, 2)}`
  );
  assert.equal(expoReport.readyForExternalAudit, true);
  assert.equal(
    expoReport.estimatedStructuralScore,
    100,
    `Expected 100/100 structural score, got ${expoReport.estimatedStructuralScore} (${JSON.stringify(expoReport.domains)})`
  );
});

test("Capsule Fusion Engine: synthesizes domain-specific emergent architectures symmetrically", () => {
  // Product pack: Instant Payments + Live Tracking -> Escrow-Gated GPS Release
  const pay = INITIAL_CHALK_STICKERS.find((s) => s.id === "stk-payments")!;
  const gps = INITIAL_CHALK_STICKERS.find((s) => s.id === "stk-live")!;
  const f1 = synthesizeCapsuleFusion(pay, gps);
  const f2 = synthesizeCapsuleFusion(gps, pay);
  assert.equal(f1.pairKey, f2.pairKey);
  assert.equal(f1.title, "Escrow-Gated GPS Release");
  assert.ok(f1.emergentRule.includes("Escrow-Gated GPS Release"));

  // Ops Watch pack: Live Traces + Emergency Stop -> Sub-2ms Epoch Circuit Breaker
  const opsPack = WORKSPACE_PACKS.find((p) => p.id === "ops-watch")!;
  const traces = opsPack.stickers.find((s) => s.id === "ops-traces")!;
  const kill = opsPack.stickers.find((s) => s.id === "ops-estop")!;
  const opsFusion = synthesizeCapsuleFusion(traces, kill);
  assert.equal(opsFusion.title, "Sub-2ms Epoch Circuit Breaker");

  // AI Fleet pack: Step-Locked Tools + Spend Limits -> Capped Drive-Thru Autonomy
  const aiPack = WORKSPACE_PACKS.find((p) => p.id === "ai-fleet")!;
  const gate = aiPack.stickers.find((s) => s.id === "ai-conveyor")!;
  const budget = aiPack.stickers.find((s) => s.id === "ai-spend")!;
  const aiFusion = synthesizeCapsuleFusion(gate, budget);
  assert.equal(aiFusion.title, "Capped Drive-Thru Autonomy");

  // Deduplication & prompt formatting
  const active = computeActiveFusions(INITIAL_CHALK_STICKERS, [
    { fromId: pay.id, toId: gps.id },
    { fromId: gps.id, toId: pay.id },
  ]);
  assert.equal(active.length, 1);
  const block = formatFusionsForPrompt(active);
  assert.ok(block.includes("VISUAL BOARD MODULE FUSIONS"));
  assert.ok(block.includes("Escrow-Gated GPS Release"));
});
