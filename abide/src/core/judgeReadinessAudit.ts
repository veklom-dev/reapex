import type { BlueprintResult, VirtualFile } from "../types";
import { compileDualPlaneBundle, formatBlueprintPlanTxt } from "./dual-plane-compiler";

export interface JudgeBlockerFinding {
  code: "ZT-01" | "ZT-02" | "ZT-03" | "ZT-04" | "ZT-05" | "ZT-10";
  severity: "BLOCKER";
  location: string;
  message: string;
}

export interface JudgeAuditOptions {
  expectedTargetStack?: string;
}

export interface JudgeDomainBreakdown {
  domain: string;
  score: number;
  maxScore: number;
  passed: boolean;
  notes: string[];
}

export interface JudgeReadinessReport {
  readyForExternalAudit: boolean;
  estimatedStructuralScore: number;
  minimumRequired: number;
  blockers: JudgeBlockerFinding[];
  domains: JudgeDomainBreakdown[];
  dualPlaneSyncPassed: boolean;
  rfc8785Digest: string | null;
}

const PROHIBITED_OUTPUT_PATTERNS: Array<{ regex: RegExp; label: string }> = [
  { regex: /\bconsole\.log\s*\(|\bconsole\.log\b/i, label: "Prohibited console.log reference" },
  { regex: /\bconsole\.error\s*\(|\bconsole\.error\b/i, label: "Prohibited console.error reference" },
  { regex: /\bwindow\.alert\s*\(/i, label: "Prohibited window.alert() call" },
  { regex: /\bTouchableOpacity\b/, label: "Deprecated TouchableOpacity primitive" },
];

const TRUNCATION_OR_PLACEHOLDER_PATTERNS: Array<{ regex: RegExp; label: string }> = [
  { regex: /\bTBD\b/, label: "Unresolved TBD marker" },
  { regex: /\bTODO\b/, label: "Unresolved TODO marker" },
  { regex: /\bFIXME\b/, label: "Unresolved FIXME marker" },
];

function scanTextForProhibited(
  location: string,
  text: string,
  blockers: JudgeBlockerFinding[]
) {
  for (const rule of PROHIBITED_OUTPUT_PATTERNS) {
    if (rule.regex.test(text)) {
      blockers.push({
        code: "ZT-01",
        severity: "BLOCKER",
        location,
        message: `${rule.label} detected in ${location}.`,
      });
    }
  }
  for (const rule of TRUNCATION_OR_PLACEHOLDER_PATTERNS) {
    if (rule.regex.test(text)) {
      blockers.push({
        code: "ZT-03",
        severity: "BLOCKER",
        location,
        message: `${rule.label} detected in ${location}.`,
      });
    }
  }
}

/**
 * Deterministic pre-flight audit checking whether an Apex Blueprint output bundle
 * satisfies every Zero-Tolerance rule (ZT-01..ZT-05, ZT-10) and all 6 enterprise rubric pillars
 * required to pass Apex Judge (>= 90/100) on external verification.
 */
export function auditBlueprintForJudge(
  blueprint: BlueprintResult,
  extraVirtualFiles: VirtualFile[] = [],
  options: JudgeAuditOptions = {}
): JudgeReadinessReport {
  const blockers: JudgeBlockerFinding[] = [];
  const dual = blueprint.dualBlueprint;
  const human = dual?.humanDocument;
  const m2m = dual?.m2mSpecification;

  if (!dual || !human || !m2m) {
    blockers.push({
      code: "ZT-03",
      severity: "BLOCKER",
      location: "dualBlueprint",
      message: "Missing dualBlueprint (humanDocument + m2mSpecification).",
    });
    return {
      readyForExternalAudit: false,
      estimatedStructuralScore: 0,
      minimumRequired: 90,
      blockers,
      domains: [],
      dualPlaneSyncPassed: false,
      rfc8785Digest: null,
    };
  }

  // 1. Compile Dual-Plane bundle and verify RFC-8785 cryptographic sync
  const bundle = compileDualPlaneBundle(blueprint, dual);
  const planTxt = formatBlueprintPlanTxt(blueprint);

  if (!bundle.syncVerification.passed) {
    blockers.push({
      code: "ZT-05",
      severity: "BLOCKER",
      location: "dualPlaneSync",
      message: `Dual-Plane RFC-8785 sync failed: ${bundle.syncVerification.errors.join("; ")}`,
    });
  }

  // 2. Scan all emitted artifacts for ZT-01 & ZT-03 violations
  scanTextForProhibited("plan.txt", planTxt, blockers);
  scanTextForProhibited("BLUEPRINT.human.md", bundle.humanMarkdown, blockers);
  scanTextForProhibited("BLUEPRINT.agent.json", bundle.agentJson, blockers);
  scanTextForProhibited("blueprint.ir.json", bundle.irJson, blockers);
  scanTextForProhibited("blueprint.verify.ts", bundle.verifierScript, blockers);
  if (m2m.agentsMd) {
    scanTextForProhibited("AGENTS.md", m2m.agentsMd, blockers);
  }
  const allFiles = [...(blueprint.files || []), ...extraVirtualFiles];
  for (const file of allFiles) {
    scanTextForProhibited(file.path, file.content, blockers);
  }

  // 3. ZT-02: Anti-self-grading truthfulness check
  const reality = dual.realityGrounding || blueprint.realityGrounding;
  if (reality && reality.truthfulnessScore !== null) {
    blockers.push({
      code: "ZT-02",
      severity: "BLOCKER",
      location: "realityGrounding.truthfulnessScore",
      message: `Self-graded truthfulnessScore (${reality.truthfulnessScore}) must be null until external audit.`,
    });
  }

  // 4. ZT-10 & ZT-04: Target stack & RBAC role parity
  const targetStack = (human.targetStack || "").trim();
  const runtimeTargets = m2m.strictStackLock?.runtimeTargets || [];
  if (
    options.expectedTargetStack &&
    targetStack.toLowerCase() !== options.expectedTargetStack.trim().toLowerCase()
  ) {
    blockers.push({
      code: "ZT-10",
      severity: "BLOCKER",
      location: "targetStack",
      message: `Target stack mismatch: expected "${options.expectedTargetStack}", got "${targetStack}".`,
    });
  }
  if (!targetStack || !runtimeTargets.some((t) => t.toLowerCase() === targetStack.toLowerCase())) {
    blockers.push({
      code: "ZT-04",
      severity: "BLOCKER",
      location: "targetStack",
      message: `targetStack "${targetStack}" missing from strictStackLock.runtimeTargets [${runtimeTargets.join(", ")}].`,
    });
  }
  if (bundle.ir.target_stack !== targetStack) {
    blockers.push({
      code: "ZT-10",
      severity: "BLOCKER",
      location: "blueprint.ir.json:target_stack",
      message: `IR target_stack "${bundle.ir.target_stack}" drifts from human targetStack "${targetStack}".`,
    });
  }

  const definedRoles = new Set(
    (m2m.rbacMatrix || []).map((r) => String(r.role || "").trim().toLowerCase())
  );
  for (const c of m2m.moduleContracts || []) {
    for (const role of c.rbacRoles || []) {
      if (!definedRoles.has(String(role || "").trim().toLowerCase())) {
        blockers.push({
          code: "ZT-04",
          severity: "BLOCKER",
          location: `moduleContracts:${c.contractId}`,
          message: `Contract ${c.contractId} references undefined RBAC role "${role}".`,
        });
      }
    }
  }

  // 5. ZT-05: 1:1 REQ <-> CON <-> TDD completeness & RED/GREEN verification
  const contracts = m2m.moduleContracts || [];
  const tddMatrix = m2m.tddTestMatrix || [];
  const features = human.coreFeatures || [];

  for (const feat of features) {
    const matchedContract = contracts.find((c) => c.requirementIds?.includes(feat.requirementId));
    if (!matchedContract) {
      blockers.push({
        code: "ZT-05",
        severity: "BLOCKER",
        location: `coreFeatures:${feat.requirementId}`,
        message: `Requirement ${feat.requirementId} has no mapped M2M contract.`,
      });
    }
  }

  for (const c of contracts) {
    if (!planTxt.includes(c.contractId)) {
      blockers.push({
        code: "ZT-03",
        severity: "BLOCKER",
        location: `plan.txt:${c.contractId}`,
        message: `Contract ${c.contractId} was truncated or omitted from plan.txt.`,
      });
    }
    const matchingTdd = tddMatrix.find((t) => t.contractId === c.contractId);
    if (!matchingTdd) {
      blockers.push({
        code: "ZT-05",
        severity: "BLOCKER",
        location: `tddTestMatrix:${c.contractId}`,
        message: `Contract ${c.contractId} is missing a paired RED/GREEN TDD test spec.`,
      });
    } else {
      if (!matchingTdd.redFailingCondition?.trim() || !matchingTdd.greenPassingAssertion?.trim()) {
        blockers.push({
          code: "ZT-05",
          severity: "BLOCKER",
          location: `tddTestMatrix:${matchingTdd.testId}`,
          message: `TDD spec ${matchingTdd.testId} is missing concrete RED or GREEN assertions.`,
        });
      }
    }
  }

  // 6. Evaluate the 6 enterprise rubric domains (20+20+15+15+15+15 = 100)
  const domains: JudgeDomainBreakdown[] = [];

  // Pillar 1: Visual Design & Dopamine UX (20 pts — verified inside Dual-Plane human/agent outputs too!)
  const d1Notes: string[] = [];
  let d1 = 0;
  if (
    human.designTokens?.typographyScale &&
    human.designTokens?.spacingGrid &&
    human.designTokens?.motionCurves &&
    bundle.humanMarkdown.includes("Visual Design System") &&
    Boolean(bundle.ir.design_system?.platform_hig_standard)
  ) {
    d1 += 8;
  } else {
    d1Notes.push("Missing concrete designTokens or Visual Design System in BLUEPRINT.human.md.");
  }
  const flows = bundle.ir.screen_flows || [];
  if (flows.length >= 3 && bundle.humanMarkdown.includes("SCR-001")) d1 += 6;
  else d1Notes.push(`Only ${flows.length} IR screen_flows (need >= 3 projected into BLUEPRINT.human.md).`);
  const completeFlows = flows.filter(
    (sf) => sf.states?.loading && sf.states?.empty && sf.states?.error && sf.state_model && sf.accessibility
  );
  if (
    flows.length > 0 &&
    completeFlows.length === flows.length &&
    /WCAG 2\.1 AA/i.test(bundle.humanMarkdown)
  ) {
    d1 += 6;
  } else {
    d1Notes.push("Some screen_flows missing loading/empty/error/state_model/WCAG 2.1 AA in BLUEPRINT.human.md.");
  }
  domains.push({ domain: "Visual Design & UX", score: d1, maxScore: 20, passed: d1 >= 18, notes: d1Notes });

  // Pillar 2: Functionality & Domain Completeness (20 pts)
  const d2Notes: string[] = [];
  let d2 = 0;
  if (features.length >= 3) d2 += 5;
  else d2Notes.push("Fewer than 3 coreFeatures.");
  const entities = m2m.canonicalEntities || [];
  if (entities.length >= 4 && entities.some((e) => /outbox_events/i.test(e.entity))) d2 += 5;
  else d2Notes.push("Canonical entities missing or lacking transactional outbox_events.");
  if (contracts.length >= features.length && contracts.length > 0) d2 += 5;
  else d2Notes.push("Contract coverage incomplete.");
  if (tddMatrix.length >= contracts.length && tddMatrix.length > 0) d2 += 5;
  else d2Notes.push("TDD verification matrix incomplete.");
  domains.push({ domain: "Functionality & Completeness", score: d2, maxScore: 20, passed: d2 >= 18, notes: d2Notes });

  // Pillar 3: Performance & Optimization (15 pts)
  const d3Notes: string[] = [];
  let d3 = 0;
  const indexedEntities = entities.filter((e) => Array.isArray(e.indexes) && e.indexes.length > 0);
  if (entities.length > 0 && indexedEntities.length === entities.length) d3 += 5;
  else d3Notes.push("Not all entities define explicit query indexes.");
  const perfFlows = flows.filter((sf) => Boolean(sf.performance_budget && sf.performance_budget.trim().length > 12));
  if (flows.length > 0 && perfFlows.length === flows.length) d3 += 5;
  else d3Notes.push("Screen flows missing explicit performance budgets.");
  if ((blueprint.capabilities || []).every((c) => Boolean(c.verification?.latencySlo))) d3 += 5;
  else d3Notes.push("Capabilities missing latency SLOs.");
  domains.push({ domain: "Performance & Optimization", score: d3, maxScore: 15, passed: d3 >= 14, notes: d3Notes });

  // Pillar 4: Resilience, Custody & Failure Recovery (15 pts)
  const d4Notes: string[] = [];
  let d4 = 0;
  if (human.moneyAndStateMachines?.custodyModel && (human.moneyAndStateMachines.invariants?.length || 0) >= 2) {
    d4 += 8;
  } else {
    d4Notes.push("Missing custody state machine or invariants.");
  }
  if ((human.failureAndRecoveryFlows?.length || 0) >= 2) {
    d4 += 7;
  } else {
    d4Notes.push("Fewer than 2 failure & recovery flows.");
  }
  domains.push({ domain: "Resilience & Recovery", score: d4, maxScore: 15, passed: d4 >= 14, notes: d4Notes });

  // Pillar 5: Architecture, DI & Security (15 pts)
  const d5Notes: string[] = [];
  let d5 = 0;
  if ((m2m.rbacMatrix?.length || 0) >= 2) d5 += 5;
  else d5Notes.push("RBAC matrix needs >= 2 least-privilege roles.");
  const contractsWithDi = contracts.filter(
    (c) => (c.injectedDependencies?.length || 0) >= 2 && Boolean(c.compensationRule) && Boolean(c.idempotencyRule)
  );
  if (contracts.length > 0 && contractsWithDi.length === contracts.length) d5 += 5;
  else d5Notes.push("Contracts missing DI boundaries, idempotency, or compensation rules.");
  if ((human.stackDecisions?.length || 0) >= 2 && (m2m.strictStackLock?.forbiddenSubstitutions?.length || 0) >= 1) {
    d5 += 5;
  } else {
    d5Notes.push("Missing stack decisions or forbidden substitutions.");
  }
  domains.push({ domain: "Architecture & Security", score: d5, maxScore: 15, passed: d5 >= 14, notes: d5Notes });

  // Pillar 6: Dual-Plane Cryptographic Sync & Verification (15 pts)
  const d6Notes: string[] = [];
  let d6 = 0;
  if (bundle.syncVerification.passed) d6 += 8;
  else d6Notes.push("RFC-8785 dual-plane sync failed.");
  if (bundle.ir.tasks.length > 0 && bundle.ir.falsifiers.length >= bundle.ir.tasks.length) d6 += 4;
  else d6Notes.push("Falsifier count below task count.");
  if (bundle.verifierScript.includes("verifyBlueprintDualPlaneSync")) d6 += 3;
  else d6Notes.push("Verifier script missing verifyBlueprintDualPlaneSync.");
  domains.push({ domain: "Dual-Plane Sync & Proof", score: d6, maxScore: 15, passed: d6 >= 14, notes: d6Notes });

  const totalScore = domains.reduce((sum, item) => sum + item.score, 0);

  return {
    readyForExternalAudit: blockers.length === 0 && totalScore >= 90,
    estimatedStructuralScore: totalScore,
    minimumRequired: 90,
    blockers,
    domains,
    dualPlaneSyncPassed: bundle.syncVerification.passed,
    rfc8785Digest: bundle.ir.rfc8785_digest,
  };
}
