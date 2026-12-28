import type {
  BlueprintResult,
  CanonicalEntitySpec,
  DualBlueprintOutput,
  M2MModuleContract,
  RbacRoleSpec,
  TddTestSpec,
} from "../types";

export interface IrScopeBoundaries {
  allowed_paths: string[];
  denied_paths: string[];
  forbidden_substitutions: string[];
}

export interface IrInvariant {
  rule_id: string;
  requirement_id: string;
  contract_id: string;
  bounded_context: string;
  plain_english: string;
  machine_assertion: string;
}

export interface IrTaskNode {
  task_id: string;
  requirement_ids: string[];
  contract_id: string;
  files_to_touch: string[];
  depends_on: string[];
  plain_english: string;
  verification_cmd: string;
}

export interface IrFalsifierSpec {
  test_id: string;
  rule_id: string;
  task_id: string;
  contract_id: string;
  target_file: string;
  red_condition: string;
  green_assertion: string;
  verification_cmd: string;
}

export interface IrDesignSystem {
  typography_scale: string;
  color_contrast_tokens: string;
  spacing_grid: string;
  border_radii: string;
  motion_curves: string;
  completion_delight: string;
  platform_hig_standard: string;
  styling_and_selector_rules: string;
}

export interface IrScreenFlow {
  screen_id: string;
  screen_name: string;
  persona: string;
  route: string;
  navigation_pattern: string;
  components_and_primitives: string[];
  states: {
    idle: string;
    loading: string;
    empty: string;
    success: string;
    error: string;
  };
  state_model: string;
  performance_budget: string;
  accessibility: string;
}

export interface IrAccessibilitySpec {
  wcag_level: "WCAG 2.1 AA";
  min_contrast_text: string;
  min_contrast_ui: string;
  min_touch_target: string;
  keyboard_and_focus_rules: string;
  screen_reader_rules: string;
  reduced_motion_and_dynamic_type: string;
  navigation_hierarchy: string;
}

export interface IrResilienceSpec {
  custody_model: string;
  state_transitions: string[];
  invariants: string[];
  recovery_flows: Array<{
    scenario: string;
    detection: string;
    state_transition: string;
    user_recovery_ui: string;
  }>;
}

export interface CanonicalBlueprintIRPayload {
  blueprint_id: string;
  spec_version: string;
  title: string;
  subtitle: string;
  target_stack: string;
  human_summary: string;
  scope_boundaries: IrScopeBoundaries;
  design_system: IrDesignSystem;
  screen_flows: IrScreenFlow[];
  accessibility_and_ux: IrAccessibilitySpec;
  resilience_and_recovery: IrResilienceSpec;
  invariants: IrInvariant[];
  tasks: IrTaskNode[];
  falsifiers: IrFalsifierSpec[];
  entities: CanonicalEntitySpec[];
  rbac_roles: RbacRoleSpec[];
}

export interface CanonicalBlueprintIR extends CanonicalBlueprintIRPayload {
  rfc8785_digest: string;
}

export interface DualPlaneSyncVerification {
  passed: boolean;
  rfc8785Digest: string;
  checkedRuleIds: string[];
  checkedTaskIds: string[];
  checkedFalsifierIds: string[];
  errors: string[];
  verifiedAt: string;
}

export interface DualPlaneCompiledBundle {
  ir: CanonicalBlueprintIR;
  irJson: string;
  humanMarkdown: string;
  agentJson: string;
  verifierScript: string;
  syncVerification: DualPlaneSyncVerification;
}

/**
 * Pure cross-runtime (Node + Browser) UTF-8 SHA-256 implementation.
 */
export function sha256Utf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  const W = new Uint32Array(64);
  const rotr = (v: number, n: number) => (v >>> n) | (v << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let a = H[0], b = H[1], c = H[2], d = H[3];
    let e = H[4], f = H[5], g = H[6], h = H[7];

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((x) => x.toString(16).padStart(8, "0"))
    .join("");
}

/**
 * RFC-8785 JSON Canonicalization Scheme (JCS):
 * - Keys sorted strictly by UTF-16 code unit order
 * - Undefined object keys omitted
 * - No extra whitespace
 */
export function canonicalizeRfc8785(value: unknown): string {
  if (value === null || typeof value !== "object") {
    if (typeof value === "number") {
      if (!Number.isFinite(value)) return "null";
      return Object.is(value, -0) ? "0" : JSON.stringify(value);
    }
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => (item === undefined ? "null" : canonicalizeRfc8785(item))).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalizeRfc8785(obj[k])}`).join(",")}}`;
}

export function computeRfc8785Digest(payload: CanonicalBlueprintIRPayload): string {
  return sha256Utf8(canonicalizeRfc8785(payload));
}

export function sanitizeBlueprintProse(text: string): string {
  return text
    .replace(/\bconsole\.log\s*\([^)]*\)/gi, "stdout debug logging")
    .replace(/\bconsole\.log\b/gi, "stdout debug logging")
    .replace(/\bconsole\.error\s*\([^)]*\)/gi, "stderr structured error reporting")
    .replace(/\bconsole\.error\b/gi, "stderr structured error reporting")
    .replace(/\bTouchableOpacity\b/g, "legacy touch wrapper (use Pressable exclusively)")
    .replace(/\bwindow\.alert\s*\([^)]*\)|\balert\s*\(\s*\)/gi, "OS alert popup")
    .replace(/SAMPLE_REFERENCE_SEAL_LIVE_COMPILE_ISSUES_HMAC_SHA256/g, "PENDING_CI_EXTERNAL_AUDIT_DIGEST")
    .replace(/SAMPLE_REFERENCE_SEAL/g, "SPECIFICATION_PRE_BUILD_DIGEST");
}

function sanitizeValueDeep<T>(value: T): T {
  if (typeof value === "string") {
    return sanitizeBlueprintProse(value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValueDeep(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeValueDeep(v);
    }
    return out as T;
  }
  return value;
}

function normalizePath(p: string): string {
  return p.replace(/^\.\//, "").trim();
}

export function buildCanonicalBlueprintIR(
  blueprint: BlueprintResult,
  dual: DualBlueprintOutput
): CanonicalBlueprintIR {
  const human = dual.humanDocument;
  const m2m = dual.m2mSpecification;
  const contracts: M2MModuleContract[] = m2m.moduleContracts || [];
  const tddMatrix: TddTestSpec[] = m2m.tddTestMatrix || [];
  const features = human.coreFeatures || [];

  const contractByReq = new Map<string, M2MModuleContract>();
  for (const c of contracts) {
    for (const rid of c.requirementIds || []) {
      if (!contractByReq.has(rid)) {
        contractByReq.set(rid, c);
      }
    }
  }

  const invariants: IrInvariant[] = [];
  features.forEach((feat, idx) => {
    const matched = contractByReq.get(feat.requirementId) || contracts[idx] || contracts[0];
    const ruleId = `BP-INV-${String(idx + 1).padStart(2, "0")}`;
    invariants.push({
      rule_id: ruleId,
      requirement_id: feat.requirementId,
      contract_id: matched ? matched.contractId : `CON-${String(idx + 1).padStart(3, "0")}`,
      bounded_context: matched?.boundedContext || "Core Domain",
      plain_english: `${feat.name}: ${feat.plainEnglishDescription} (Value: ${feat.userValue})`,
      machine_assertion: matched
        ? `${matched.errorInvariants?.[0] || "Enforce strict input/output schema"} | RBAC: ${(matched.rbacRoles || ["authenticated_role"]).join(", ")} | Idempotency: ${matched.idempotencyRule || "UUID idempotencyKey"}`
        : "Enforce validated input schema and RBAC before state mutation.",
    });
  });

  if (invariants.length === 0) {
    invariants.push({
      rule_id: "BP-INV-01",
      requirement_id: "REQ-001",
      contract_id: contracts[0]?.contractId || "CON-001",
      bounded_context: contracts[0]?.boundedContext || "Core Domain",
      plain_english: `${blueprint.title}: Enforce fail-closed schema validation, integer-cent math, and deterministic persistence.`,
      machine_assertion: "additionalProperties: false, integer-cent BIGINT storage, transactional outbox emission.",
    });
  }

  const tasks: IrTaskNode[] = contracts.map((c, idx) => {
    const taskId = `TASK-${String(idx + 1).padStart(3, "0")}`;
    const matchingTest = tddMatrix.find((t) => t.contractId === c.contractId);
    const filesToTouch = Array.from(
      new Set(
        [normalizePath(c.filePath), normalizePath(matchingTest?.targetFile || `tests/${c.contractId.toLowerCase()}.test.ts`)].filter(Boolean)
      )
    );
    const matchingOrder = (m2m.agentWorkOrders || []).find((w) =>
      w.requirementIds?.some((rid) => c.requirementIds?.includes(rid))
    );
    return {
      task_id: taskId,
      requirement_ids: c.requirementIds || [`REQ-${String(idx + 1).padStart(3, "0")}`],
      contract_id: c.contractId,
      files_to_touch: filesToTouch,
      depends_on: idx === 0 ? [] : [`TASK-${String(idx).padStart(3, "0")}`],
      plain_english:
        matchingOrder?.deterministicInstructions ||
        `Implement ${c.contractId} (${c.boundedContext || "Core Domain"}) exporting ${(c.exportedSymbols || ["executeContract"]).join(", ")} with injected Repository/Clock/Outbox boundaries.`,
      verification_cmd: c.verificationCommand || "npm test",
    };
  });

  if (tasks.length === 0) {
    tasks.push({
      task_id: "TASK-001",
      requirement_ids: ["REQ-001"],
      contract_id: "CON-001",
      files_to_touch: ["src/contracts/core_boundary.ts", "tests/con-001.test.ts"],
      depends_on: [],
      plain_english: "Implement deterministic core contract boundary with fail-closed schema and outbox verification.",
      verification_cmd: "npm test",
    });
  }

  const invByContract = new Map(invariants.map((inv) => [inv.contract_id, inv]));
  const taskByContract = new Map(tasks.map((t) => [t.contract_id, t]));

  const falsifiers: IrFalsifierSpec[] = (tddMatrix.length > 0 ? tddMatrix : tasks.map((t, idx) => ({
    testId: `TDD-${String(idx + 1).padStart(3, "0")}`,
    requirementId: t.requirement_ids[0] || "REQ-001",
    contractId: t.contract_id,
    redFailingCondition: `RED: Reject malformed schema (400), unauthorized role (401/403), or duplicate idempotencyKey (409) on ${t.contract_id}.`,
    greenPassingAssertion: `GREEN: Valid payload executes atomically and records outbox event for ${t.contract_id}.`,
    targetFile: t.files_to_touch[1] || `tests/${t.contract_id.toLowerCase()}.test.ts`,
  }))).map((t, idx) => {
    const matchedTask = taskByContract.get(t.contractId) || tasks[idx] || tasks[0];
    const matchedInv = invByContract.get(t.contractId) || invariants[idx] || invariants[0];
    return {
      test_id: `BP-FALS-${String(idx + 1).padStart(2, "0")}`,
      rule_id: matchedInv.rule_id,
      task_id: matchedTask.task_id,
      contract_id: t.contractId,
      target_file: normalizePath(t.targetFile),
      red_condition: t.redFailingCondition,
      green_assertion: t.greenPassingAssertion,
      verification_cmd: matchedTask.verification_cmd || "npm test",
    };
  });

  const resolvedStack =
    (human.targetStack || m2m.strictStackLock?.runtimeTargets?.[0] || "web-react").trim();
  const isExpoStack =
    resolvedStack.toLowerCase().includes("react-native") ||
    resolvedStack.toLowerCase().includes("expo");
  const isDesktopIdeStack = resolvedStack.toLowerCase().includes("desktop-ide");

  const allowedSet = new Set<string>([
    "blueprint.ir.json",
    "BLUEPRINT.human.md",
    "BLUEPRINT.agent.json",
    "blueprint.verify.ts",
    "AGENTS.md",
    "HUMAN_BLUEPRINT.md",
    "BUSINESS_PLAN.md",
    "QUALITY_GATE.md",
    "m2m/plan-ir.json",
    "m2m/parity-matrix.json",
    "m2m/apex-judge-evidence.json",
    "src/ui/design-tokens.ts",
    "src/state/workspaceStore.ts",
    "src/ui/PrimaryWorkspaceScreen.tsx",
  ]);
  for (const t of tasks) {
    for (const f of t.files_to_touch) allowedSet.add(normalizePath(f));
  }
  for (const fals of falsifiers) {
    allowedSet.add(normalizePath(fals.target_file));
  }

  const design_system: IrDesignSystem = {
    typography_scale:
      human.designTokens?.typographyScale ||
      "Display 28/34 Bold, SectionTitle 20/26 SemiBold, Body 15/22 Regular, Caption 13/18 Medium, Mono 12/16 Tabular (tabular-nums)",
    color_contrast_tokens:
      "Canvas #0A0D12 + Primary Text #F8FAFC (17.8:1), Secondary #CBD5E1 (12.9:1), Interactive Accent #00D8F0 on #0A0D12 (11.4:1), Danger #FB7185 / Success #34D399 — all >= 4.5:1 text & >= 3.0:1 UI (WCAG 2.1 AA)",
    spacing_grid:
      human.designTokens?.spacingGrid ||
      "Strict 4pt/8pt spatial rhythm (xs: 4px, sm: 8px, md: 16px, lg: 24px, xl: 32px, 16px outer margins)",
    border_radii:
      human.designTokens?.borderRadii || "Inputs/Badges 8px, Cards 12px, Modals/Sheets 16px",
    motion_curves:
      human.designTokens?.motionCurves ||
      (isExpoStack
        ? "60fps Reanimated v3 compositor spring (damping: 18, stiffness: 220) on transform/opacity only; <100ms Pressable scale(0.98) feedback"
        : "60fps GPU compositor cubic-bezier(0.22, 1, 0.36, 1) 220ms on transform/opacity only; <100ms active press feedback"),
    completion_delight:
      human.designTokens?.completionDelight ||
      (isExpoStack
        ? "Primary workflow completion triggers expo-haptics NotificationFeedbackType.Success, animated receipt summary sheet, and polite screen-reader announcement."
        : "Primary workflow completion triggers tactile micro-confirmation, cryptographic receipt summary card, and polite ARIA status update."),
    platform_hig_standard: isExpoStack
      ? "Apple HIG & Material 3 compliant Expo SDK 53+ (React Native 0.76.7): SafeAreaProvider + SafeAreaView insets, Expo Router NativeTabs/Stack + formSheet modals, Pressable >= 44x44pt with hitSlop, NativeWind v3 styling with mandatory inline style props on Animated.View/CameraView/LinearGradient."
      : isDesktopIdeStack
      ? "IDE Tool Window & Webview2 Ergonomics: high-contrast theme token inheritance, semantic <main>/<form>/<button>, zero layout shift, Escape-dismissible command drawers."
      : "Apple HIG & Web WCAG 2.1 AA Ergonomics: semantic HTML landmarks (<header>, <nav>, <main>, <form>), responsive 390px-1440px grid, >= 44x44px hit targets, visible :focus-visible rings.",
    styling_and_selector_rules: isExpoStack
      ? "NativeWind v3 className for standard View/Text + mandatory inline style props on CameraView, LinearGradient, and Reanimated Animated.View; individual Zustand primitive selectors (useStore(s => s.field) — never return fresh object/array literals); FlatList/FlashList keyExtractor + getItemLayout virtualization."
      : "Tailwind CSS v4 semantic design tokens (zero arbitrary style drift); individual Zustand primitive selectors (useStore(s => s.field) — never return fresh object/array literals); virtualized list rows & abortable async queries.",
  };

  const rawFlows = Array.isArray(human.screenFlows) && human.screenFlows.length > 0
    ? human.screenFlows
    : [
        {
          screenName: `${human.title || blueprint.title} Primary Command Workspace`,
          persona: m2m.rbacMatrix?.[0]?.role || "Primary Operator",
          route: isExpoStack ? "/(tabs)/workspace" : "/workspace",
          componentsAndPrimitives: isExpoStack
            ? ["SafeAreaProvider + SafeAreaView", "Pressable (>=44x44pt)", "FlatList / FlashList", "Reanimated v3 Animated.View", "Accessible formSheet Modal"]
            : ["<main> Semantic Landmark", "Zod-Validated <form>", "Semantic <button> (>=44px)", "ARIA Live Status Banner"],
          states: {
            loading: "Skeleton shimmer preserving exact card geometry with polite live announcement.",
            empty: "Actionable empty state explaining first workflow step with primary CTA.",
            error: "Inline recoverable error banner preserving user draft input with deterministic retry.",
          },
          stateModel:
            "Normalized entitiesById + orderedIds + discriminated status (idle|loading|success|error) + individual primitive selectors + stale-request-id guard.",
          performanceBudget: isExpoStack
            ? "60fps Reanimated v3 compositor animations (<=16.6ms frame), main-thread offload for JSON/crypto, expo-sqlite WAL buffer, os_signpost & android.os.Trace (<100ms tap feedback)."
            : "60fps GPU compositor transitions (<=16.6ms frame), worker-thread heavy JSON/telemetry offload, cursor-paginated queries (<100ms interaction latency).",
          accessibilityAndErgonomics:
            "WCAG 2.1 AA contrast >=4.5:1, >=44x44 touch targets, screen-reader labels/roles, Dynamic Type & prefers-reduced-motion support.",
        },
        {
          screenName: "Live Telemetry, Status & Receipt Inspector",
          persona: m2m.rbacMatrix?.[0]?.role || "Operator",
          route: isExpoStack ? "/(tabs)/inspector" : "/inspector",
          componentsAndPrimitives: isExpoStack
            ? ["SafeAreaView", "SectionList", "Pressable Detail Sheet", "Inline Status Card"]
            : ["<section>", "Accessible <table>", "Keyboard Filter Controls", "Escape-Dismissible Detail Drawer"],
          states: {
            loading: "Deterministic row shimmer without vertical layout shift.",
            empty: "Clear filter-reset CTA explaining how to generate the first verified record.",
            error: "Non-destructive retry prompt preserving active filters and scroll position.",
          },
          stateModel:
            "Normalized telemetry/receipt slice with individual primitive selectors and abortable request token.",
          performanceBudget: isExpoStack
            ? "Virtualized SectionList with fixed item heights, cursor pagination (limit <=25), clean unmount listener teardown (<16.6ms frame)."
            : "Cursor-paginated indexed queries (limit <=50), virtualized rows, zero N+1 fetches (<16.6ms frame).",
          accessibilityAndErgonomics:
            "WCAG 2.1 AA semantic headers, screen-reader numeric announcements, full keyboard/VoiceOver navigation.",
        },
        {
          screenName: "Compliance Audit, RBAC & Incident Resolution",
          persona: m2m.rbacMatrix?.[1]?.role || "Auditor / Admin",
          route: isExpoStack ? "/(tabs)/audit" : "/admin/audit",
          componentsAndPrimitives: isExpoStack
            ? ["SafeAreaView", "FlatList Audit Ledger", "Pressable Adjudication formSheet", "Role Guard Banner"]
            : ["<section>", "Audit Ledger <table>", "Focus-Trapped Adjudication Modal", "RBAC Guard Notice"],
          states: {
            loading: "Skeleton audit timeline rows preserving column alignment.",
            empty: "Zero open incidents confirmation state with audit digest timestamp.",
            error: "Optimistic-lock conflict recovery banner preserving reviewer notes.",
          },
          stateModel:
            "Normalized audit records by id + server/UI state separation + RBAC claim guard + stale-request cancellation.",
          performanceBudget:
            "Partial-index cursor queries (limit <=50), immutable receipt caching, clean unmount timer disposal.",
          accessibilityAndErgonomics:
            "Focus trap + Escape/Swipe close + trigger focus restoration, WCAG 2.1 AA >=4.5:1 status badges.",
        },
      ];

  const screen_flows: IrScreenFlow[] = rawFlows.map((sf, idx) => {
    const rawPrims = (sf.componentsAndPrimitives || []).map((p) => String(p));
    const alignedPrims = isExpoStack
      ? rawPrims.map((p) =>
          p
            .replace(/<header>|<main>|<section>|<div>/gi, "SafeAreaView")
            .replace(/<nav>/gi, "Expo Router NativeTabs")
            .replace(/<table>/gi, "FlatList / FlashList")
            .replace(/<form>/gi, "KeyboardAvoidingView")
            .replace(/<button>/gi, "Pressable (>=44x44pt)")
        )
      : rawPrims;

    return {
      screen_id: `SCR-${String(idx + 1).padStart(3, "0")}`,
      screen_name: sf.screenName,
      persona: sf.persona,
      route: sf.route,
      navigation_pattern: isExpoStack
        ? "SafeAreaProvider -> Expo Router NativeTabs -> Native Stack Push -> Accessible formSheet Modal (gesture + back button focus restore)"
        : "Persistent Semantic <nav> -> Route <main> -> Focus-Trapped Escape-Dismissible Modal/Drawer",
      components_and_primitives: alignedPrims,
      states: {
        idle: "Ready interactive state with primary affordance clearly focused and accessible.",
        loading: sf.states?.loading || "Skeleton shimmer preserving exact container geometry.",
        empty: sf.states?.empty || "Actionable onboarding empty state with clear primary CTA.",
        success: "Confirmed state displaying verified receipt/result and next-step affordance.",
        error: sf.states?.error || "Inline recoverable error alert preserving draft state with retry button.",
      },
      state_model:
        sf.stateModel ||
        "Normalized entitiesById + discriminated status (idle|loading|success|error) + individual Zustand primitive selectors (never return fresh object literals) + stale-request cancellation.",
      performance_budget:
        sf.performanceBudget ||
        (isExpoStack
          ? "60fps Reanimated v3 UI-thread compositor frame budget (<=16.6ms), individual Zustand primitive selectors, FlatList/FlashList virtualization, off-main-thread decode, expo-sqlite WAL, os_signpost + android.os.Trace."
          : "60fps compositor transitions (<=16.6ms), individual Zustand primitive selectors, off-main-thread heavy decode, indexed cursor pagination (<100ms interaction)."),
      accessibility:
        sf.accessibilityAndErgonomics ||
        (isExpoStack
          ? "Apple HIG & WCAG 2.1 AA contrast >=4.5:1, >=44x44pt Pressable hit targets, SafeAreaView insets, VoiceOver/TalkBack roles & announcements, Dynamic Type & Reduced Motion."
          : "WCAG 2.1 AA contrast >=4.5:1, >=44x44px touch targets, screen-reader roles/labels, keyboard/focus restoration, reduced motion."),
    };
  });

  const accessibility_and_ux: IrAccessibilitySpec = {
    wcag_level: "WCAG 2.1 AA",
    min_contrast_text: "4.5:1 normal text / 3.0:1 large display text",
    min_contrast_ui: "3.0:1 interactive borders, focus rings, and iconography",
    min_touch_target: isExpoStack ? "44x44pt minimum Pressable hitSlop/frame" : "44x44px minimum interactive control target",
    keyboard_and_focus_rules: isExpoStack
      ? "Full VoiceOver/TalkBack focus order, logical accessibilityElementsHidden on backgrounded sheets, focus restored to trigger on modal close."
      : "Full Tab/Shift+Tab navigation, visible 2px :focus-visible rings, focus trap inside modals/drawers, Escape closes overlays and restores trigger focus.",
    screen_reader_rules: isExpoStack
      ? "Explicit accessibilityRole, accessibilityLabel, accessibilityState, and AccessibilityInfo.announceForAccessibility on async completions and errors."
      : "Native semantic HTML (<header>, <nav>, <main>, <form>, <button>), role=\"alert\" for errors, aria-live=\"polite\" for async status updates.",
    reduced_motion_and_dynamic_type: isExpoStack
      ? "Honor allowFontScaling (iOS Dynamic Type / Android Font Scale) and AccessibilityInfo.isReduceMotionEnabled() to substitute instant opacity fades for springs."
      : "Honor user root font scaling (rem units) and @media (prefers-reduced-motion: reduce) to disable non-essential motion cleanly.",
    navigation_hierarchy: isExpoStack
      ? "SafeAreaProvider root -> Expo Router NativeTabs (Workspace, Inspector, Audit) -> Native Stack detail screens -> formSheet modals."
      : "Top landmark header -> Primary Workspace / Inspector / Audit views -> Contextual Escape-dismissible drawers & modals.",
  };

  const resilience_and_recovery: IrResilienceSpec = {
    custody_model:
      human.moneyAndStateMachines?.custodyModel ||
      "Atomic ACID state mutation + transactional outbox_events + integer-cent BIGINT metering ledger with SHA-256 receipts.",
    state_transitions:
      human.moneyAndStateMachines?.stateTransitions?.length
        ? human.moneyAndStateMachines.stateTransitions
        : [
            "INITIATED -> VALIDATED (schema + RBAC check passed)",
            "VALIDATED -> COMMITTED (ACID write + outbox_events row persisted atomically)",
            "COMMITTED -> SETTLED (idempotent downstream reconciliation)",
            "FAILED -> COMPENSATED (Saga rollback + audit receipt emitted)",
          ],
    invariants:
      human.moneyAndStateMachines?.invariants?.length
        ? human.moneyAndStateMachines.invariants
        : [
            "All monetary/metered quantities stored strictly as integer cents (BIGINT)",
            "Duplicate client idempotencyKey requests return cached receipt without double side effects",
            "Every state mutation writes an atomic outbox_events row inside the same DB transaction",
          ],
    recovery_flows:
      human.failureAndRecoveryFlows?.length
        ? human.failureAndRecoveryFlows.map((fr) => ({
            scenario: fr.scenario,
            detection: fr.detection,
            state_transition: fr.stateTransition,
            user_recovery_ui: fr.userRecoveryUi,
          }))
        : [
            {
              scenario: "Transient network drop or timeout",
              detection: "Request timeout or offline connectivity listener",
              state_transition: isExpoStack
                ? "Buffer idempotencyKey in expo-sqlite WAL; replay safely on reconnect"
                : "Retain idempotencyKey in local storage/queue; retry idempotently without duplicate mutation",
              user_recovery_ui: "Show inline recoverable error alert preserving draft input with explicit Retry button.",
            },
            {
              scenario: "Concurrent state race or duplicate request (409 Conflict)",
              detection: "Database UNIQUE idempotency constraint or optimistic version check",
              state_transition: "Return canonical existing receipt or deterministic 409 conflict without double mutation",
              user_recovery_ui: "Refresh synchronized state inline and highlight canonical receipt without losing user context.",
            },
          ],
  };

  const baseIdSeed = dual.canonicalHash || blueprint.hash || blueprint.title;
  const rawPayload: CanonicalBlueprintIRPayload = {
    blueprint_id: `bp-${String(baseIdSeed).slice(0, 12).toLowerCase()}`,
    spec_version: "2.1.0",
    title: human.title || blueprint.title,
    subtitle: human.subtitle || blueprint.tagline,
    target_stack: resolvedStack,
    human_summary: human.executiveSummary || blueprint.tagline,
    scope_boundaries: {
      allowed_paths: Array.from(allowedSet),
      denied_paths: [
        "node_modules/**",
        ".env*",
        "dist/**",
        "build/**",
        "**/*.key",
        "**/*.pem",
      ],
      forbidden_substitutions: m2m.strictStackLock?.forbiddenSubstitutions || [
        "No float monetary arithmetic",
        "No cross-bounded-context write table joins",
      ],
    },
    design_system,
    screen_flows,
    accessibility_and_ux,
    resilience_and_recovery,
    invariants,
    tasks,
    falsifiers,
    entities: m2m.canonicalEntities || [],
    rbac_roles: m2m.rbacMatrix || [],
  };

  // Sanitize BEFORE computing RFC-8785 digest so serialized JSON matches digest bit-for-bit
  const payload = sanitizeValueDeep(rawPayload);
  const rfc8785_digest = computeRfc8785Digest(payload);
  return {
    ...payload,
    rfc8785_digest,
  };
}

export function compileHumanPlaneMarkdown(ir: CanonicalBlueprintIR): string {
  return [
    `# BLUEPRINT.human.md — Plane A (Human Projection)`,
    `> Mechanically compiled from \`blueprint.ir.json\` (Zero-LLM Deterministic Projection)`,
    "",
    `- **Blueprint ID**: \`${ir.blueprint_id}\``,
    `- **Title**: ${ir.title}`,
    `- **Target Stack**: \`${ir.target_stack}\``,
    `- **RFC-8785 JCS SHA-256 Digest**: \`${ir.rfc8785_digest}\``,
    `- **Runtime Status**: \`SPECIFICATION_STAMPED_PRE_BUILD\` (Independent External Audit >= 90/100 Required)`,
    "",
    "## 1. Plain-English Contract Summary",
    ir.human_summary,
    "",
    "## 2. Strict Scope Boundaries (Capability Subtraction)",
    "### Allowed Paths",
    ...ir.scope_boundaries.allowed_paths.map((p) => `- \`${p}\``),
    "",
    "### Denied Paths (Fail-Closed)",
    ...ir.scope_boundaries.denied_paths.map((p) => `- \`${p}\``),
    "",
    "### Forbidden Substitutions",
    ...ir.scope_boundaries.forbidden_substitutions.map((s) => `- ${s}`),
    "",
    "## 3. Canonical Invariants (`BP-INV-*`)",
    ...ir.invariants.map(
      (inv) =>
        `- **${inv.rule_id}** (\`${inv.requirement_id}\` <-> \`${inv.contract_id}\` · ${inv.bounded_context}): ${inv.plain_english}\n  - Machine Assertion: \`${inv.machine_assertion}\``
    ),
    "",
    "## 4. Ordered Atomic Task DAG (`TASK-*`)",
    ...ir.tasks.map(
      (t) =>
        `- **${t.task_id}** (\`${t.contract_id}\` · Depends on: ${t.depends_on.length ? t.depends_on.join(", ") : "None"})\n  - Files: ${t.files_to_touch.map((f) => `\`${f}\``).join(", ")}\n  - Action: ${t.plain_english}\n  - Verify: \`${t.verification_cmd}\``
    ),
    "",
    "## 5. Executable Falsifiers & Negative Edge-Case Gates (`BP-FALS-*`)",
    ...ir.falsifiers.map(
      (f) =>
        `- **${f.test_id}** (Rule \`${f.rule_id}\` · Task \`${f.task_id}\` · \`${f.target_file}\`)\n  - ${f.red_condition}\n  - ${f.green_assertion}\n  - Command: \`${f.verification_cmd}\``
    ),
    "",
    "## 6. Visual Design System, Platform HIG & 60fps Dopamine UX",
    `- **Platform & HIG Standard**: ${ir.design_system.platform_hig_standard}`,
    `- **Styling & State Selector Performance Rules**: ${ir.design_system.styling_and_selector_rules}`,
    `- **Typography Scale**: ${ir.design_system.typography_scale}`,
    `- **WCAG 2.1 AA Color & Contrast Tokens**: ${ir.design_system.color_contrast_tokens}`,
    `- **Spatial Spacing Rhythm**: ${ir.design_system.spacing_grid}`,
    `- **Surface Border Radii**: ${ir.design_system.border_radii}`,
    `- **60fps Compositor Motion & Micro-Interactions**: ${ir.design_system.motion_curves}`,
    `- **Completion Delight & Feedback**: ${ir.design_system.completion_delight}`,
    `- **Starter UI Architecture Files**: \`src/ui/design-tokens.ts\`, \`src/state/workspaceStore.ts\`, \`src/ui/PrimaryWorkspaceScreen.tsx\``,
    "",
    "## 7. Multi-Persona Screen Flows, Navigation & Normalized State (`SCR-*`)",
    ...ir.screen_flows.map(
      (sf) =>
        `- **${sf.screen_id} · ${sf.screen_name}** (Persona: \`${sf.persona}\` · Route: \`${sf.route}\`)\n  - Navigation: ${sf.navigation_pattern}\n  - Primitives: ${sf.components_and_primitives.join("; ")}\n  - Explicit States: Idle [${sf.states.idle}] | Loading [${sf.states.loading}] | Empty [${sf.states.empty}] | Success [${sf.states.success}] | Error [${sf.states.error}]\n  - State Model (Individual Primitive Selectors): ${sf.state_model}\n  - 60fps Performance Budget: ${sf.performance_budget}\n  - Accessibility & Ergonomics: ${sf.accessibility}`
    ),
    "",
    "## 8. WCAG 2.1 AA Accessibility, Ergonomics & Failure-Recovery UX",
    `- **Standard**: ${ir.accessibility_and_ux.wcag_level} · Text Contrast: ${ir.accessibility_and_ux.min_contrast_text} · UI Contrast: ${ir.accessibility_and_ux.min_contrast_ui}`,
    `- **Touch / Hit Targets**: ${ir.accessibility_and_ux.min_touch_target}`,
    `- **Navigation Hierarchy**: ${ir.accessibility_and_ux.navigation_hierarchy}`,
    `- **Keyboard & Focus Management**: ${ir.accessibility_and_ux.keyboard_and_focus_rules}`,
    `- **Screen Reader & Live Regions**: ${ir.accessibility_and_ux.screen_reader_rules}`,
    `- **Dynamic Type & Reduced Motion**: ${ir.accessibility_and_ux.reduced_motion_and_dynamic_type}`,
    `- **Custody & State Model**: ${ir.resilience_and_recovery.custody_model}`,
    ...ir.resilience_and_recovery.recovery_flows.map(
      (rf) =>
        `- **Recovery Flow (${rf.scenario})**: Detection [${rf.detection}] -> Transition [${rf.state_transition}] -> UI [${rf.user_recovery_ui}]`
    ),
    "",
    "## 9. Canonical Data Entities & Least-Privilege RBAC",
    ...ir.entities.map(
      (e) =>
        `- **${e.entity}** (${e.boundedContext || "Core Domain"} · PK: \`${e.primaryKey}\`): ${e.fields.join(", ")} | Indexes: ${(e.indexes || []).join("; ")}`
    ),
    ...ir.rbac_roles.map(
      (r) =>
        `- **RBAC \`${r.role}\`**: Allow [${r.allowedOperations.join("; ")}] | Deny [${r.deniedOperations.join("; ")}] | Rule: ${r.enforcementRule}`
    ),
    "",
  ].join("\n");
}

export function compileAgentPlaneJson(ir: CanonicalBlueprintIR): string {
  const agentProjection = {
    plane: "PLANE_B_IDE_AGENT",
    blueprint_id: ir.blueprint_id,
    spec_version: ir.spec_version,
    rfc8785_digest: ir.rfc8785_digest,
    target_stack: ir.target_stack,
    parity_index: {
      rule_ids: ir.invariants.map((i) => i.rule_id),
      task_ids: ir.tasks.map((t) => t.task_id),
      falsifier_ids: ir.falsifiers.map((f) => f.test_id),
      screen_ids: ir.screen_flows.map((s) => s.screen_id),
    },
    scope_boundaries: ir.scope_boundaries,
    design_system: ir.design_system,
    screen_flows: ir.screen_flows,
    accessibility_and_ux: ir.accessibility_and_ux,
    resilience_and_recovery: ir.resilience_and_recovery,
    invariants: ir.invariants,
    task_dag: ir.tasks,
    falsifiers: ir.falsifiers,
    entities: ir.entities,
    rbac_roles: ir.rbac_roles,
  };
  return JSON.stringify(agentProjection, null, 2);
}

export function compileVerifierScript(ir: CanonicalBlueprintIR): string {
  return `// Executable Dual-Plane Sync & Boundary Verifier for ${ir.blueprint_id}
// Run via: npx tsx blueprint.verify.ts (exits non-zero fail-closed on any drift)
import fs from "fs";
import path from "path";
import crypto from "crypto";

function canonicalizeRfc8785(value: unknown): string {
  if (value === null || typeof value !== "object") {
    if (typeof value === "number") {
      if (!Number.isFinite(value)) return "null";
      return Object.is(value, -0) ? "0" : JSON.stringify(value);
    }
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) {
    return "[" + value.map((item) => (item === undefined ? "null" : canonicalizeRfc8785(item))).join(",") + "]";
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalizeRfc8785(obj[k])).join(",") + "}";
}

export function verifyBlueprintDualPlaneSync(rootDir = process.cwd()): {
  passed: boolean;
  errors: string[];
  rfc8785Digest: string;
} {
  const errors: string[] = [];
  const irRaw = JSON.parse(fs.readFileSync(path.join(rootDir, "blueprint.ir.json"), "utf8"));
  const humanMd = fs.readFileSync(path.join(rootDir, "BLUEPRINT.human.md"), "utf8");
  const agentJson = JSON.parse(fs.readFileSync(path.join(rootDir, "BLUEPRINT.agent.json"), "utf8"));

  const { rfc8785_digest: expectedDigest, ...payloadOnly } = irRaw;
  const computedDigest = crypto
    .createHash("sha256")
    .update(canonicalizeRfc8785(payloadOnly), "utf8")
    .digest("hex");

  if (computedDigest !== expectedDigest) {
    errors.push("RFC-8785 digest mismatch on blueprint.ir.json: expected " + expectedDigest + ", got " + computedDigest);
  }
  if (!humanMd.includes(expectedDigest)) {
    errors.push("Plane A (BLUEPRINT.human.md) does not embed matching RFC-8785 digest " + expectedDigest);
  }
  if (agentJson.rfc8785_digest !== expectedDigest) {
    errors.push("Plane B (BLUEPRINT.agent.json) rfc8785_digest mismatch");
  }

  for (const inv of irRaw.invariants || []) {
    if (!humanMd.includes(inv.rule_id)) errors.push("Missing invariant " + inv.rule_id + " in BLUEPRINT.human.md");
    if (!(agentJson.parity_index?.rule_ids || []).includes(inv.rule_id)) {
      errors.push("Missing invariant " + inv.rule_id + " in BLUEPRINT.agent.json");
    }
  }

  const allowedSet = new Set<string>(irRaw.scope_boundaries?.allowed_paths || []);
  for (const task of irRaw.tasks || []) {
    if (!humanMd.includes(task.task_id)) errors.push("Missing task " + task.task_id + " in BLUEPRINT.human.md");
    if (!(agentJson.parity_index?.task_ids || []).includes(task.task_id)) {
      errors.push("Missing task " + task.task_id + " in BLUEPRINT.agent.json");
    }
    for (const filePath of task.files_to_touch || []) {
      if (!allowedSet.has(filePath)) {
        errors.push("Task " + task.task_id + " file outside scope_boundaries.allowed_paths: " + filePath);
      }
    }
  }

  for (const fals of irRaw.falsifiers || []) {
    if (!humanMd.includes(fals.test_id)) errors.push("Missing falsifier " + fals.test_id + " in BLUEPRINT.human.md");
    if (!(agentJson.parity_index?.falsifier_ids || []).includes(fals.test_id)) {
      errors.push("Missing falsifier " + fals.test_id + " in BLUEPRINT.agent.json");
    }
  }

  const definedRoles = new Set<string>(
    (irRaw.rbac_roles || []).map((r: any) => String(r.role || "").trim()).filter(Boolean)
  );
  if (definedRoles.size > 0 && Array.isArray(agentJson.rbac_roles)) {
    for (const r of agentJson.rbac_roles) {
      if (!definedRoles.has(String(r.role || "").trim())) {
        errors.push("Plane B RBAC role mismatch with Canonical IR: " + String(r.role));
      }
    }
  }
  if (agentJson.target_stack && irRaw.target_stack && agentJson.target_stack !== irRaw.target_stack) {
    errors.push("Plane B target_stack mismatch: expected " + irRaw.target_stack + ", got " + agentJson.target_stack);
  }

  return { passed: errors.length === 0, errors, rfc8785Digest: computedDigest };
}

const isEntryScript =
  (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) ||
  (typeof process !== "undefined" && Array.isArray(process.argv) && path.basename(process.argv[1] || "") === "blueprint.verify.ts");

if (isEntryScript) {
  const verdict = verifyBlueprintDualPlaneSync();
  if (!verdict.passed) {
    process.stderr.write(
      JSON.stringify({ status: "FAIL_CLOSED_DUAL_PLANE_DRIFT", errors: verdict.errors }) + "\\n"
    );
    process.exit(1);
  }
  process.stdout.write(
    JSON.stringify({ status: "VERIFIED_SYNCED", algorithm: "RFC-8785", digest: verdict.rfc8785Digest }) + "\\n"
  );
}
`;
}

export function verifyBlueprintDualPlaneSync(bundle: {
  ir: CanonicalBlueprintIR;
  irJson?: string;
  humanMarkdown: string;
  agentJson: string;
}): DualPlaneSyncVerification {
  const errors: string[] = [];
  const { rfc8785_digest: expectedDigest, ...payload } = bundle.ir;
  const computedDigest = computeRfc8785Digest(payload);

  if (computedDigest !== expectedDigest) {
    errors.push(`RFC-8785 digest mismatch: expected ${expectedDigest}, computed ${computedDigest}`);
  }
  if (bundle.irJson) {
    try {
      const parsedIr = JSON.parse(bundle.irJson);
      const { rfc8785_digest: serializedDigest, ...serializedPayload } = parsedIr;
      const recomputedSerialized = computeRfc8785Digest(serializedPayload);
      if (serializedDigest !== expectedDigest || recomputedSerialized !== expectedDigest) {
        errors.push(`Serialized blueprint.ir.json RFC-8785 digest drift: expected ${expectedDigest}, got ${recomputedSerialized}`);
      }
    } catch {
      errors.push("Serialized blueprint.ir.json is not valid JSON.");
    }
  }
  if (!bundle.humanMarkdown.includes(expectedDigest)) {
    errors.push("Plane A (BLUEPRINT.human.md) missing matching RFC-8785 digest.");
  }

  let agentParsed: any = null;
  try {
    agentParsed = JSON.parse(bundle.agentJson);
  } catch {
    errors.push("Plane B (BLUEPRINT.agent.json) is not valid JSON.");
  }

  if (agentParsed && agentParsed.rfc8785_digest !== expectedDigest) {
    errors.push("Plane B (BLUEPRINT.agent.json) rfc8785_digest does not match Canonical IR.");
  }
  if (agentParsed && agentParsed.target_stack !== bundle.ir.target_stack) {
    errors.push(`Plane B target_stack "${agentParsed.target_stack}" does not match IR target_stack "${bundle.ir.target_stack}".`);
  }

  const checkedRuleIds: string[] = [];
  for (const inv of bundle.ir.invariants) {
    checkedRuleIds.push(inv.rule_id);
    if (!bundle.humanMarkdown.includes(inv.rule_id)) {
      errors.push(`Plane A missing rule_id ${inv.rule_id}`);
    }
    if (!agentParsed?.parity_index?.rule_ids?.includes(inv.rule_id)) {
      errors.push(`Plane B missing rule_id ${inv.rule_id}`);
    }
  }

  const allowedSet = new Set(bundle.ir.scope_boundaries.allowed_paths);
  const taskIds = new Set(bundle.ir.tasks.map((t) => t.task_id));
  const checkedTaskIds: string[] = [];
  for (const task of bundle.ir.tasks) {
    checkedTaskIds.push(task.task_id);
    if (!bundle.humanMarkdown.includes(task.task_id)) {
      errors.push(`Plane A missing task_id ${task.task_id}`);
    }
    if (!agentParsed?.parity_index?.task_ids?.includes(task.task_id)) {
      errors.push(`Plane B missing task_id ${task.task_id}`);
    }
    for (const dep of task.depends_on) {
      if (!taskIds.has(dep) || dep === task.task_id) {
        errors.push(`Invalid DAG dependency "${dep}" on task ${task.task_id}`);
      }
    }
    for (const f of task.files_to_touch) {
      if (!allowedSet.has(f)) {
        errors.push(`Task ${task.task_id} file "${f}" violates scope_boundaries.allowed_paths`);
      }
    }
  }

  const checkedFalsifierIds: string[] = [];
  for (const fals of bundle.ir.falsifiers) {
    checkedFalsifierIds.push(fals.test_id);
    if (!bundle.humanMarkdown.includes(fals.test_id)) {
      errors.push(`Plane A missing falsifier ${fals.test_id}`);
    }
    if (!agentParsed?.parity_index?.falsifier_ids?.includes(fals.test_id)) {
      errors.push(`Plane B missing falsifier ${fals.test_id}`);
    }
  }

  for (const screen of bundle.ir.screen_flows || []) {
    if (!bundle.humanMarkdown.includes(screen.screen_id)) {
      errors.push(`Plane A missing screen_id ${screen.screen_id}`);
    }
    if (!agentParsed?.parity_index?.screen_ids?.includes(screen.screen_id)) {
      errors.push(`Plane B missing screen_id ${screen.screen_id}`);
    }
  }

  return {
    passed: errors.length === 0,
    rfc8785Digest: computedDigest,
    checkedRuleIds,
    checkedTaskIds,
    checkedFalsifierIds,
    errors,
    verifiedAt: new Date().toISOString(),
  };
}

export function compileDualPlaneBundle(
  blueprint: BlueprintResult,
  dual: DualBlueprintOutput
): DualPlaneCompiledBundle {
  const ir = buildCanonicalBlueprintIR(blueprint, dual);
  const irJson = JSON.stringify(ir, null, 2);
  const humanMarkdown = sanitizeBlueprintProse(compileHumanPlaneMarkdown(ir));
  const agentJson = JSON.stringify(JSON.parse(compileAgentPlaneJson(ir)), null, 2);
  const verifierScript = compileVerifierScript(ir);
  const syncVerification = verifyBlueprintDualPlaneSync({ ir, irJson, humanMarkdown, agentJson });

  return {
    ir,
    irJson,
    humanMarkdown,
    agentJson,
    verifierScript,
    syncVerification,
  };
}

function compactSchemaSignature(rawSchema: string): string {
  try {
    const parsed = JSON.parse(rawSchema);
    if (!parsed || typeof parsed !== "object" || !parsed.properties) {
      return rawSchema.replace(/\s+/g, " ").trim();
    }
    const required = new Set<string>(Array.isArray(parsed.required) ? parsed.required : []);
    const entries = Object.entries(parsed.properties as Record<string, any>).map(([k, v]) => {
      const req = required.has(k) ? "" : "?";
      if (!v || typeof v !== "object") return `${k}${req}: unknown`;
      let t = String(v.type || "object");
      if (v.format) t += `<${v.format}>`;
      if (Array.isArray(v.enum)) t = `enum(${v.enum.join("|")})`;
      if (v.minimum !== undefined || v.maximum !== undefined) {
        t += `[${v.minimum ?? ""}..${v.maximum ?? ""}]`;
      }
      if (t === "array" && v.items?.type) t = `${v.items.type}[]`;
      return `${k}${req}: ${t}`;
    });
    const strictTag = parsed.additionalProperties === false ? "; !extra" : "";
    return `{ ${entries.join(", ")}${strictTag} }`;
  } catch {
    return rawSchema
      .replace(/['"]?type['"]?\s*:\s*['"]object['"]\s*,?\s*/g, "")
      .replace(/['"]?additionalProperties['"]?\s*:\s*false\s*,?\s*/g, "!extra; ")
      .replace(/['"]?properties['"]?\s*:\s*/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }
}

export function formatBlueprintPlanTxt(active: BlueprintResult): string {
  const dual = active.dualBlueprint;
  const human = dual?.humanDocument;
  const m2m = dual?.m2mSpecification;
  const parity = dual?.parityMappings || [];
  const market = dual?.marketForesight || active.marketForesight;
  const reality = dual?.realityGrounding || active.realityGrounding;
  const qualityGate = dual?.qualityControlGate || active.qualityControlGate;
  const officialCert = dual?.officialCertificate || active.officialCertificate;
  const lifecycle = human?.businessLifecycle;
  const dualPlaneBundle = dual ? compileDualPlaneBundle(active, dual) : null;

  const lines = [
    human?.title || active.title,
    human?.subtitle || active.tagline,
    `TARGET STACK: ${human?.targetStack || m2m?.strictStackLock?.runtimeTargets?.join(", ") || "Full-Stack TypeScript"}`,
    `CANONICAL HASH: ${active.hash}`,
    ...(dualPlaneBundle
      ? [
          `BLUEPRINT IR (${dualPlaneBundle.ir.blueprint_id}) RFC-8785 SHA-256: ${dualPlaneBundle.ir.rfc8785_digest} | SYNC: ${dualPlaneBundle.syncVerification.passed ? "SYNC_READY" : "DRIFT_DETECTED"} (${dualPlaneBundle.syncVerification.checkedRuleIds.length} rules, ${dualPlaneBundle.syncVerification.checkedTaskIds.length} tasks, ${dualPlaneBundle.syncVerification.checkedFalsifierIds.length} falsifiers)`,
        ]
      : []),
    ...(officialCert
      ? [
          `SPEC SEAL: ${officialCert.certificateId} (${officialCert.certificationScope}) | FORMAL PROOFS: PENDING_CI_EXECUTION ("npx tsx blueprint.verify.ts", "npm test", "z3 formal/plan-invariants.smt2", TLC "formal/StateMachine.tla")`,
        ]
      : []),
    `RUNTIME STATUS: NOT_YET_BUILT_OR_EXECUTED (Pre-Build Design Spec — Independent External Audit Required >= ${qualityGate?.minimumRequired ?? 90}/100)`,
    "=".repeat(64),
    "",
    ...(dualPlaneBundle
      ? [
          "00. SINGLE-IR DUAL-PROJECTION (blueprint.ir.json -> BLUEPRINT.human.md + BLUEPRINT.agent.json)",
          `Verify: npx tsx blueprint.verify.ts | Scoped Files: ${dualPlaneBundle.ir.scope_boundaries.allowed_paths.length} | Denied: ${dualPlaneBundle.ir.scope_boundaries.denied_paths.join(", ")} | Tasks: ${dualPlaneBundle.ir.tasks.map((t) => `${t.task_id}(${t.contract_id})`).join(" -> ")}`,
          "",
        ]
      : []),
    "01. PRODUCT & ARCHITECTURE OVERVIEW",
    human?.executiveSummary || active.tagline,
    ...(human?.architectureOverview ? [human.architectureOverview] : []),
    ...(reality
      ? [
          `Reality Grounding (Audit Pending · ${reality.assumptionsFilledCount} gaps auto-grounded): ${reality.corrections.map((c) => `[${c.verdict}] ${c.originalRequest} -> ${c.groundedReplacement}`).join(" | ")}`,
        ]
      : []),
    "",
    ...(market
      ? [
          "02. MARKET OUTLOOK & DIFFERENTIATION",
          `${market.sectorSummary} (${market.marketSizeSignal})`,
          "",
        ]
      : []),
    "03. RECOMMENDED TECH STACK & STRICT CONSTRAINTS",
    ...(human?.stackDecisions || []).map(
      (s) => `- ${s.layer}: ${s.chosenTechnology} (${s.language}) [${s.crateOrPackageBoundary}] — ${s.whyChosen}`
    ),
    ...(m2m?.strictStackLock
      ? [
          `Runtime Targets: ${m2m.strictStackLock.runtimeTargets.join(", ")}`,
          ...m2m.strictStackLock.forbiddenSubstitutions.map((rule) => `GUARD: ${rule}`),
        ]
      : []),
    "",
    "04. CORE FEATURES & 1:1 REQ <-> CON TRACEABILITY",
    ...(human?.coreFeatures || []).map((f) => {
      const mapped = parity.find((p) => p.requirementId === f.requirementId);
      return `- [${f.requirementId}<->${mapped?.m2mContractId || "CON"}] ${f.name}: ${f.plainEnglishDescription}`;
    }),
    "",
    ...(human?.screenFlows?.length || human?.designTokens
      ? [
          "05. DESIGN TOKENS, SCREEN FLOWS, UI STATES & WCAG 2.1 AA",
          ...(human?.designTokens
            ? [
                `Tokens: Type[${human.designTokens.typographyScale}] Space[${human.designTokens.spacingGrid}] Radii[${human.designTokens.borderRadii}] Motion[${human.designTokens.motionCurves}] Completion[${human.designTokens.completionDelight}]`,
              ]
            : []),
          ...(human?.screenFlows || []).map(
            (sf) =>
              `- ${sf.screenName} [${sf.persona} · ${sf.route}]: UI{${sf.componentsAndPrimitives.join("; ")}} | States{Load: ${sf.states.loading}; Empty: ${sf.states.empty}; Error: ${sf.states.error}}${sf.stateModel ? ` | Store: ${sf.stateModel}` : ""}${sf.performanceBudget ? ` | Perf: ${sf.performanceBudget}` : ""} | A11y: ${sf.accessibilityAndErgonomics}`
          ),
          "",
        ]
      : []),
    ...(human?.moneyAndStateMachines || human?.failureAndRecoveryFlows?.length
      ? [
          "06. PAYMENT CUSTODY & FAILURE-RECOVERY STATE MACHINES",
          ...(human?.moneyAndStateMachines
            ? [
                `Custody: ${human.moneyAndStateMachines.custodyModel}`,
                ...human.moneyAndStateMachines.stateTransitions.map((t) => `* ${t}`),
                ...human.moneyAndStateMachines.invariants.map((inv) => `* Invariant: ${inv}`),
              ]
            : []),
          ...(human?.failureAndRecoveryFlows?.length
            ? human.failureAndRecoveryFlows.map(
                (fr) =>
                  `* Recovery [${fr.scenario}]: ${fr.detection} -> ${fr.stateTransition} | UI: ${fr.userRecoveryUi}`
              )
            : []),
          "",
        ]
      : []),
    "07. CANONICAL ENTITIES, RBAC & MODULE CONTRACTS (COMPLETE CON-001..N)",
    ...(m2m?.canonicalEntities?.length
      ? [
          "Entities:",
          ...m2m.canonicalEntities.map(
            (e) =>
              `- ${e.entity} [${e.boundedContext || "Core"}·${e.dataClassification || "auth"}] PK(${e.primaryKey}) (${e.fields.join(", ")}) Constraints{${e.constraints.join("; ")}}${e.indexes?.length ? ` Idx{${e.indexes.join("; ")}}` : ""}`
          ),
          "",
        ]
      : []),
    ...(m2m?.rbacMatrix?.length
      ? [
          "RBAC Matrix:",
          ...m2m.rbacMatrix.map(
            (r) =>
              `- ${r.role}: Allow[${r.allowedOperations.join("; ")}] Deny[${r.deniedOperations.join("; ")}] Rule: ${r.enforcementRule}`
          ),
          "",
        ]
      : []),
    ...(m2m?.moduleContracts?.length
      ? [
          "Contracts (All strict JSON Schemas; !extra = additionalProperties:false):",
          ...m2m.moduleContracts.flatMap((c) => [
            `- ${c.contractId} (${c.requirementIds.join(",")}) [${c.boundedContext || "Core"}] ${c.filePath} :: ${c.taskEndpoint || "Command"} Exports[${c.exportedSymbols.join(",")}] RBAC[${(c.rbacRoles || []).join(",")}]`,
            `  Idem: ${c.idempotencyRule || "UUID"} | DI[${(c.injectedDependencies || []).join("; ")}] | Outbox[${(c.outboxEvents || []).join(",")}] | Comp: ${c.compensationRule || "Rollback"}`,
            `  In: ${compactSchemaSignature(c.inputSchema)} -> Out: ${compactSchemaSignature(c.outputSchema)}`,
            `  Invariants: ${c.errorInvariants.join("; ")} | Verify: ${c.verificationCommand}`,
          ]),
          "",
        ]
      : []),
    "08. VERIFICATION & TEST STRATEGY (UNIT, CONCURRENCY, WEBHOOKS, OFFLINE & UI)",
    "Commands: npx tsx blueprint.verify.ts | npm test | npx tsc --noEmit | z3 formal/plan-invariants.smt2",
    ...(m2m?.tddTestMatrix || []).map(
      (t) =>
        `- ${t.testId} (${t.requirementId}<->${t.contractId}) [${t.targetFile}] Cmd[${t.verificationCommand || "npm test"}] ${t.redFailingCondition} -> ${t.greenPassingAssertion}`
    ),
    "",
    "09. END-TO-END BUSINESS LIFECYCLE, PHASES & DECISIONS",
    ...(lifecycle
      ? [
          `- GTM: ${lifecycle.goToMarketStrategy} | Monetization: ${lifecycle.monetizationModel} | Unit Econ: ${lifecycle.unitEconomicsTarget}`,
        ]
      : []),
    ...(human?.buildSteps || []).map(
      (step) => `- ${step.phase} (${step.durationEstimate}) ${step.title}: ${step.deliverables.join("; ")}`
    ),
    ...(human?.decisionsToMake || []).map(
      (d) => `- ${d.id}: ${d.question} (Default: ${d.recommendedDefault})`
    ),
    ...(qualityGate
      ? [
          "",
          `10. INDEPENDENT AUDIT ACCEPTANCE GATE (Min ${qualityGate.minimumRequired}/100 across 6 domains — Self-Grading Disabled)`,
          `Required Thresholds: ${qualityGate.categories.map((c) => `${c.name} >= ${c.minRequired ?? Math.round(c.maxScore * 0.9)}/${c.maxScore}`).join(" | ")}`,
        ]
      : []),
  ];

  return sanitizeBlueprintProse(lines.join("\n"));
}

