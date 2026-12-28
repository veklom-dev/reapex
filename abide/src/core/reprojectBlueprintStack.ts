import type { BlueprintResult, VirtualFile } from "../types";
import { compileDualPlaneBundle, sanitizeBlueprintProse } from "./dual-plane-compiler";
import { buildStackUiBlueprintFilesFromResult } from "./uiBlueprintGenerator";

export type CanonicalTargetStack =
  | "react-native-expo"
  | "web-react"
  | "desktop-ide-extension"
  | "api-only";

function adaptScreenPrimitivesForStack(
  primitives: string[],
  targetStack: CanonicalTargetStack
): string[] {
  const isExpo = targetStack === "react-native-expo";
  const cleaned = (primitives || []).map((p) => sanitizeBlueprintProse(String(p || "")));

  if (isExpo) {
    const mapped = cleaned.map((item) =>
      item
        .replace(/<header>|<main>|<section>|<div>/gi, "SafeAreaView")
        .replace(/<nav>/gi, "Expo Router NativeTabs")
        .replace(/<table>/gi, "FlatList / FlashList")
        .replace(/<form>/gi, "KeyboardAvoidingView")
        .replace(/<button>/gi, "Pressable (>=44x44pt)")
        .replace(/semantic HTML landmarks?/gi, "Expo SafeAreaProvider + SafeAreaView insets")
        .replace(/Tailwind CSS v4/gi, "NativeWind v3 (inline style on Animated/CameraView/LinearGradient)")
    );
    if (!mapped.some((m) => /SafeAreaProvider|SafeAreaView/i.test(m))) {
      mapped.unshift("SafeAreaProvider + SafeAreaView (top/bottom insets)");
    }
    if (!mapped.some((m) => /Pressable/i.test(m))) {
      mapped.push("Pressable (>=44x44pt with hitSlop & Reanimated v3 60fps spring)");
    }
    if (!mapped.some((m) => /NativeWind/i.test(m))) {
      mapped.push("NativeWind v3 utility styling (inline style props on Animated.View/CameraView/LinearGradient)");
    }
    return Array.from(new Set(mapped));
  }

  // Non-Expo (web-react, desktop-ide-extension, api-only)
  const mapped = cleaned.map((item) =>
    item
      .replace(/SafeAreaProvider\s*\+\s*SafeAreaView[^,;)]*|SafeAreaView[^,;)]*/gi, "<main> Semantic Landmark")
      .replace(/Expo Router NativeTabs[^,;)]*/gi, "<nav> Semantic Landmark")
      .replace(/FlatList\s*\/\s*FlashList|FlatList|SectionList/gi, "Accessible Virtualized <table>")
      .replace(/KeyboardAvoidingView/gi, "Zod-Validated <form>")
      .replace(/Pressable\s*\([^)]*\)|Pressable/gi, "Semantic <button> (>=44x44px)")
      .replace(/NativeWind[^,;)]*/gi, "Tailwind CSS v4 Design Tokens")
      .replace(/Reanimated v3[^,;)]*/gi, "60fps GPU Compositor CSS Transitions")
  );
  return Array.from(new Set(mapped));
}

function adaptRouteForStack(route: string, idx: number, targetStack: CanonicalTargetStack): string {
  const clean = (route || "").trim() || `/screen-${idx + 1}`;
  if (targetStack === "react-native-expo") {
    if (clean.startsWith("/(tabs)/") || clean.startsWith("/(modal)/")) return clean;
    const slug = clean.replace(/^\/+/, "").replace(/[^a-z0-9-]+/gi, "-").toLowerCase() || `tab-${idx + 1}`;
    return `/(tabs)/${slug}`;
  }
  return clean.replace(/^\/\(tabs\)\//, "/").replace(/^\/\(modal\)\//, "/");
}

/**
 * Deterministically re-projects an existing BlueprintResult onto a new CanonicalTargetStack
 * (zero LLM calls) and recomputes the RFC-8785 JCS SHA-256 Dual-Plane IR, Plane A, Plane B,
 * blueprint.verify.ts, UI starter layer, and evidence manifest so every file is 100% stack-locked.
 */
export function reprojectBlueprintToTargetStack(
  source: BlueprintResult,
  targetStack: CanonicalTargetStack
): BlueprintResult {
  if (!source.dualBlueprint) {
    return source;
  }

  const next: BlueprintResult = structuredClone(source);
  const dual = next.dualBlueprint!;
  const human = dual.humanDocument;
  const m2m = dual.m2mSpecification;

  const isExpo = targetStack === "react-native-expo";
  const isDesktopIde = targetStack === "desktop-ide-extension";
  const isApiOnly = targetStack === "api-only";

  human.targetStack = targetStack;

  // 1. Align design tokens to target stack HIG & 60fps rules
  human.designTokens = {
    typographyScale:
      human.designTokens?.typographyScale ||
      "Display 28/34 Bold, SectionTitle 20/26 SemiBold, Body 15/22 Regular, Caption 13/18 Medium, Mono 12/16 Tabular (tabular-nums)",
    spacingGrid:
      human.designTokens?.spacingGrid ||
      "4pt/8pt spatial rhythm (xs: 4, sm: 8, md: 16, lg: 24, xl: 32) with 16pt outer margins",
    borderRadii:
      human.designTokens?.borderRadii || "Inputs/Badges 8px, Cards 12px, Modals/Sheets 16px",
    motionCurves: isExpo
      ? "60fps Reanimated v3 UI-thread spring (damping: 18, stiffness: 220) on transform/opacity only; <100ms Pressable scale(0.98) press feedback; NativeWind v3 styling with inline style props on Animated.View/CameraView/LinearGradient"
      : "60fps GPU compositor cubic-bezier(0.22, 1, 0.36, 1) 220ms on transform/opacity only; <100ms active feedback; honors prefers-reduced-motion",
    completionDelight: isExpo
      ? "Primary workflow completion triggers expo-haptics NotificationFeedbackType.Success, animated formSheet receipt summary, and polite VoiceOver/TalkBack announcement."
      : "Primary workflow completion triggers tactile micro-confirmation, cryptographic receipt summary card, and polite ARIA live region announcement.",
  };

  // 2. Align stackDecisions cleanly to locked stack
  human.stackDecisions = isExpo
    ? [
        {
          layer: "Mobile Client (Expo / React Native)",
          chosenTechnology:
            "Expo SDK 53+ (React Native 0.76.7) + Expo Router + NativeWind v3 + Reanimated v3 + Zustand (individual primitive selectors)",
          language: "TypeScript",
          alternativesEvaluated: ["Ionic/Capacitor", "Flutter", "PWA Web Wrapper"],
          whyChosen:
            "Native iOS/Android 60fps compositor animations, Apple HIG SafeAreaProvider/Pressable >=44x44pt ergonomics, expo-haptics, and offline expo-sqlite WAL.",
          whyOthersRejected:
            "Web wrappers lack native gesture physics, haptic fidelity, and smooth 60fps SafeArea transitions.",
          crateOrPackageBoundary: "src/ui/* & src/state/*",
        },
        {
          layer: "Backend API & Authoritative Storage",
          chosenTechnology:
            "Node.js 22 LTS + Express + Zod + PostgreSQL 16 (ACID + Transactional Outbox)",
          language: "TypeScript / SQL",
          alternativesEvaluated: ["MongoDB", "Unstructured NoSQL"],
          whyChosen:
            "Single-language schema parity, strict BIGINT integer-cent accounting, and atomic outbox reliability.",
          whyOthersRejected:
            "Unstructured NoSQL stores lack ACID multi-row invariants and CHECK constraints.",
          crateOrPackageBoundary: "src/contracts/* & db/migrations/*",
        },
      ]
    : isDesktopIde
    ? [
        {
          layer: "Desktop IDE Host & UI Panel",
          chosenTechnology:
            "Visual Studio Extension + WebView2 React 19 + Zustand (individual primitive selectors)",
          language: "TypeScript / C#",
          alternativesEvaluated: ["Standalone Electron App", "External Browser Tool"],
          whyChosen:
            "Zero-copy native IPC ergonomics with WCAG 2.1 AA keyboard-first workspace panels.",
          whyOthersRejected:
            "External browser tools break developer flow and lack direct IDE workspace hooks.",
          crateOrPackageBoundary: "src/ui/* & src/ipc/*",
        },
        {
          layer: "Local Daemon & Indexed Storage",
          chosenTechnology: "Win32 Shared Memory (64B aligned) + SQLite WAL + BLAKE3 Content Index",
          language: "C++ / TypeScript / SQL",
          alternativesEvaluated: ["Local REST Polling", "Flat JSON File Index"],
          whyChosen: "Sub-millisecond deterministic local indexing with crash-safe WAL persistence.",
          whyOthersRejected: "Polling JSON over HTTP incurs unacceptable latency and GC overhead.",
          crateOrPackageBoundary: "src/contracts/* & src/native/*",
        },
      ]
    : isApiOnly
    ? [
        {
          layer: "Headless API & MCP Control Plane",
          chosenTechnology: "Node.js 22 LTS + Express + Strict Zod Schemas + RFC-8785 JCS",
          language: "TypeScript",
          alternativesEvaluated: ["Untyped REST", "GraphQL monolith"],
          whyChosen:
            "Deterministic fail-closed schema validation, strict RBAC, and zero-overhead machine ingestion.",
          whyOthersRejected:
            "Untyped endpoints drift silently across agent and client integrations.",
          crateOrPackageBoundary: "src/contracts/* & src/m2m/*",
        },
        {
          layer: "Authoritative Persistence & Outbox",
          chosenTechnology: "PostgreSQL 16 (ACID + Partial Indexes + Transactional Outbox)",
          language: "SQL",
          alternativesEvaluated: ["In-memory cache only", "Unstructured NoSQL"],
          whyChosen:
            "Strict BIGINT integer-cent constraints, idempotency uniqueness, and crash-safe outbox replay.",
          whyOthersRejected: "Eventual-consistency-only stores risk double mutations on retries.",
          crateOrPackageBoundary: "db/migrations/*",
        },
      ]
    : [
        {
          layer: "Web Application",
          chosenTechnology:
            "React 19 + TypeScript + Tailwind CSS v4 + Zustand (individual primitive selectors)",
          language: "TypeScript",
          alternativesEvaluated: ["Runtime CSS-in-JS", "Legacy Redux Boilerplate"],
          whyChosen:
            "Predictable 60fps compositor UI, native semantic HTML WCAG 2.1 AA accessibility, and zero selector churn.",
          whyOthersRejected:
            "Heavy runtime CSS-in-JS libraries degrade interaction frame budgets.",
          crateOrPackageBoundary: "src/ui/* & src/state/*",
        },
        {
          layer: "Backend API & Authoritative Storage",
          chosenTechnology:
            "Node.js 22 LTS + Express + Zod + PostgreSQL 16 (ACID + Transactional Outbox)",
          language: "TypeScript / SQL",
          alternativesEvaluated: ["MongoDB", "SQLite-only single node"],
          whyChosen:
            "Strict schema validation, BIGINT integer-cent accounting, and transactional outbox consistency.",
          whyOthersRejected:
            "Eventual-consistency-only stores risk silent double writes under concurrent retries.",
          crateOrPackageBoundary: "src/contracts/* & db/migrations/*",
        },
      ];

  // 3. Adapt screenFlows cleanly so zero web HTML tags leak into Expo (and vice versa)
  if (Array.isArray(human.screenFlows)) {
    human.screenFlows = human.screenFlows.map((sf, idx) => ({
      ...sf,
      route: adaptRouteForStack(sf.route, idx, targetStack),
      componentsAndPrimitives: adaptScreenPrimitivesForStack(
        sf.componentsAndPrimitives || [],
        targetStack
      ),
      stateModel: isExpo
        ? "Normalized entitiesById + discriminated status (idle|loading|success|error) + individual Zustand primitive selectors (never return fresh objects/arrays) + expo-sqlite WAL + stale-request cancellation"
        : "Normalized entitiesById + discriminated status (idle|loading|success|error) + individual Zustand primitive selectors (never return fresh objects/arrays) + abortable fetch token",
      performanceBudget: isExpo
        ? "60fps Reanimated v3 UI-thread compositor budget (<=16.6ms frame), individual Zustand primitive selectors, FlatList/FlashList virtualization with keyExtractor & getItemLayout, off-main-thread JSON/crypto decode, expo-sqlite WAL, os_signpost & android.os.Trace (<100ms tap)"
        : "60fps GPU compositor transitions (<=16.6ms frame), individual Zustand primitive selectors, virtualized lists, off-main-thread heavy decode, cursor-paginated queries (<100ms interaction)",
      accessibilityAndErgonomics: isExpo
        ? "Apple HIG & WCAG 2.1 AA: SafeAreaProvider + SafeAreaView insets, >=44x44pt Pressable targets with hitSlop, >=4.5:1 contrast, explicit accessibilityRole/Label/State, VoiceOver/TalkBack live announcements, Dynamic Type & Reduced Motion"
        : "WCAG 2.1 AA: native semantic HTML landmarks (<header>, <nav>, <main>, <form>, <button>), >=44x44px hit targets, >=4.5:1 contrast, visible 2px :focus-visible rings, Escape focus restoration, ARIA live regions, prefers-reduced-motion",
    }));
  }

  // 4. Adapt failure & recovery storage mentions
  if (Array.isArray(human.failureAndRecoveryFlows)) {
    human.failureAndRecoveryFlows = human.failureAndRecoveryFlows.map((fr) => ({
      ...fr,
      stateTransition: isExpo
        ? fr.stateTransition.replace(/IndexedDB\s*\/\s*local WAL|IndexedDB|local storage/gi, "expo-sqlite WAL")
        : fr.stateTransition.replace(/expo-sqlite\s*\(WAL mode\)|expo-sqlite WAL|expo-sqlite/gi, "IndexedDB / local WAL"),
    }));
  }

  // 5. Lock M2M strictStackLock cleanly
  m2m.strictStackLock = {
    primaryLanguages: isDesktopIde ? ["TypeScript", "C++", "SQL"] : ["TypeScript", "SQL"],
    runtimeTargets: isExpo
      ? [
          "react-native-expo",
          "Expo SDK 53 (React Native 0.76.7)",
          "Node.js 22 LTS (API)",
          "PostgreSQL 16",
        ]
      : isDesktopIde
      ? ["desktop-ide-extension", "Visual Studio / WebView2", "SQLite WAL"]
      : isApiOnly
      ? ["api-only", "Node.js 22 LTS", "PostgreSQL 16"]
      : ["web-react", "React 19", "Node.js 22 LTS", "PostgreSQL 16"],
    forbiddenSubstitutions: isExpo
      ? [
          "No browser DOM elements in Expo client — use SafeAreaProvider, SafeAreaView, Pressable (>=44x44pt), FlatList/FlashList, and Expo Router",
          "No object-returning Zustand selectors — always extract individual primitive fields via useStore(s => s.field) to prevent React Native render loops",
          "No NativeWind className on CameraView, LinearGradient, or Reanimated Animated.View — use inline style props",
          "No TouchableOpacity (use Pressable >=44x44pt with Reanimated v3 60fps feedback) and no float monetary arithmetic (use BIGINT integer cents)",
        ]
      : [
          "No React Native / Expo imports in non-mobile bundles",
          "No object-returning Zustand selectors — always extract individual primitive fields",
          "No float monetary/metered arithmetic (use BIGINT integer cents strictly)",
          "No unvalidated runtime JSON parsing without strict Zod schemas",
        ],
    nodePackages: isExpo
      ? [
          "expo (~53.x)",
          "react-native (0.76.7)",
          "expo-router",
          "nativewind (^3.x)",
          "react-native-reanimated",
          "react-native-safe-area-context",
          "expo-haptics",
          "expo-sqlite",
          "zustand",
          "zod",
        ]
      : ["react", "zustand", "zod"],
  };

  // 6. Recompile Single-IR Dual-Projection bundle (deterministic RFC-8785 JCS SHA-256)
  const bundle = compileDualPlaneBundle(next, dual);
  const stackUiFiles = buildStackUiBlueprintFilesFromResult(next, dual);

  const nextSyncSummary = {
    blueprintId: bundle.ir.blueprint_id,
    rfc8785Digest: bundle.ir.rfc8785_digest,
    passed: bundle.syncVerification.passed,
    checkedRuleIds: bundle.syncVerification.checkedRuleIds,
    checkedTaskIds: bundle.syncVerification.checkedTaskIds,
    checkedFalsifierIds: bundle.syncVerification.checkedFalsifierIds,
    allowedPaths: bundle.ir.scope_boundaries.allowed_paths,
    deniedPaths: bundle.ir.scope_boundaries.denied_paths,
    verifiedAt: bundle.syncVerification.verifiedAt,
  };
  dual.dualPlaneSync = nextSyncSummary;
  next.dualPlaneSync = nextSyncSummary;

  // 7. Update virtual workspace files in-place so downloads/exports are 100% consistent
  const updatedFiles: VirtualFile[] = [...(next.files || [])];
  const upsert = (path: string, content: string) => {
    const idx = updatedFiles.findIndex((f) => f.path === path);
    if (idx >= 0) updatedFiles[idx] = { path, content };
    else updatedFiles.push({ path, content });
  };

  upsert("blueprint.ir.json", bundle.irJson);
  upsert("BLUEPRINT.human.md", bundle.humanMarkdown);
  upsert("BLUEPRINT.agent.json", bundle.agentJson);
  upsert("blueprint.verify.ts", bundle.verifierScript);
  for (const uiFile of stackUiFiles) {
    upsert(uiFile.path, uiFile.content);
  }

  // Update evidence manifest if present
  const evIdx = updatedFiles.findIndex((f) => f.path === "m2m/apex-judge-evidence.json");
  if (evIdx >= 0) {
    try {
      const parsed = JSON.parse(updatedFiles[evIdx].content);
      parsed.targetStack = targetStack;
      parsed.rfc8785Digest = bundle.ir.rfc8785_digest;
      parsed.dualPlaneSync = nextSyncSummary;
      updatedFiles[evIdx] = {
        path: "m2m/apex-judge-evidence.json",
        content: JSON.stringify(parsed, null, 2),
      };
    } catch {
      // Keep original if unparseable
    }
  }

  next.files = updatedFiles;
  return next;
}
