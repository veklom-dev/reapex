export type MetricEvidenceState =
  | "COMPUTED"
  | "COMPUTED_UNCALIBRATED"
  | "MEASURED"
  | "RETRIEVED"
  | "USER_DECLARED"
  | "GENERATED_ESTIMATE"
  | "DEMO_SAMPLE"
  | "UNMEASURED";

export interface MetricValue {
  value: number | null;
  unit?: string;
  evidence_state: MetricEvidenceState;
  computation_source?: string;
  algorithm_version?: string;
  inputs_hash?: string;
  measured_at?: string;
  source_record_id?: string;
}

export interface Goal {
  title: string;
  description: string;
  status: "Planned" | "Critical" | "Deferred" | string;
}

export interface Moat {
  capabilityName: string;
  description: string;
  advantageScore: number;
}

export interface EinsteinVariable {
  name: string;
  impact: string;
}

export interface EinsteinProbability {
  modelName: string;
  successRate: number | null;
  latencyMs: number | null;
  measurementState?: string;
  variables: EinsteinVariable[];
  source_kind?: string;
  source_provider?: string;
  source_record_id?: string | null;
  retrieved_at?: string;
  evidence_state?: string;
  claim_validation_state?: string;
  provenance?: Record<string, any>;
  metric_provenance?: Record<string, MetricValue>;
}

export interface AcademicPaper {
  title: string;
  author: string;
  source: string;
  summary: string;
  relevance: string;
  url?: string;
  resolvableIdentifier?: string;
  retrievalTimestamp?: string;
  quotedClaimLocation?: string;
  verificationStatus?: string;
  digitalSignature?: string;
  source_kind?: string;
  source_provider?: string;
  source_record_id?: string | null;
  retrieved_at?: string;
  retrievalStatus?: string;
  evidence_state?: string;
  claim_validation_state?: string;
  provenance?: Record<string, any>;
}

export interface VirtualFile {
  path: string;
  content: string;
}

// Capability-Based Product Architecture Types

export interface CompanyGraph {
  domains: { name: string; description: string; products: string[] }[];
  products: { name: string; domain: string; businessValue: string; owner: string; source_kind?: string; provenance?: Record<string, any>; }[];
  canonicalSystems: { name: string; techStack: string; purpose: string }[];
  repositories: { name: string; url: string; capabilities: string[]; status: string; source_kind?: string; provenance?: Record<string, any>; }[];
  environments: (string | { name?: string; source_kind?: string; provenance?: Record<string, any>; })[];
  owners: { name: string; role: string; team: string; source_kind?: string; provenance?: Record<string, any>; }[];
  revenueStreams: { name: string; description: string; model: string }[];
  policies: { name: string; rule: string; scope: string }[];
  externalProviders: { name: string; service: string; sla: string }[];
}

export interface ExposedInterfaces {
  rest: string[];
  mcp: string[];
  sdk: string[];
  cli: string[];
  ui: string[];
  webhooks: string[];
}

export interface ExposureSurface {
  type: "API" | "MCP" | "SDK" | "UI" | "Job" | "Event" | "CLI" | "Webhook";
  identifier: string;
  description: string;
  status: "Active" | "Deprecated" | "Planned" | string;
  stableId?: string;
  semanticVersion?: string;
  priorVersionPointer?: string;
  deprecationFlag?: boolean;
  replacementPointer?: string;
}

export interface CapabilityPricing {
  billingUnit: string;
  priceFloor: number;
  includedQuota: string;
  overage: string;
  settlementCompat: string;
  costToServe: string;
  marginEstimate: number;
}

export interface CapabilityGovernance {
  requiredApprovals: string[];
  budgetRules: string;
  dataBoundaries: string;
  delegations: string;
  auditReqs: string;
  killSwitchRules: string;
  limits: string;
}

export interface CapabilityEvidence {
  evidenceProduced: string;
  hashAlgorithm: string;
  ledgerStorage: string;
  verifiable: boolean;
  privateDetails: string;
  completedProof: string;
  classification: "VERIFIED_EXISTING" | "INFERRED_FROM_CODE" | "RESEARCH_SUPPORTED" | "PROJECTED_BUSINESS_ASSUMPTION" | "UNVERIFIED_DESIGN_INTENT";
  verifiedOnChain?: boolean | null | string;
  testCoveragePercent?: number | null;
  measurementState?: string;
  provenance?: Record<string, any>;
  // Evidence Freshness fields
  evidenceTimestamp?: string;
  freshnessWindowDays?: number;
  nextRevalidationDue?: string;
  trustDecayFactor?: number; // 0.0 (untrusted/expired) to 1.0 (fresh)
}

export interface ApprovalWorkflow {
  approverRoles: string[];
  approvalTimestamps: Record<string, string>;
  requiredSignOffCount: number;
  overrideRationale?: string;
}

export interface DownstreamImpactAnalysis {
  affectedInterfaces: string[];
  staleAgentPackets: string[];
  reposNeedingMigration: string[];
  affectedPricingBundles: string[];
  affectedJurisdictionPolicies: string[];
}

export interface BundleInheritance {
  parentBundleId: string;
  pricingInherited: boolean;
  governanceRulesInherited: boolean;
  inheritedPriceFloor?: number;
  inheritedAccessPolicies?: string[];
}

export interface DataSovereigntyMapping {
  sourceOfTruth: string; // e.g., "git-main-blueprint" (authoritative schema definition)
  systemOfRecord: string; // e.g., "arbitrum-escrow-contract-ledger" (operational transactions store)
  truthConsistencyCheckUrl?: string;
}

export interface PromotionRule {
  targetMaturity: string;
  requiredEvidenceClass: string;
  requiredTestsCount: number;
  extraValidationNeeded: string;
}

export interface ProductionEligibility {
  minTests: number;
  requiredEvidence: string;
  securityReviewChecked: boolean;
  codeSignRequired: boolean;
}

export interface CapabilityVerification {
  unitTests: string[] | null;
  contractTests: string[] | null;
  fixtureTests: string[] | null;
  mcpTests: string[] | null;
  securityTests: string[] | null;
  latencySlo: string;
  driftChecks: string;
  promotionRules?: PromotionRule[];
  productionEligibilityThreshold?: ProductionEligibility;
}

export interface JurisdictionOverlay {
  dataBoundaryProfile: string;
  jurisdictionConstraints: string[];
  paymentRailConstraints: string[];
  auditRetentionProfile: string;
  allowedRegions?: string[];
  blockedRegions?: string[];
  modifiedBehaviorByRegion?: Record<string, string>;
  fallbackInteractionPattern?: string;
}

export interface Capability {
  id: string;
  name: string;
  purpose: string;
  businessOutcome: string;
  machineOutcome: string;
  inputs: string[];
  outputs: string[];
  preconditions: string[];
  postconditions: string[];
  owner: string;
  primaryOwner?: string;
  technicalOwner?: string;
  dataOwner?: string;
  complianceOwner?: string;
  canonicalSystem: string;
  canonicalDataDomain?: string;
  canonicalServiceSystem?: string;
  canonicalRepoImplementation?: string;
  nonCanonicalMirrors?: string[];
  supportingServices: string[];
  exposedInterfaces: ExposedInterfaces;
  exposureSurfaces: ExposureSurface[];
  pricingModel: CapabilityPricing;
  governance: CapabilityGovernance;
  evidence: CapabilityEvidence;
  verification: CapabilityVerification;
  dependencies: string[];
  // Lifecycle and State
  lifecycleState: "Draft" | "Approved" | "Active" | "Deprecated" | "Retired" | string;
  maturityState: "Conceptual" | "Partially Simulated" | "Sovereign Production" | string;
  verificationState: "Unverified" | "Verified" | "Drift Detected" | string;
  pricingState: "Unpriced" | "Draft Price" | "Active Pricing" | "Deprecated Pricing" | string;
  deprecationState: "None" | "Deprecation Warning Issued" | "Sunset Scheduled" | "Retired" | string;
  // Versioning and Lineage
  stableId?: string;
  semanticVersion?: string;
  priorVersionPointer?: string;
  deprecationFlag?: boolean;
  replacementPointer?: string;
  // Jurisdiction Overlay
  jurisdictionPolicy: JurisdictionOverlay;
  // Governance additions (User requested)
  approvalWorkflow?: ApprovalWorkflow;
  downstreamImpact?: DownstreamImpactAnalysis;
  bundleInheritance?: BundleInheritance;
  dataSovereignty?: DataSovereigntyMapping;
  source_kind?: string;
  provenance?: Record<string, any>;
  metric_provenance?: Record<string, MetricValue>;
}

export interface ProductOffering {
  name: string;
  description: string;
  capabilities: string[];
  priceModel: string;
  entitlements: string[];
}

export interface GapReport {
  system: string;
  missing: string;
  severity: "Critical" | "Medium" | "Low";
  impact: string;
}

export interface ExecutionPacket {
  id: string;
  title: string;
  targetRole: string;
  summary: string;
  objective: string;
  scope: string;
  files: string[];
  contracts: string;
  dependencies: string[];
  tests: string[];
  migrations: string;
  performanceTargets: string;
  securityConstraints: string;
  docsToUpdate: string[];
  definitionOfDone: string[];
  rollbackNotes: string;
}

export interface StackDecision {
  layer: string;
  chosenTechnology: string;
  language: "Rust" | "TypeScript" | "Node.js" | "Python" | "PostgreSQL" | "SQLite" | string;
  alternativesEvaluated: string[];
  whyChosen: string;
  whyOthersRejected: string;
  crateOrPackageBoundary: string;
}

export interface DecisionNeeded {
  id: string;
  question: string;
  impact: string;
  recommendedDefault: string;
  options: string[];
}

export interface ParityMapping {
  requirementId: string;
  humanSummary: string;
  humanAcceptanceCriteria: string;
  m2mContractId: string;
  m2mTargetFiles: string[];
  m2mInputOutputSchema: string;
  m2mVerificationInvariant: string;
  parityVerified: boolean;
}

export interface RealityCorrectionItem {
  originalRequest: string;
  verdict: "IMPOSSIBLE" | "MISSING_DETAIL" | "UNVERIFIED_ASSUMPTION" | "VALID_ADJUSTMENT";
  truthfulExplanation: string;
  groundedReplacement: string;
}

export interface RealityGroundingReport {
  truthfulnessScore: number | null;
  assumptionsFilledCount: number;
  summary: string;
  corrections: RealityCorrectionItem[];
}

export interface QualityControlScorecard {
  minimumRequired: number;
  projectedScore: number | null;
  auditStatus?: "PENDING_EXTERNAL_AUDIT" | "AUDITED";
  categories: Array<{
    name: string;
    score: number | null;
    minRequired?: number;
    maxScore: number;
    standard: string;
    verificationGate?: string;
  }>;
  zeroToleranceChecks: string[];
}

export interface BusinessLifecycleSummary {
  goToMarketStrategy: string;
  monetizationModel: string;
  unitEconomicsTarget: string;
  maturityMilestones: string[];
}

export interface ScreenFlowSpec {
  screenName: string;
  persona: string;
  route: string;
  componentsAndPrimitives: string[];
  states: {
    loading: string;
    empty: string;
    error: string;
  };
  stateModel?: string;
  performanceBudget?: string;
  accessibilityAndErgonomics: string;
}

export interface FailureRecoverySpec {
  scenario: string;
  detection: string;
  stateTransition: string;
  userRecoveryUi: string;
}

export interface MoneyAndStateMachineSpec {
  custodyModel: string;
  stateTransitions: string[];
  invariants: string[];
}

export interface HumanBlueprintDocument {
  title: string;
  subtitle: string;
  targetStack?: string;
  executiveSummary: string;
  coreFeatures: Array<{
    requirementId: string;
    name: string;
    plainEnglishDescription: string;
    userValue: string;
  }>;
  architectureOverview: string;
  designTokens?: {
    typographyScale: string;
    spacingGrid: string;
    borderRadii: string;
    motionCurves: string;
    completionDelight: string;
  };
  stackDecisions: StackDecision[];
  screenFlows?: ScreenFlowSpec[];
  moneyAndStateMachines?: MoneyAndStateMachineSpec;
  failureAndRecoveryFlows?: FailureRecoverySpec[];
  buildSteps: Array<{
    phase: string;
    title: string;
    durationEstimate: string;
    deliverables: string[];
    requirementIds: string[];
  }>;
  decisionsToMake: DecisionNeeded[];
  businessLifecycle?: BusinessLifecycleSummary;
}

export interface M2MModuleContract {
  contractId: string;
  requirementIds: string[];
  boundedContext?: string;
  taskEndpoint?: string;
  language: string;
  filePath: string;
  exportedSymbols: string[];
  consumes?: string[];
  produces?: string[];
  rbacRoles?: string[];
  idempotencyRule?: string;
  injectedDependencies?: string[];
  outboxEvents?: string[];
  compensationRule?: string;
  inputSchema: string;
  outputSchema: string;
  errorInvariants: string[];
  forbiddenPatterns: string[];
  verificationCommand: string;
}

export interface CanonicalEntitySpec {
  entity: string;
  boundedContext?: string;
  dataClassification?: "authoritative" | "derived" | "cached" | "ephemeral" | string;
  primaryKey: string;
  fields: string[];
  constraints: string[];
  indexes?: string[];
}

export interface RbacRoleSpec {
  role: string;
  allowedOperations: string[];
  deniedOperations: string[];
  enforcementRule: string;
}

export interface TddTestSpec {
  testId: string;
  requirementId: string;
  contractId: string;
  redFailingCondition: string;
  greenPassingAssertion: string;
  targetFile: string;
  verificationCommand?: string;
}

export interface M2MSpecificationDocument {
  specVersion: string;
  canonicalHash: string;
  strictStackLock: {
    primaryLanguages: string[];
    runtimeTargets: string[];
    forbiddenSubstitutions: string[];
    rustCrates?: string[];
    nodePackages?: string[];
  };
  canonicalEntities?: CanonicalEntitySpec[];
  rbacMatrix?: RbacRoleSpec[];
  moduleContracts: M2MModuleContract[];
  tddTestMatrix?: TddTestSpec[];
  agentWorkOrders: Array<{
    orderId: string;
    role: string;
    requirementIds: string[];
    targetFiles: string[];
    deterministicInstructions: string;
    acceptanceTests: string[];
    doNotDriftRules: string[];
  }>;
  agentsMd: string;
  planIrJson: string;
}

export interface MarketForesightBrief {
  sectorSummary: string;
  marketSizeSignal: string;
  emergingTailwinds: string[];
  competitorGaps: Array<{
    competitor: string;
    weakness: string;
    moatOpportunity: string;
  }>;
  forecast6To18Months: string[];
  monetizationBenchmarks: string[];
  polledAt: string;
  sources: Array<{ title: string; uri: string }>;
}

export interface SystemRsiAudit {
  scope: "SYSTEM_AND_M2M_ECONOMY_ONLY";
  iterationsExecuted: number;
  converged: boolean;
  initialScore: number;
  finalScore: number;
  deficitsDetectedAndFixed: string[];
  economyDriftCheck: {
    solvent: boolean;
    minMarginPercent: number;
    floorPriceVerified: boolean;
    antiDriftRules: string[];
  };
  systemPriorsLearnedCount: number;
  blueprintRsiSpec: {
    telemetrySignals: string[];
    thresholdTrigger: string;
    automatedRebalanceAction: string;
    agentLockGuarantee: string;
  };
}

export interface TrialEntitlementStatus {
  freeTrialRemaining: number;
  freeTrialTotal: number;
  x402Unlocked: boolean;
  x402PassLeaseId?: string;
  priceUsd: number;
}

export interface OfficialBlueprintCertificate {
  certificateId: string;
  issuer: string;
  algorithm: string;
  canonicalHash: string;
  hmacSignature: string;
  issuedAt: string;
  certificationScope: "SPECIFICATION_STAMPED_PRE_BUILD";
  externalBuildAudit: "PENDING_EXTERNAL_AUDIT";
  minimumExternalAuditScore: number;
  enginePipeline: string[];
  seked: {
    compositeScore: number;
    directive: string;
    fentonWilkinsonScore?: number;
    hoverboardPassed: boolean;
    laneSummary?: {
      lane1Count: number;
      lane2Count: number;
      lane3Count: number;
    };
  };
  z3Verification: {
    status: "VERIFIED_SAT" | "UNVERIFIED_OFFLINE" | "FAILED_UNSAT";
    solverType: string;
    checkedAssertionsCount: number;
    summary: string;
  };
  tlaVerification: {
    status: "VERIFIED_DEADLOCK_FREE" | "UNVERIFIED" | "FAILED_TEMPORAL";
    statesExplored: number;
    transitionsChecked: number;
    checkedInvariantsCount: number;
    summary: string;
  };
  planIrId: string;
  planIrCanonicalHash: string;
}

export interface DualPlaneSyncSummary {
  passed: boolean;
  blueprintId: string;
  rfc8785Digest: string;
  checkedRuleIds: string[];
  checkedTaskIds: string[];
  checkedFalsifierIds: string[];
  allowedPaths: string[];
  deniedPaths: string[];
  verifiedAt: string;
}

export interface DualBlueprintOutput {
  canonicalHash: string;
  generatedAt: string;
  modelUsed: string;
  parityLock: {
    status: "ZERO_AMBIGUITY_LOCKED" | "PARTIAL";
    parityPercent: number;
    requirementCount: number;
    contractCount: number;
    unmappedRequirements: string[];
  };
  humanDocument: HumanBlueprintDocument;
  m2mSpecification: M2MSpecificationDocument;
  parityMappings: ParityMapping[];
  marketForesight?: MarketForesightBrief;
  systemRsi?: SystemRsiAudit;
  realityGrounding?: RealityGroundingReport;
  qualityControlGate?: QualityControlScorecard;
  officialCertificate?: OfficialBlueprintCertificate;
  dualPlaneSync?: DualPlaneSyncSummary;
}

export interface BlueprintResult {
  title: string;
  tagline: string;
  version?: string;
  timestamp: string;
  hash: string;
  highLevelGoals: Goal[];
  competitiveMoat: Moat[];
  einsteinProbability: EinsteinProbability;
  academicGrounding: AcademicPaper[];
  companyGraph: CompanyGraph;
  capabilities: Capability[];
  productOfferings: ProductOffering[];
  gapsReport: GapReport[];
  files: VirtualFile[];
  agentPackets?: ExecutionPacket[];
  dualBlueprint?: DualBlueprintOutput;
  marketForesight?: MarketForesightBrief;
  systemRsi?: SystemRsiAudit;
  realityGrounding?: RealityGroundingReport;
  qualityControlGate?: QualityControlScorecard;
  officialCertificate?: OfficialBlueprintCertificate;
  dualPlaneSync?: DualPlaneSyncSummary;
  source?: string;
  quota_fallback?: boolean;
  fallback_message?: string;
  evidence_state?: string;
  verification_state?: string;
  cacheStatus?: any;
  sekedTriage?: any;
  jurisdictionProfileName?: string;
  provenance?: Record<string, any>;
  metric_provenance?: Record<string, MetricValue>;
}

export interface ModelConfig {
  provider: "gemini" | "openai" | "anthropic" | "deepseek" | "llama" | "custom";
  apiKey: string;
  modelName: string;
  customUrl?: string;
  temperature: number;
  authMode?: "bearer" | "apiKeyHeader" | "customHeader" | "none";
  customHeaderName?: string;
}

export interface ExampleTemplate {
  name: string;
  description: string;
  icon: string;
  notes: string;
  targetPlatform: string;
  codebaseContext?: string;
}

export interface RevisionLog {
  version: string;
  timestamp: string;
  approvedBy: string;
  scopeChanges: string;
  hash: string;
}

export interface LockedConstitution {
  version: string;
  status: "LOCKED" | "DRAFT" | "PENDING_REVISION";
  approvedScope: string;
  contractSetDigest: string;
  architectureDigest: string;
  qualityGates: string[];
  dependencyRules: string[];
  revisions: RevisionLog[];
}
