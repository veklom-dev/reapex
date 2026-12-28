export type TargetStack =
  | "react-native-expo"
  | "web-fullstack"
  | "systems-architecture"
  | "veklom-raft-api-mcp"
  | "spatial-kinetic-3d-ide";

export type ArtifactStage =
  | "design-spec"
  | "implementation-plan"
  | "code-implementation"
  | "agent-skill";

export type AuditMode = "hybrid-ai" | "deterministic-static";

export type VerdictStatus = "PASS" | "REVISE" | "REJECT";

export type SeverityLevel = "critical" | "important" | "minor";

export type CategoryId =
  | "visual_dopamine"
  | "functionality_completeness"
  | "performance_optimization"
  | "ux_usability"
  | "innovation_features"
  | "code_architecture";

export interface CategoryScore {
  id: CategoryId;
  label: string;
  score: number;
  maxPoints: number;
  minRequired: number;
  passedThreshold: boolean;
  rationale: string;
  findings: string[];
}

export interface RuleViolation {
  id: string;
  ruleCode: string;
  title: string;
  severity: SeverityLevel;
  zeroToleranceBlocker: boolean;
  category: CategoryId;
  evidence: string;
  fixGuidance: string;
  planMandated?: boolean;
}

export interface RationalizationFlag {
  id: string;
  detectedPhrase: string;
  category: string;
  realityCounter: string;
}

export interface ChecklistItemResult {
  id: string;
  group: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface AuditSubmission {
  projectName: string;
  sourceApp: string;
  targetStack: TargetStack;
  artifactStage?: ArtifactStage;
  blueprintVersion: string;
  blueprintContent: string;
  auditMode: AuditMode;
  channelId?: string;
  callbackWebhookUrl?: string;
  previousAuditId?: string;
  previousScore?: number;
}

export interface CompletionCertificate {
  certificateId: string;
  issuedAt: string;
  projectName: string;
  sourceApp: string;
  targetStack: TargetStack;
  artifactStage: ArtifactStage;
  totalScore: number;
  maxScore: number;
  signatureHash: string;
  statement: string;
}

export interface AuditReport {
  id: string;
  projectName: string;
  sourceApp: string;
  targetStack: TargetStack;
  artifactStage: ArtifactStage;
  blueprintVersion: string;
  auditMode: AuditMode;
  channelId: string;
  createdAt: string;
  durationMs: number;
  totalScore: number;
  maxScore: 100;
  minimumRequired: 90;
  previousAuditId?: string;
  previousScore?: number;
  scoreDelta?: number;
  verdict: VerdictStatus;
  specCompliance: "compliant" | "issues_found";
  zeroTolerancePassed: boolean;
  summary: string;
  strengths: string[];
  unverifiableClaims: string[];
  rationalizationFlags: RationalizationFlag[];
  categories: CategoryScore[];
  violations: RuleViolation[];
  checklist: ChecklistItemResult[];
  remediationDirective: string;
  certificate: CompletionCertificate | null;
  webhookStatus?: "not_configured" | "delivered" | "failed";
  webhookDetail?: string;
  blueprintPreview: string;
  blueprintContent: string;
}

export interface TweakBlueprintResponse {
  tweakedContent: string;
  tweakedVersion: string;
  changesApplied: string[];
  mode: AuditMode;
}

export interface OtaEvent {
  id: string;
  type:
    | "bridge.connected"
    | "audit.received"
    | "audit.grading"
    | "audit.verdict"
    | "audit.tweaked"
    | "seked.compiled"
    | "webhook.dispatched"
    | "bridge.ping";
  timestamp: string;
  channelId: string;
  projectName?: string;
  sourceApp?: string;
  auditId?: string;
  verdict?: VerdictStatus;
  score?: number;
  message: string;
}

export interface BlueprintScopeBoundaries {
  allowed_paths: string[];
  denied_paths: string[];
}

export interface BlueprintInvariant {
  rule_id: string;
  category: CategoryId | "zero_tolerance";
  severity: SeverityLevel;
  status: "pass" | "fail";
  machine_assertion: string;
  plain_english: string;
}

export interface BlueprintTaskNode {
  task_id: string;
  depends_on: string[];
  files_to_touch: string[];
  plain_english: string;
  verification_cmd: string;
}

export interface BlueprintFalsifier {
  falsifier_id: string;
  target_invariant: string;
  plain_english: string;
  negative_case: string;
  verification_cmd: string;
}

export interface BlueprintCanonicalIR {
  schema_version: "1.0.0";
  blueprint_id: string;
  audit_id: string;
  project_name: string;
  target_stack: TargetStack;
  artifact_stage: ArtifactStage;
  blueprint_version: string;
  verdict: VerdictStatus;
  total_score: number;
  zero_tolerance_passed: boolean;
  compiled_at: string;
  rfc8785_digest: string;
  human_summary: string;
  scope_boundaries: BlueprintScopeBoundaries;
  invariants: BlueprintInvariant[];
  tasks: BlueprintTaskNode[];
  falsifiers: BlueprintFalsifier[];
}

export interface AgentPlaneManifest {
  $schema: "https://apex-judge.veklom.dev/schemas/blueprint.agent.v1.json";
  additionalProperties: false;
  blueprint_id: string;
  audit_id: string;
  rfc8785_digest: string;
  verdict: VerdictStatus;
  total_score: number;
  execution_gate: "READY_FOR_AGENT" | "BLOCKED_REMEDIATION_REQUIRED";
  scope_boundaries: BlueprintScopeBoundaries;
  invariants: Array<{
    rule_id: string;
    status: "pass" | "fail";
    severity: SeverityLevel;
    machine_assertion: string;
  }>;
  task_dag: BlueprintTaskNode[];
  falsifiers: BlueprintFalsifier[];
}

export interface DualPlaneSyncCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface DualPlaneSyncReport {
  synced: boolean;
  fail_closed_gate: "PASS" | "HALT_DRIFT_DETECTED";
  computed_rfc8785_digest: string;
  human_plane_digest: string | null;
  agent_plane_digest: string;
  checked_rule_ids: number;
  checked_task_ids: number;
  checked_falsifier_ids: number;
  checks: DualPlaneSyncCheck[];
  mismatches: string[];
}

export interface DualPlanePackage {
  canonicalIr: BlueprintCanonicalIR;
  humanMarkdown: string;
  agentManifest: AgentPlaneManifest;
  verifierScript: string;
  syncReport: DualPlaneSyncReport;
}

export type MachinePipelineStage =
  | "INTAKE"
  | "AUDIT"
  | "REMEDIATE"
  | "PICKUP"
  | "CLOSED";

export interface MachineToolAnnotations {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  idempotentHint: boolean;
  openWorldHint: boolean;
}

export interface MachineToolDescriptor {
  name: string;
  title: string;
  description: string;
  allowedStages: MachinePipelineStage[];
  annotations: MachineToolAnnotations;
  inputSchema: {
    type: "object";
    additionalProperties: false;
    properties: Record<string, Record<string, unknown>>;
    required?: string[];
  };
}

export interface MachineLeaseSummary {
  leaseId: string;
  agentId: string;
  intent: "audit_and_compile" | "verify_only";
  stage: MachinePipelineStage;
  allowedTools: string[];
  auditId?: string;
  verdict?: VerdictStatus;
  createdAt: string;
  expiresAt: string;
  stepsExecuted: number;
  lastAction?: string;
}

