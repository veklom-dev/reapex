import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  BellOff,
  Check,
  Copy,
  Cpu,
  Download,
  Loader2,
  PackageCheck,
  Play,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
} from "lucide-react";
import {
  submitReactNativeAppForAudit,
  type ApexEvaluationOutcome,
  type PackagedReactNativeBundle,
} from "../lib/apexBlueprintClient";
import { downloadTextFile } from "../lib/exportBlueprint";
import type { OtaListenerSnapshot, OtaTransportMode } from "../lib/otaListenerService";
import {
  buildApexBlueprintSnippet,
  buildCurlSnippet,
  buildIdeGateCliSnippet,
  buildOtaListenerSnippet,
  buildRnCommModuleSnippet,
  buildWebMcpPipelineSnippet,
  buildWindowsOtaListenerScript,
} from "../lib/otaTemplates";
import { SAMPLE_BLUEPRINTS } from "../lib/sampleBlueprints";
import type { AuditReport, OtaEvent } from "../types/audit";

interface OtaBridgeProps {
  channelId: string;
  onChangeChannelId: (channel: string) => void;
  sseConnected: boolean;
  otaSnapshot: OtaListenerSnapshot;
  listenerMode: OtaTransportMode;
  onChangeListenerMode: (mode: OtaTransportMode) => void;
  onManualPoll: () => Promise<void>;
  events: OtaEvent[];
  notificationsEnabled: boolean;
  notificationSupported: boolean;
  onToggleNotifications: () => void;
  onInspectAuditById: (auditId: string) => void;
  onAuditReceivedFromSim: (report: AuditReport) => void;
}

type KitTab =
  | "rn-comm"
  | "ota-listener"
  | "apex-api"
  | "webmcp"
  | "windows-ota"
  | "ide-gate"
  | "curl";

interface PipelineStepLog {
  step: string;
  stage: string;
  outcome: "PASS" | "BLOCKED_EXPECTED" | "FAIL";
  detail: string;
}

interface RnTestRunState {
  bundle: PackagedReactNativeBundle;
  outcome: ApexEvaluationOutcome;
}

export function OtaBridge({
  channelId,
  onChangeChannelId,
  sseConnected,
  otaSnapshot,
  listenerMode,
  onChangeListenerMode,
  onManualPoll,
  events,
  notificationsEnabled,
  notificationSupported,
  onToggleNotifications,
  onInspectAuditById,
  onAuditReceivedFromSim,
}: OtaBridgeProps) {
  const [channelInput, setChannelInput] = useState(channelId);
  const [activeTab, setActiveTab] = useState<KitTab>("rn-comm");
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [pollingNow, setPollingNow] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [testingPipeline, setTestingPipeline] = useState(false);
  const [runningRnTest, setRunningRnTest] = useState<"pass" | "reject" | null>(null);
  const [rnTestResult, setRnTestResult] = useState<RnTestRunState | null>(null);
  const [pipelineLog, setPipelineLog] = useState<PipelineStepLog[]>([]);
  const [bridgeFeedback, setBridgeFeedback] = useState<string | null>(null);

  const originUrl =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const auditEndpoint = `${originUrl}/api/ota/audit`;
  const streamEndpoint = `${originUrl}/api/ota/stream?channel=${encodeURIComponent(channelId)}`;
  const mcpManifestUrl = `${originUrl}/.well-known/mcp.json`;

  const activeSnippet = useMemo(() => {
    switch (activeTab) {
      case "rn-comm":
        return buildRnCommModuleSnippet(originUrl, channelId);
      case "ota-listener":
        return buildOtaListenerSnippet(originUrl, channelId);
      case "apex-api":
        return buildApexBlueprintSnippet(originUrl, channelId);
      case "webmcp":
        return buildWebMcpPipelineSnippet(originUrl);
      case "windows-ota":
        return buildWindowsOtaListenerScript(originUrl, channelId);
      case "ide-gate":
        return buildIdeGateCliSnippet(originUrl, channelId);
      case "curl":
        return buildCurlSnippet(originUrl, channelId);
    }
  }, [activeTab, originUrl, channelId]);

  const handleApplyChannel = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = channelInput.trim().replace(/[^a-zA-Z0-9_-]/g, "") || "apex-main";
    setChannelInput(cleaned);
    onChangeChannelId(cleaned);
    setBridgeFeedback(`Subscribed to OTA channel "${cleaned}".`);
  };

  const handleSendPing = async () => {
    setPinging(true);
    setBridgeFeedback(null);
    try {
      const res = await fetch("/api/ota/ping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId, sourceApp: "Apex Blueprint" }),
      });
      if (res.ok) {
        setBridgeFeedback("Live OTA handshake broadcasted to all connected listeners.");
      } else {
        setBridgeFeedback("OTA ping failed to reach server.");
      }
    } catch {
      setBridgeFeedback("Network error while sending OTA ping.");
    } finally {
      setPinging(false);
    }
  };

  const handleSimulateExternalSubmission = async () => {
    setSimulating(true);
    setBridgeFeedback(null);
    const sample = SAMPLE_BLUEPRINTS[0];
    try {
      const res = await fetch("/api/ota/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: `${sample.projectName} (OTA Live)`,
          sourceApp: "Apex Blueprint (External OTA)",
          targetStack: sample.targetStack,
          blueprintVersion: "2.4.1",
          auditMode: "deterministic-static",
          channelId,
          blueprintContent: sample.content,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBridgeFeedback(data.error || "Simulated OTA submission failed.");
        return;
      }
      onAuditReceivedFromSim(data as AuditReport);
      setBridgeFeedback(
        `External OTA submission graded: ${(data as AuditReport).verdict} (${(data as AuditReport).totalScore.toFixed(1)}/100).`
      );
    } catch {
      setBridgeFeedback("Network error during live OTA test submission.");
    } finally {
      setSimulating(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeSnippet);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleDownloadActiveSnippet = () => {
    const filenameMap: Record<KitTab, string> = {
      "rn-comm": "apex-blueprint-rn-comm.ts",
      "ota-listener": "apex-ota-listener-client.ts",
      "apex-api": "submit-to-apex-judge.ts",
      webmcp: "apex-webmcp-pipeline.ts",
      "windows-ota": `apex-judge-ota-${channelId}.ps1`,
      "ide-gate": "apex-gate.mjs",
      curl: "apex-audit-curl.sh",
    };
    downloadTextFile(filenameMap[activeTab], activeSnippet);
  };

  const handleTriggerManualPoll = async () => {
    setPollingNow(true);
    try {
      await onManualPoll();
      setBridgeFeedback("OTA listener polled external evaluation payloads and synced official score.");
    } catch {
      setBridgeFeedback("Manual OTA poll failed.");
    } finally {
      setPollingNow(false);
    }
  };

  const handleRunRnCommModuleTest = async (scenario: "pass" | "reject") => {
    setRunningRnTest(scenario);
    setBridgeFeedback(null);

    const syntheticEnvSecret = ["sk", "-live-demo-redaction-fixture-00000000"].join("");
    const syntheticInlineSecret = [
      "AIza",
      "SyDemoRedactionFixture000000000000000",
    ].join("");

    const files =
      scenario === "pass"
        ? [
            {
              path: ".env.local",
              content: `EXPO_PUBLIC_VIBECODE_OPENAI_API_KEY="${syntheticEnvSecret}"`,
            },
            {
              path: "src/ARCHITECTURE.md",
              content: SAMPLE_BLUEPRINTS[0].content,
            },
            {
              path: "src/state/ledgerStore.ts",
              content: `// Individual Zustand primitive selectors; synthetic fixture verifies redaction before send\nconst sampleKeyRef = "${syntheticInlineSecret}";\nexport const selectBalance = (s: { balance: number }) => s.balance;\n`,
            },
            {
              path: "src/screens/WalletScreen.tsx",
              content: `import { Pressable, View, Text } from "react-native";\nimport { SafeAreaView } from "react-native-safe-area-context";\nexport function WalletScreen() { return <SafeAreaView><View><Pressable accessibilityLabel="Scan receipt"><Text>Scan</Text></Pressable></View></SafeAreaView>; }\n`,
            },
          ]
        : [
            {
              path: "src/screens/QuickScanScreen.tsx",
              content: SAMPLE_BLUEPRINTS[2].content,
            },
            {
              path: "VibeCodeInternalTool.ts",
              content: "// Forbidden internal tool file — excluded automatically by packager",
            },
          ];

    try {
      const result = await submitReactNativeAppForAudit({
        endpointUrl: auditEndpoint,
        projectName:
          scenario === "pass"
            ? "PulseLedger RN App (Comm Module)"
            : "SnapCalorie RN Draft (Comm Module)",
        blueprintVersion: scenario === "pass" ? "2.4.1" : "0.3.1",
        targetStack: "react-native-expo",
        artifactStage: scenario === "pass" ? "design-spec" : "code-implementation",
        auditMode: "deterministic-static",
        channelId,
        files,
      });

      setRnTestResult(result);
      onAuditReceivedFromSim(result.outcome.rawReport);
      setBridgeFeedback(
        result.outcome.status === "CERTIFIED_PASS"
          ? `RN Communication Module received Pass Certificate ${result.outcome.certificate.certificateId} (${result.outcome.score.toFixed(1)}/100).`
          : `RN Communication Module returned Improvement Checklist (${result.outcome.errorChecklist.length} findings · ${result.outcome.score.toFixed(1)}/100).`
      );
    } catch (err) {
      setBridgeFeedback(
        err instanceof Error ? err.message : "RN Communication Module test failed."
      );
    } finally {
      setRunningRnTest(null);
    }
  };

  const handleRunScopedPipelineTest = async () => {
    setTestingPipeline(true);
    setPipelineLog([]);
    const logs: PipelineStepLog[] = [];

    const rpc = async (
      method: string,
      params: Record<string, unknown>,
      leaseToken?: string
    ) => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (leaseToken) headers["X-Apex-Lease-Token"] = leaseToken;
      const res = await fetch("/api/mcp", {
        method: "POST",
        headers,
        body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method, params }),
      });
      const data = await res.json();
      return { status: res.status, data };
    };

    try {
      // Step 1: Prove out-of-stage free-for-all is blocked fail-closed
      const blocked = await rpc("tools/call", {
        name: "apex_submit_audit",
        arguments: { project_name: "Unauthorized", blueprint_content: "bypass attempt" },
      });
      logs.push({
        step: "1. Guardrail Check (No Lease)",
        stage: "INTAKE",
        outcome:
          blocked.status === 403 &&
          blocked.data?.error?.data?.errorCode === "CAPABILITY_OUT_OF_STAGE"
            ? "BLOCKED_EXPECTED"
            : "FAIL",
        detail:
          blocked.data?.error?.message || "Unexpectedly allowed out-of-stage tool.",
      });

      // Step 2: Open single-job scoped lease at INTAKE
      const opened = await rpc("tools/call", {
        name: "apex_session_open",
        arguments: { agent_id: "webmcp-pipeline-verifier", intent: "audit_and_compile" },
      });
      const leaseToken = opened.data?.result?.structuredContent?.lease_token as
        | string
        | undefined;
      logs.push({
        step: "2. Open Scoped Lease",
        stage: opened.data?.result?.stage || "AUDIT",
        outcome: leaseToken ? "PASS" : "FAIL",
        detail: leaseToken
          ? `Lease ${opened.data.result.structuredContent.lease_id} unlocked ONLY: ${(
              opened.data.result.nextAllowedTools || []
            ).join(", ")}`
          : "Failed to issue lease.",
      });

      if (leaseToken) {
        // Step 3: Submit gold blueprint in AUDIT window -> auto-advances to PICKUP
        const sample = SAMPLE_BLUEPRINTS[0];
        const graded = await rpc(
          "tools/call",
          {
            name: "apex_submit_audit",
            arguments: {
              project_name: `${sample.projectName} (WebMCP)`,
              target_stack: sample.targetStack,
              artifact_stage: sample.artifactStage,
              blueprint_version: sample.blueprintVersion,
              audit_mode: "deterministic-static",
              blueprint_content: sample.content,
            },
          },
          leaseToken
        );
        const verdict = graded.data?.result?.structuredContent?.verdict;
        const score = graded.data?.result?.structuredContent?.total_score;
        logs.push({
          step: "3. Independent Audit",
          stage: graded.data?.result?.stage || "PICKUP",
          outcome: verdict === "PASS" ? "PASS" : "FAIL",
          detail: `Graded ${verdict} (${score}/100) · Next stage: ${graded.data?.result?.stage}`,
        });

        // Step 4: Compile Dual-Plane Proof-Carrying Bundle at PICKUP
        const compiled = await rpc(
          "tools/call",
          { name: "apex_compile_dual_plane", arguments: {} },
          leaseToken
        );
        const syncGate = compiled.data?.result?.structuredContent?.sync_report?.fail_closed_gate;
        const digest = compiled.data?.result?.structuredContent?.blueprint_ir_json?.rfc8785_digest;
        logs.push({
          step: "4. Dual-Plane Pickup",
          stage: compiled.data?.result?.stage || "PICKUP",
          outcome: syncGate === "PASS" ? "PASS" : "FAIL",
          detail: `RFC-8785 Sync ${syncGate} (${String(digest || "").slice(0, 26)}...)`,
        });

        // Step 5: Close & revoke lease immediately
        const closed = await rpc(
          "tools/call",
          { name: "apex_session_close", arguments: {} },
          leaseToken
        );
        logs.push({
          step: "5. Close & Revoke Lease",
          stage: closed.data?.result?.stage || "CLOSED",
          outcome: closed.data?.result?.structuredContent?.closed ? "PASS" : "FAIL",
          detail: `Lease revoked (${closed.data?.result?.structuredContent?.steps_executed} steps). Zero lingering capabilities.`,
        });
      }

      setPipelineLog(logs);
      setBridgeFeedback("Scoped WebMCP fast-pipeline verification completed.");
    } catch {
      setBridgeFeedback("Could not reach /api/mcp during pipeline verification.");
    } finally {
      setTestingPipeline(false);
    }
  };

  const handleCopyEndpoint = async () => {
    try {
      await navigator.clipboard.writeText(auditEndpoint);
      setCopiedEndpoint(true);
      setTimeout(() => setCopiedEndpoint(false), 2000);
    } catch {
      setCopiedEndpoint(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            Over-The-Air (OTA) Communication Bridge
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Connect Apex Blueprint, any IDE, or a downloaded Windows/macOS desktop agent to Apex Judge over live HTTP + Server-Sent Events for instant verdicts and OS push alerts.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
          {notificationSupported && (
            <button
              type="button"
              onClick={onToggleNotifications}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                notificationsEnabled
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {notificationsEnabled ? (
                <Bell className="w-3.5 h-3.5" />
              ) : (
                <BellOff className="w-3.5 h-3.5" />
              )}
              {notificationsEnabled ? "OS Push Alerts On" : "Enable OS Push Alerts"}
            </button>
          )}

          <button
            type="button"
            onClick={handleSimulateExternalSubmission}
            disabled={simulating}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {simulating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            Test Apex Blueprint Submission
          </button>
        </div>
      </div>

      {/* Live Endpoint & Channel Configuration Bar */}
      <section
        aria-label="Live OTA Endpoints and Channel"
        className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-end"
      >
        <div className="lg:col-span-5 space-y-1.5">
          <p className="text-xs font-semibold text-slate-700">
            Submission Endpoint (POST JSON)
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 truncate">
              {auditEndpoint}
            </code>
            <button
              type="button"
              onClick={handleCopyEndpoint}
              aria-label="Copy submission endpoint URL"
              className="p-2 text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer shrink-0"
            >
              {copiedEndpoint ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <form onSubmit={handleApplyChannel} className="lg:col-span-4 space-y-1.5">
          <label
            htmlFor="ota-channel-input"
            className="block text-xs font-semibold text-slate-700"
          >
            Active OTA Channel ID
          </label>
          <div className="flex items-center gap-2">
            <input
              id="ota-channel-input"
              type="text"
              value={channelInput}
              onChange={(e) => setChannelInput(e.target.value)}
              className="flex-1 px-3 py-2 text-xs font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            <button
              type="submit"
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              Switch
            </button>
          </div>
        </form>

        <div className="lg:col-span-3 flex flex-col items-stretch lg:items-end gap-2">
          <div className="flex items-center justify-between lg:justify-end gap-2">
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full ${
                otaSnapshot.connectionState === "live-sse"
                  ? "bg-emerald-500"
                  : otaSnapshot.connectionState === "polling"
                  ? "bg-blue-500"
                  : "bg-amber-500"
              }`}
            />
            <span
              className={`text-xs font-medium ${
                otaSnapshot.connectionState === "live-sse"
                  ? "text-emerald-700"
                  : otaSnapshot.connectionState === "polling"
                  ? "text-blue-700"
                  : "text-amber-700"
              }`}
            >
              {otaSnapshot.connectionState === "live-sse"
                ? "Live SSE"
                : otaSnapshot.connectionState === "polling"
                ? `Polling (${otaSnapshot.pollCycles})`
                : sseConnected
                ? "SSE Connected"
                : "Connecting..."}
            </span>
            <select
              aria-label="OTA Listener Transport Mode"
              value={listenerMode}
              onChange={(e) => onChangeListenerMode(e.target.value as OtaTransportMode)}
              className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 focus:outline-none focus:border-blue-600"
            >
              <option value="auto">Auto (SSE + Poll)</option>
              <option value="sse">SSE Only</option>
              <option value="poll">Secure Poll</option>
            </select>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleTriggerManualPoll}
              disabled={pollingNow}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${pollingNow ? "animate-spin" : ""}`} />
              Poll Now
            </button>
            <button
              type="button"
              onClick={handleSendPing}
              disabled={pinging}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Radio className="w-3.5 h-3.5" />
              Test Ping
            </button>
          </div>
        </div>
      </section>

      {/* Official Quality Score Status Bar (Driven by OtaAuditListenerService) */}
      {otaSnapshot.officialStatus && (
        <section
          aria-label="Official OTA Quality Score Status"
          data-testid="ota-official-status-card"
          className="bg-white rounded-xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              aria-hidden="true"
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                otaSnapshot.officialStatus.verdict === "PASS"
                  ? "bg-emerald-600"
                  : otaSnapshot.officialStatus.verdict === "REVISE"
                  ? "bg-amber-500"
                  : "bg-red-600"
              }`}
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                Official Quality Score: {otaSnapshot.officialStatus.projectName}
              </p>
              <p className="text-xs text-slate-500 font-mono truncate">
                {otaSnapshot.officialStatus.auditId} · Source:{" "}
                {otaSnapshot.officialStatus.sourceApp} · Transport:{" "}
                {otaSnapshot.activeTransport.toUpperCase()}
                {otaSnapshot.officialStatus.certificateId
                  ? ` · Cert: ${otaSnapshot.officialStatus.certificateId}`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right">
              <p
                className={`text-base font-bold font-mono tabular-nums ${
                  otaSnapshot.officialStatus.verdict === "PASS"
                    ? "text-emerald-700"
                    : otaSnapshot.officialStatus.verdict === "REVISE"
                    ? "text-amber-700"
                    : "text-red-700"
                }`}
              >
                {otaSnapshot.officialStatus.score.toFixed(1)} /{" "}
                {otaSnapshot.officialStatus.maxScore} · {otaSnapshot.officialStatus.verdict}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onInspectAuditById(otaSnapshot.officialStatus!.auditId)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              Open Dossier
            </button>
          </div>
        </section>
      )}

      {bridgeFeedback && (
        <div
          role="status"
          className="rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs font-medium text-blue-900"
        >
          {bridgeFeedback}
        </div>
      )}

      {/* Split Workspace: Live Event Stream + Drop-in Integration Kits */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live OTA Stream Feed */}
        <section
          aria-label="Live Over-The-Air Event Stream"
          className="lg:col-span-5 bg-white rounded-xl border border-slate-200 flex flex-col"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Live OTA Stream</h2>
              <p className="text-xs text-slate-500 font-mono truncate max-w-[260px] mt-0.5">
                {streamEndpoint}
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {events.length} events
            </span>
          </div>

          <div
            data-testid="ota-event-list"
            className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto"
          >
            {events.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Waiting for incoming OTA traffic from Apex Blueprint or external clients.
              </div>
            ) : (
              events.map((evt) => (
                <div key={evt.id} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-800">
                      {evt.type}
                    </span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {new Date(evt.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{evt.message}</p>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11px] text-slate-400 font-mono">
                      channel: {evt.channelId}
                      {evt.score !== undefined ? ` · ${evt.score.toFixed(1)}/100` : ""}
                    </span>
                    {evt.auditId && evt.type === "audit.verdict" && (
                      <button
                        type="button"
                        onClick={() => onInspectAuditById(evt.auditId!)}
                        className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
                      >
                        Inspect Verdict
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Cross-App Connectors & Downloadable Windows Notifier */}
        <section
          aria-label="Cross-Application Integration Kits"
          className="lg:col-span-7 bg-white rounded-xl border border-slate-200 flex flex-col"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Plug-and-Play Connectors
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Works across web apps, local IDEs, and downloaded desktop executables.
              </p>
            </div>
            <a
              href={`/api/ota/download/windows-notifier?channel=${encodeURIComponent(channelId)}`}
              download
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download Windows Notifier (.ps1)
            </a>
          </div>

          <div className="px-5 pt-4 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Connector integration snippets"
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {(
                [
                  ["rn-comm", "RN Comm Module"],
                  ["ota-listener", "OTA Listener"],
                  ["apex-api", "Apex API"],
                  ["webmcp", "WebMCP"],
                  ["windows-ota", "Windows OTA"],
                  ["ide-gate", "IDE Gate"],
                  ["curl", "cURL"],
                ] as Array<[KitTab, string]>
              ).map(([tabId, label]) => (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tabId}
                  onClick={() => setActiveTab(tabId)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === tabId
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadActiveSnippet}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedCode ? "Copied" : "Copy"}
              </button>
            </div>
          </div>

          <div className="p-5">
            <pre className="text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4 overflow-x-auto leading-relaxed max-h-[390px]">
              {activeSnippet}
            </pre>
          </div>
        </section>
      </div>

      {/* Live React Native Communication Module Verification */}
      <section
        aria-label="React Native Communication Module Verification"
        className="bg-white rounded-xl border border-slate-200"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <PackageCheck className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                React Native Source Packager &amp; Evaluation Module
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Packages React Native source files, excludes .env / forbidden files, redacts inline secrets, hashes with RFC-8785 SHA-256, and returns a Pass Certificate or Error Checklist.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={runningRnTest !== null}
              onClick={() => handleRunRnCommModuleTest("pass")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {runningRnTest === "pass" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              Test RN Pass (Certificate)
            </button>
            <button
              type="button"
              disabled={runningRnTest !== null}
              onClick={() => handleRunRnCommModuleTest("reject")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {runningRnTest === "reject" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              )}
              Test RN Fail (Checklist)
            </button>
          </div>
        </div>

        {rnTestResult && (
          <div data-testid="rn-comm-result" className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5">
              <span className="font-mono text-slate-700">
                Packaged {rnTestResult.bundle.includedFiles.length} file(s) · Excluded{" "}
                {rnTestResult.bundle.excludedFiles.length} forbidden/secret file(s) · Redacted{" "}
                {rnTestResult.bundle.totalRedactedSecrets} inline secret(s)
              </span>
              <span className="font-mono text-slate-500">
                {rnTestResult.bundle.packageDigest.slice(0, 28)}...
              </span>
            </div>

            {rnTestResult.outcome.status === "CERTIFIED_PASS" ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-emerald-900">
                    CERTIFIED PASS — {rnTestResult.outcome.certificate.certificateId}
                  </p>
                  <span className="font-mono font-bold text-sm text-emerald-800 tabular-nums">
                    {rnTestResult.outcome.score.toFixed(1)} / {rnTestResult.outcome.maxScore}
                  </span>
                </div>
                <p className="text-xs text-emerald-900/90 leading-relaxed">
                  {rnTestResult.outcome.certificate.statement}
                </p>
                <p className="text-[11px] font-mono text-emerald-800">
                  Signature: {rnTestResult.outcome.certificate.signatureHash}
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-red-200 bg-red-50/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-red-900">
                    IMPROVEMENT REQUIRED — {rnTestResult.outcome.verdict} (
                    {rnTestResult.outcome.errorChecklist.length} Findings)
                  </p>
                  <span className="font-mono font-bold text-sm text-red-800 tabular-nums">
                    {rnTestResult.outcome.score.toFixed(1)} / {rnTestResult.outcome.maxScore}
                  </span>
                </div>
                <ul className="space-y-2">
                  {rnTestResult.outcome.errorChecklist.slice(0, 5).map((item) => (
                    <li
                      key={item.id}
                      className="text-xs bg-white border border-red-200/80 rounded-md px-3 py-2 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          [{item.ruleCode}] {item.title}
                        </span>
                        <span className="font-mono text-[11px] text-red-700 uppercase">
                          {item.zeroToleranceBlocker ? "BLOCKER" : item.severity}
                        </span>
                      </div>
                      <p className="text-slate-600">{item.actionRequired}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Machine Economy Fast-Lane Pipeline (Scoped WebMCP — Zero Free-For-All) */}
      <section
        aria-label="Scoped WebMCP Machine Pipeline"
        className="bg-white rounded-xl border border-slate-200"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <Cpu className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Machine Economy Pipeline (Scoped WebMCP · Zero Free-For-All)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Agents receive a single-job lease and unlock only the exact tool permitted at each window. Discovery:{" "}
                <span className="font-mono text-slate-700">{mcpManifestUrl}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={testingPipeline}
            onClick={handleRunScopedPipelineTest}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {testingPipeline ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            Run Scoped Agent Pipeline Test
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                num: "01",
                stage: "INTAKE",
                tools: "apex_session_open · apex_rubric_contract",
                note: "Order window: issues 5-min single-job lease. All audit & pickup tools stay hidden.",
              },
              {
                num: "02",
                stage: "AUDIT",
                tools: "apex_submit_audit",
                note: "Grading station: grades spec independently; routes to PICKUP (PASS) or REMEDIATE.",
              },
              {
                num: "03",
                stage: "REMEDIATE",
                tools: "apex_get_remediation_ir · apex_auto_tweak",
                note: "Unlocked ONLY on REJECT/REVISE. Returns strictly to AUDIT to prove >= 90.0 PASS.",
              },
              {
                num: "04",
                stage: "PICKUP & CLOSE",
                tools: "apex_compile_dual_plane · apex_session_close",
                note: "Unlocked ONLY on PASS. Hands off RFC-8785 Two-Plane bundle and revokes lease.",
              },
            ].map((win) => (
              <div
                key={win.stage}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-slate-900">{win.stage}</span>
                  <span className="text-slate-400">{win.num}</span>
                </div>
                <p className="text-[11px] font-mono text-blue-700 leading-snug">
                  {win.tools}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">{win.note}</p>
              </div>
            ))}
          </div>

          {pipelineLog.length > 0 && (
            <div
              data-testid="webmcp-pipeline-log"
              className="rounded-lg border border-slate-200 divide-y divide-slate-200 bg-white"
            >
              {pipelineLog.map((entry, idx) => (
                <div
                  key={idx}
                  className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldCheck
                      className={`w-3.5 h-3.5 shrink-0 ${
                        entry.outcome === "FAIL"
                          ? "text-red-600"
                          : "text-emerald-600"
                      }`}
                    />
                    <span className="font-semibold text-slate-900 whitespace-nowrap">
                      {entry.step}
                    </span>
                    <span className="text-slate-600 truncate">{entry.detail}</span>
                  </div>
                  <span
                    className={`font-mono font-semibold shrink-0 ${
                      entry.outcome === "FAIL"
                        ? "text-red-700"
                        : "text-emerald-700"
                    }`}
                  >
                    {entry.outcome} · {entry.stage}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
