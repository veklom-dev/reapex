import type { ArtifactStage, CategoryId, TargetStack } from "../types/audit";

export interface RubricCategorySpec {
  id: CategoryId;
  label: string;
  maxPoints: number;
  minRequired: number;
  description: string;
  criteria: string[];
}

export const PASSING_TOTAL_THRESHOLD = 90;

export const RUBRIC_CATEGORIES: RubricCategorySpec[] = [
  {
    id: "visual_dopamine",
    label: "Visual Design & Dopamine UX",
    maxPoints: 25,
    minRequired: 22.5,
    description:
      "Apple HIG restraint, color psychology, typographic hierarchy, micro-interactions, progress visibility, and completion delight.",
    criteria: [
      "Visual Appeal (10 pts): Cohesive hierarchy, whitespace discipline, zero cluttered surfaces",
      "Dopamine-Driven Experience (10 pts): Instant feedback (<100-200ms), progress indicators, celebration states, anticipation loops",
      "Visual Polish (5 pts): Pixel-accurate spacing, consistent radius math, accessible contrast",
    ],
  },
  {
    id: "functionality_completeness",
    label: "Functionality & Completeness",
    maxPoints: 25,
    minRequired: 22.5,
    description:
      "Every promised feature works end-to-end with real APIs, zero placeholders/mocks, defense-in-depth validation, and full edge-case coverage.",
    criteria: [
      "Feature Completeness (10 pts): All core user journeys specified with zero TBD/TODO placeholders or stubbed handlers",
      "Bug-Free & Defense-in-Depth (10 pts): Multi-layer validation (Entry -> Business -> Environment -> Diagnostics), root-cause resilience",
      "Edge Case & Evidence Handling (5 pts): Explicit empty, loading, offline, error recovery, and fresh test verification proof",
    ],
  },
  {
    id: "performance_optimization",
    label: "Performance & Optimization",
    maxPoints: 15,
    minRequired: 13.5,
    description:
      "60fps compositor animations, minimal re-renders, individual Zustand selectors, condition-based waiting, and resource efficiency.",
    criteria: [
      "Performance (8 pts): Sub-200ms interaction latency, smooth 60fps animations, no selector render loops or arbitrary sleep/timeout hacks",
      "Resource Efficiency (7 pts): Lean persistence, bounded context/memory usage, cost-optimized API calls",
    ],
  },
  {
    id: "ux_usability",
    label: "User Experience & Usability",
    maxPoints: 15,
    minRequired: 13.5,
    description:
      "Effortless navigation, WCAG 2.1 AA accessibility, safe area/keyboard ergonomics, and frictionless YAGNI-disciplined flows.",
    criteria: [
      "Intuitive Navigation (5 pts): Clear hierarchy, predictable routes, zero user confusion or over-engineered clutter",
      "Accessibility (5 pts): WCAG 2.1 AA contrast, semantic roles, labels, screen reader & touch targets",
      "User Flow (5 pts): Progressive onboarding, clear error recovery, undo safety, dismissible keyboard",
    ],
  },
  {
    id: "innovation_features",
    label: "Innovation & Differentiation",
    maxPoints: 10,
    minRequired: 9,
    description:
      "Distinctive workflow mechanisms and real-world capabilities that elevate the product above generic templates without YAGNI bloat.",
    criteria: [
      "Innovation Level (5 pts): Meaningful product mechanics that solve root user pain points",
      "Top-Tier Execution (5 pts): Real integrations, live OTA synchronization, or verifiable automation",
    ],
  },
  {
    id: "code_architecture",
    label: "Code Quality & Architecture",
    maxPoints: 10,
    minRequired: 9,
    description:
      "Isolated single-responsibility modules, explicit Consumes/Produces interfaces, TDD RED-GREEN discipline, and clean test hygiene.",
    criteria: [
      "Code & Test Discipline (5 pts): TDD test-first proof, real behavior assertions (no mock-testing), zero console.log user comms",
      "Architecture & Contracts (5 pts): Exact file boundaries, typed interfaces, clean state separation, and root-cause debugging rigor",
    ],
  },
];

export interface ZeroToleranceGate {
  code: string;
  label: string;
  source: string;
  description: string;
}

export const ZERO_TOLERANCE_GATES: ZeroToleranceGate[] = [
  {
    code: "ZT-01",
    label: "No Console-Only User Communication",
    source: "Implementation Standards",
    description:
      "Zero console.log() debugging statements left in production paths; user feedback must render in descriptive UI states.",
  },
  {
    code: "ZT-02",
    label: "No State Render-Loop Traps",
    source: "Performance Discipline",
    description:
      "Zustand selectors must select individual fields rather than returning fresh objects on every render.",
  },
  {
    code: "ZT-03",
    label: "No Mocked Intelligence or Stubbed Core Flows",
    source: "Real Integration Rule",
    description:
      "Image analysis, audio transcription, and core data paths must use real API services rather than hardcoded mock outputs.",
  },
  {
    code: "ZT-04",
    label: "No Blocking Native Alerts or Deprecated Primitives",
    source: "UI & RN Craft",
    description:
      "Custom accessible modals instead of alert()/window.alert(); Pressable instead of TouchableOpacity; CameraView with inline style prop.",
  },
  {
    code: "ZT-05",
    label: "Mandatory Pre-Completion Verification & TDD Evidence",
    source: "Verification Before Completion",
    description:
      "Blueprint must define concrete verification tests (RED-GREEN proof or executable acceptance checks) before any completion claim.",
  },
  {
    code: "ZT-06",
    label: "Zero Plan Failures or Hand-Wavy Placeholders",
    source: "Writing Plans / Spec Review",
    description:
      "Bans TBD, TODO, 'implement later', 'add appropriate error handling', 'handle edge cases' without specifics, or 'similar to Task N'.",
  },
  {
    code: "ZT-07",
    label: "Evidence Before Claims (No Self-Grading Rationalizations)",
    source: "Verification & Task Review",
    description:
      "Bans unverified confidence claims ('should pass', 'probably works', 'already manually tested', 'spirit not letter') substituting for real proof.",
  },
  {
    code: "ZT-08",
    label: "No Testing Anti-Patterns or Flaky Arbitrary Sleeps",
    source: "Testing Anti-Patterns / Condition-Based Waiting",
    description:
      "Never assert on mock existence ('*-mock'), never add test-only methods to production classes, and replace arbitrary sleep/setTimeout waits with condition polling.",
  },
  {
    code: "ZT-09",
    label: "Root-Cause Tracing & Defense-in-Depth Validation",
    source: "Systematic Debugging / Defense-in-Depth",
    description:
      "Rejects symptom-patching ('quick fix for now', blind retries) and expects multi-layer validation across entry, business logic, and environment boundaries.",
  },
  {
    code: "ZT-10",
    label: "Isolated Boundaries, YAGNI & Explicit Interfaces",
    source: "Brainstorming / Subagent Architecture",
    description:
      "Requires single-responsibility file boundaries, explicit data/interface contracts (Consumes/Produces), and forbids over-engineered YAGNI bloat.",
  },
  {
    code: "ZT-11",
    label: "Strict Front/Back Separation & Zero Fabricated Telemetry",
    source: "Veklom Raft Slab Doctrine",
    description:
      "Bans fake/mocked hardware metrics, synthetic telemetry, or client-side enforcement/secrets. Frontends are thin honest surfaces; real compute, RBAC, and forensics live server-side.",
  },
  {
    code: "ZT-12",
    label: "MCP Tool Safety & Single Canonical API/CLI/SDK Contract",
    source: "Veklom Unified API/CLI/SDK/MCP",
    description:
      "Enforces one canonical schema across REST/WS/CLI/SDK/MCP, strict JSON schemas (additionalProperties: false), separated read/write MCP tools with server-side RBAC (never relying on hints for auth), and CLI --json/--dry-run safety.",
  },
  {
    code: "ZT-13",
    label: "Headless Core, Inspector Onion & RN Hook Integrity",
    source: "Veklom Spatial 3D IDE & RN Craft",
    description:
      "For 3D IDEs, enforces Layer 0/1/2 Inspector Onion disclosure and viewport-decoupled headless core for deterministic replay; for React Native, bans Node buffer imports, legacy RN Animated, and hooks called after conditional returns.",
  },
];

export interface ArtifactStageSpec {
  id: ArtifactStage;
  label: string;
  shortLabel: string;
  description: string;
  reviewerLens: string[];
}

export const ARTIFACT_STAGES: Record<ArtifactStage, ArtifactStageSpec> = {
  "design-spec": {
    id: "design-spec",
    label: "Design Spec (Apex Blueprint)",
    shortLabel: "Design Spec",
    description:
      "Audits high-level product & architectural blueprints before planning: completeness, internal consistency, clarity, scope decomposition, and YAGNI.",
    reviewerLens: [
      "Zero TBD / TODO / ambiguous requirements that could be built two ways",
      "Internal consistency across data models, API contracts, and UI flows",
      "Focused single-plan scope (flags multi-subsystem specs needing decomposition)",
      "YAGNI restraint — every component tied directly to user value",
      "Defense-in-depth boundaries & failure recovery clearly mapped",
    ],
  },
  "implementation-plan": {
    id: "implementation-plan",
    label: "Implementation Plan (Task Breakdown)",
    shortLabel: "Impl Plan",
    description:
      "Audits step-by-step execution plans handed to coding agents/IDEs: exact file paths, Consumes/Produces interfaces, zero placeholders, and bite-sized TDD cycles.",
    reviewerLens: [
      "Exact Create / Modify / Test file paths and verbatim Global Constraints",
      "Explicit Consumes / Produces function & type signatures between tasks",
      "Zero plan failures ('add appropriate error handling', 'similar to Task N')",
      "Bite-sized RED -> Verify RED -> GREEN -> Verify GREEN -> Commit steps",
      "Cross-task type & symbol name consistency verified",
    ],
  },
  "code-implementation": {
    id: "code-implementation",
    label: "Code / Task Diff (Dual-Verdict Review)",
    shortLabel: "Code / Diff",
    description:
      "Dual-verdict review (Spec Compliance + Code Quality): distrusts self-reported claims, catches mock-testing, arbitrary test sleeps, and runtime traps.",
    reviewerLens: [
      "Independent Spec Compliance check (Missing / Extra / Misunderstood)",
      "Do-Not-Trust-the-Report gate: self-rationalizations never downgrade severity",
      "Real behavior tests (zero mock-existence assertions or test-only prod methods)",
      "Condition-based waiting instead of flaky setTimeout/sleep in async tests",
      "Multi-layer Defense-in-Depth validation & fresh test pass evidence",
    ],
  },
  "agent-skill": {
    id: "agent-skill",
    label: "Agent Skill / Blueprint Rulebook",
    shortLabel: "Agent Skill",
    description:
      "Audits reusable AI skills & blueprint rules against Anthropic & Superpowers authoring standards: trigger-only descriptions, progressive disclosure, and pressure resistance.",
    reviewerLens: [
      "YAML frontmatter with third-person trigger-only description (no workflow spoiler)",
      "Concise body (<500 lines) with 1-level-deep references and forward-slash paths",
      "Form matched to failure type (recipe for shaping, prohibition + table for discipline)",
      "Rationalization table & Red Flags closing loopholes under pressure",
      "Concrete evaluation / pressure test scenarios defined before deployment",
    ],
  },
};

export const STACK_PROFILES: Record<
  TargetStack,
  { label: string; summary: string; keyChecks: string[] }
> = {
  "react-native-expo": {
    label: "Expo / React Native",
    summary:
      "Enforces Expo SDK 53+, NativeWind, individual Zustand selectors, Pressable, SafeArea insets, CameraView style prop, and UI error states.",
    keyChecks: [
      "Double quotes on strings; zero broken single-quote apostrophes",
      "Individual Zustand selectors (no object-returning selectors)",
      "Pressable over TouchableOpacity; custom modals over Alert.alert",
      "CameraView styled via inline style prop with absolute overlay",
      "SafeAreaProvider / useSafeAreaInsets + keyboard dismissal",
    ],
  },
  "web-fullstack": {
    label: "Web Full-Stack (React / API)",
    summary:
      "Enforces responsive desktop/mobile architecture, server-side secret isolation, typed API contracts, WCAG 2.1 AA, and zero console-only errors.",
    keyChecks: [
      "Server-side API key isolation (never expose secrets in client bundle)",
      "Explicit loading, empty, validation, and error recovery UI states",
      "Semantic accessible controls, keyboard navigation, and 4.5:1 contrast",
      "Decoupled pure logic with RED-GREEN TDD unit tests",
      "Sub-200ms micro-interactions and 60fps compositor animations",
    ],
  },
  "systems-architecture": {
    label: "Systems & Blueprint Architecture",
    summary:
      "Audits high-level Apex Blueprint specs for end-to-end buildability by any IDE or coding agent: data models, APIs, defense-in-depth, and tests.",
    keyChecks: [
      "Complete data schema, entity relationships, and persistence strategy",
      "Explicit API/OTA contracts, Consumes/Produces interfaces, and retry policy",
      "Defense-in-depth validation (entry, business logic, environment guards)",
      "Full pre-completion verification checklist & acceptance criteria",
      "Zero ambiguous TBD/TODO placeholders or ungrounded assumptions",
    ],
  },
  "veklom-raft-api-mcp": {
    label: "Veklom Raft Slab (API / CLI / SDK / MCP)",
    summary:
      "Enforces the Veklom Raft Slab 4-layer doctrine: deterministic CPU control plane (RBAC, HTTP 423 E-Stop, hash-chained audit ledger), parallel compute plane, zero-mock hardware probes, and unified REST/WS/CLI/SDK/MCP contracts.",
    keyChecks: [
      "Raft Slab separation: immutable store, parallel/GPU compute, deterministic CPU control plane (HTTP 423 E-Stop, AES-256-GCM ledger), thin UI",
      "Single Canonical Contract projected identically across REST, WebSocket, CLI, typed SDKs, and MCP tools",
      "MCP safety: readOnlyHint/destructiveHint declared, additionalProperties: false, server-side OAuth/RBAC (never hint-based auth), human confirmation on destructive ops",
      "CLI ergonomics: deterministic exit codes, --json machine output, --dry-run mutation previews",
      "Zero fabricated telemetry/hardware metrics + full Completion Package (docs/ARCHITECTURE.md + falsification/test proof)",
    ],
  },
  "spatial-kinetic-3d-ide": {
    label: "Veklom Spatial / Kinetic 3D IDE",
    summary:
      "Enforces dual-audience Inspector Onion progressive disclosure (Layer 0 -> 1 -> 2), viewport-decoupled Headless Core for CI/deterministic replay, WebGPU + ECS (SoA), and Deterministic Command Graph ('Git for Sims').",
    keyChecks: [
      "Inspector Onion: Layer 0 plain-English visual affordances -> Layer 1 components -> Layer 2 raw ECS/SoA, WebGPU bind groups, WGSL/TS & CLI/SDK",
      "Headless Core decoupled from 3D viewport for headless CI/CD, unit tests, and deterministic replay/time-travel",
      "Deterministic Command Graph with cryptographic provenance and gate-before-commit falsification checks",
      "Raft Slab integration with strict Front/Back separation and zero mocked GPU/hardware benchmarks",
      "60fps frame pacing, WCAG-accessible shell controls, and full pre-completion verification suite",
    ],
  },
};

export interface RationalizationRule {
  pattern: RegExp;
  category: string;
  realityCounter: string;
}

export const RATIONALIZATION_RULES: RationalizationRule[] = [
  {
    pattern: /\b(should\s+(pass|work)|probably\s+works?|seems\s+to\s+work|looks?\s+good\s+to\s+me)\b/i,
    category: "Unverified Confidence",
    realityCounter:
      "Confidence is not evidence. Run the verification command and cite actual exit code and output before making any pass claim.",
  },
  {
    pattern: /\b(already\s+manually\s+tested|manual\s+test(?:ing)?\s+(?:is\s+)?faster)\b/i,
    category: "Manual-Testing Shortcut",
    realityCounter:
      "Manual testing is ad-hoc, leaves no repeatable record, and misses edge cases under change. Automated tests must verify behavior.",
  },
  {
    pattern: /\b(write\s+tests?\s+(?:later|after)|tests?\s+after\s+achieve|add\s+tests?\s+tomorrow)\b/i,
    category: "Tests-After Fallacy",
    realityCounter:
      "Tests written after implementation pass immediately and prove nothing. Watch the test fail first (RED) before writing production code.",
  },
  {
    pattern: /\b(spirit\s+(?:not|over)\s+(?:the\s+)?letter|being\s+pragmatic\s+not\s+dogmatic|just\s+this\s+once)\b/i,
    category: "Rule-Bending Rationalization",
    realityCounter:
      "Violating the letter of verification and TDD rules violates their spirit. Pragmatic engineering follows repeatable gates.",
  },
  {
    pattern: /\b(quick\s+fix\s+for\s+now|investigate\s+(?:root\s+cause\s+)?later|keep\s+as\s+reference)\b/i,
    category: "Symptom-Patching Shortcut",
    realityCounter:
      "Quick symptom patches mask root causes and multiply debugging time. Trace backward to the original trigger before applying a fix.",
  },
  {
    pattern: /\b(left\s+it\s+per\s+yagni|kept\s+it\s+simple\s+deliberately|too\s+simple\s+to\s+test)\b/i,
    category: "Self-Grading Justification",
    realityCounter:
      "An authoring agent's stated rationale is an unverified claim and never downgrades a finding's severity. Simple code breaks too.",
  },
];
