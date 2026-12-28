import type { ArtifactStage, AuditReport, TargetStack } from "../types/audit";
import { runDeterministicAudit } from "./judgeEngine";

export interface SampleBlueprint {
  id: string;
  label: string;
  expectedOutcome: string;
  projectName: string;
  sourceApp: string;
  targetStack: TargetStack;
  artifactStage: ArtifactStage;
  blueprintVersion: string;
  content: string;
}

export const SAMPLE_BLUEPRINTS: SampleBlueprint[] = [
  {
    id: "passing-apex-fintech",
    label: "Gold Spec (PASS)",
    expectedOutcome: "90+ PASS",
    projectName: "PulseLedger Mobile Wallet",
    sourceApp: "Apex Blueprint",
    targetStack: "react-native-expo",
    artifactStage: "design-spec",
    blueprintVersion: "2.4.0",
    content: `# Apex Blueprint Architecture Specification — PulseLedger Mobile Wallet

## 1. System Architecture, File Boundaries & Data Model
- Framework: Expo SDK 53, React Native 0.76.7, strict TypeScript, NativeWind Tailwind styling, Zustand with selective AsyncStorage persistence.
- Isolated State Architecture: Separate single-responsibility authStore, ledgerStore, and uiPreferencesStore inside src/state/. Every component uses individual primitive selectors (e.g., const balance = useLedgerStore((s) => s.balance)) to eliminate object-allocation re-render loops.
- Schema & Interface Contracts: Consumes typed LedgerEntry payloads and Produces validated AccountSnapshot records persisted locally for offline resilience and synchronized via typed REST endpoints with idempotency keys.

## 2. API Contracts, Defense-in-Depth & Real Integrations
- Receipt OCR & Categorization: Real server-side LLM vision analysis via src/api/chat-service.ts; zero mocked outputs.
- Voice Expense Logging: Uses pre-built transcribeAudio service (OpenAI gpt-4o-transcribe) with graceful latency skeletons.
- Defense-in-Depth Validation: Entry point schema guards, business logic domain invariants, environment guards, and OTA webhook + SSE alerts with exponential backoff retry and cryptographic payload verification.

## 3. Visual Design, Apple HIG & Dopamine-Driven UX
- Typography & Whitespace: Crisp visual hierarchy, tabular numerals for all currency figures, generous spacing, and restrained semantic accent palette.
- Micro-Interactions & Delight: 60fps Reanimated v3 spring transitions (200ms duration), instant haptic confirmation on Pressable triggers, live budget ring progress indicators, and subtle completion celebrations on savings milestones.
- Camera Receipt Capture: Uses expo-camera CameraView with inline style={{ flex: 1 }} and an absolutely positioned overlay bar with torch toggle and accessible shutter Pressable.

## 4. Accessibility, Ergonomics & Edge Case Recovery
- WCAG 2.1 AA Compliance: Minimum 4.5:1 text contrast, explicit accessibilityLabel on all icon buttons, minimum 44x44pt touch targets, and screen reader announcements.
- Safe Area & Keyboard: SafeAreaProvider with useSafeAreaInsets for custom headers; dismissible keyboard avoiding view so inputs never obscure primary actions.
- Explicit UI States: Dedicated skeleton loading states, actionable empty states, inline validation errors, offline banner recovery, and custom accessible modals (zero native Alert.alert or console.log calls).

## 5. Performance, Security & Innovation
- Latency Budget: Sub-100ms local interaction feedback, memoized list rows, and cost-optimized batched API calls.
- Innovation: Predictive cash-flow anomaly alerts and real-time closed-loop receipt reconciliation with strict YAGNI restraint.

## 6. Mandatory Pre-Completion TDD & Verification Plan
- Unit Tests (RED-GREEN): Pure ledger math, currency rounding, budget threshold rules, and selector isolation verified via automated test runner with real behavior assertions and condition-based waitFor() polling.
- End-to-End Verification: Complete onboarding, receipt capture, voice transcription, offline recovery, and accessibility contrast audit verified with exit code 0 before release sign-off.`,
  },
  {
    id: "rationalized-impl-plan",
    label: "Hand-Wavy Plan (REJECT)",
    expectedOutcome: "ZT-06/07/08 REJECT",
    projectName: "FieldOps Dispatch Plan",
    sourceApp: "Apex Blueprint",
    targetStack: "web-fullstack",
    artifactStage: "implementation-plan",
    blueprintVersion: "1.1.0-plan",
    content: `# FieldOps Dispatch Hub — Implementation Plan

## Task 1: Build WorkOrder API & Dispatch Board
- Build the REST endpoints for work orders and wire up the dispatch table.
- Add appropriate error handling and handle edge cases across the dashboard.
- Task 2 is similar to Task 1 for technicians and billing history.

## Task 2: Async Test & Verification Notes
- Write tests for the above after finishing the UI because tests after achieve the same coverage and we already manually tested the main flow.
- In the async refresh test, use:
  await sleep(1000);
  expect(getByTestId("dispatch-board-mock")).toBeTruthy();
- Added a quick fix for now on duplicate webhook deliveries; everything looks good to me and should pass in staging.`,
  },
  {
    id: "failing-zero-tolerance",
    label: "RN Anti-Pattern Diff (REJECT)",
    expectedOutcome: "ZT-01..04 REJECT",
    projectName: "SnapCalorie Quick Prototype",
    sourceApp: "Cursor IDE Draft",
    targetStack: "react-native-expo",
    artifactStage: "code-implementation",
    blueprintVersion: "0.3.0-draft",
    content: `# SnapCalorie Mobile App Code Diff

## Core Screen & Camera Code Sketch
import { Camera } from "expo-camera";
import { TouchableOpacity, Alert } from "react-native";

const { calories, streak } = useAppStore((s) => ({ calories: s.calories, streak: s.streak }));

function handleScan() {
  console.log("Scanning meal photo...");
  // TODO: implement real nutrition AI later, using mockImageAnalysis for now
  const result = mockImageAnalysis();
  Alert.alert("Done", "Meal logged");
}

<CameraView className="flex-1 w-full">
  <TouchableOpacity onPress={handleScan}>Scan Food</TouchableOpacity>
</CameraView>

## Notes
Just a fast MVP to log calories with a camera button and daily list. Left it per YAGNI — probably works fine on iOS.`,
  },
  {
    id: "veklom-raft-mcp-draft",
    label: "Veklom Raft/MCP Draft (REJECT)",
    expectedOutcome: "ZT-11/12 REJECT",
    projectName: "Veklom Compute MCP Gateway",
    sourceApp: "Apex Blueprint",
    targetStack: "veklom-raft-api-mcp",
    artifactStage: "design-spec",
    blueprintVersion: "0.8.0-draft",
    content: `# Veklom Compute MCP Gateway — Draft Spec

## Architecture & Telemetry
- Frontend dashboard reads GPU utilization directly using mockHardwareMetrics() when host sensors are busy.
- Unified endpoint exposes read and delete operations under one MCP tool schema with \`additionalProperties: true\`.
- We trust readOnlyHint for auth on read routes and handle mutations via standard POST calls.

## Notes
- Add appropriate error handling later; tests after achieve the same coverage and this should pass once deployed.`,
  },
];

export function createSeedReports(): AuditReport[] {
  const now = Date.now();
  const passing = runDeterministicAudit(
    {
      projectName: SAMPLE_BLUEPRINTS[0].projectName,
      sourceApp: SAMPLE_BLUEPRINTS[0].sourceApp,
      targetStack: SAMPLE_BLUEPRINTS[0].targetStack,
      artifactStage: SAMPLE_BLUEPRINTS[0].artifactStage,
      blueprintVersion: SAMPLE_BLUEPRINTS[0].blueprintVersion,
      blueprintContent: SAMPLE_BLUEPRINTS[0].content,
      auditMode: "deterministic-static",
      channelId: "apex-main",
    },
    "AUD-2026-9041",
    now - 140
  );
  passing.createdAt = new Date(now - 1000 * 60 * 42).toISOString();

  const failingPlan = runDeterministicAudit(
    {
      projectName: SAMPLE_BLUEPRINTS[1].projectName,
      sourceApp: SAMPLE_BLUEPRINTS[1].sourceApp,
      targetStack: SAMPLE_BLUEPRINTS[1].targetStack,
      artifactStage: SAMPLE_BLUEPRINTS[1].artifactStage,
      blueprintVersion: SAMPLE_BLUEPRINTS[1].blueprintVersion,
      blueprintContent: SAMPLE_BLUEPRINTS[1].content,
      auditMode: "deterministic-static",
      channelId: "apex-main",
    },
    "AUD-2026-9039",
    now - 110
  );
  failingPlan.createdAt = new Date(now - 1000 * 60 * 78).toISOString();

  const failingCode = runDeterministicAudit(
    {
      projectName: SAMPLE_BLUEPRINTS[2].projectName,
      sourceApp: SAMPLE_BLUEPRINTS[2].sourceApp,
      targetStack: SAMPLE_BLUEPRINTS[2].targetStack,
      artifactStage: SAMPLE_BLUEPRINTS[2].artifactStage,
      blueprintVersion: SAMPLE_BLUEPRINTS[2].blueprintVersion,
      blueprintContent: SAMPLE_BLUEPRINTS[2].content,
      auditMode: "deterministic-static",
      channelId: "apex-main",
    },
    "AUD-2026-9038",
    now - 95
  );
  failingCode.createdAt = new Date(now - 1000 * 60 * 115).toISOString();

  return [passing, failingPlan, failingCode];
}
