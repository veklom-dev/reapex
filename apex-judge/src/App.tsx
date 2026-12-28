import { useCallback, useEffect, useRef, useState } from "react";
import {
  BookCheck,
  ClipboardList,
  Gauge,
  Menu,
  Plus,
  Radio,
  Scale,
  X,
} from "lucide-react";
import { AuditBench, type TweakBannerContext } from "./components/AuditBench";
import { OtaBridge } from "./components/OtaBridge";
import { SekedGate } from "./components/SekedGate";
import { StandardsCharter } from "./components/StandardsCharter";
import { VerdictDossier } from "./components/VerdictDossier";
import { VerdictLedger } from "./components/VerdictLedger";
import {
  OtaAuditListenerService,
  type OtaListenerSnapshot,
  type OtaTransportMode,
} from "./lib/otaListenerService";
import { syncScopedWebMcpTools } from "./lib/webMcpBridge";
import type {
  AuditReport,
  AuditSubmission,
  OtaEvent,
  TargetStack,
  TweakBlueprintResponse,
} from "./types/audit";

type NavView = "bench" | "ledger" | "ota" | "seked" | "standards";

interface ToastAlert {
  id: string;
  title: string;
  detail: string;
  tone: "pass" | "reject" | "info";
  auditId?: string;
}

const NAV_ITEMS: Array<{ id: NavView; label: string; icon: typeof Scale }> = [
  { id: "bench", label: "Audit Bench", icon: Scale },
  { id: "ledger", label: "Verdict Ledger", icon: ClipboardList },
  { id: "ota", label: "OTA Bridge", icon: Radio },
  { id: "seked", label: "SEKED Gate", icon: Gauge },
  { id: "standards", label: "Standards Charter", icon: BookCheck },
];

export default function App() {
  const [activeView, setActiveView] = useState<NavView>("bench");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [audits, setAudits] = useState<AuditReport[]>([]);
  const [loadingAudits, setLoadingAudits] = useState(true);
  const [selectedReport, setSelectedReport] = useState<AuditReport | null>(null);
  const [prefillSubmission, setPrefillSubmission] =
    useState<Partial<AuditSubmission> | null>(null);
  const [tweakBanner, setTweakBanner] = useState<TweakBannerContext | null>(null);
  const [benchMountKey, setBenchMountKey] = useState(0);

  const [defaultStack, setDefaultStack] = useState<TargetStack>(() => {
    try {
      const saved = localStorage.getItem("apex_judge_default_stack");
      if (
        saved === "react-native-expo" ||
        saved === "web-fullstack" ||
        saved === "systems-architecture" ||
        saved === "veklom-raft-api-mcp" ||
        saved === "spatial-kinetic-3d-ide"
      ) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return "react-native-expo";
  });

  const [channelId, setChannelId] = useState<string>(() => {
    try {
      return localStorage.getItem("apex_judge_channel_id") || "apex-main";
    } catch {
      return "apex-main";
    }
  });

  const [listenerMode, setListenerMode] = useState<OtaTransportMode>(() => {
    try {
      const saved = localStorage.getItem("apex_judge_ota_mode");
      if (saved === "auto" || saved === "sse" || saved === "poll") return saved;
    } catch {
      // Ignore storage errors
    }
    return "auto";
  });

  const [otaSnapshot, setOtaSnapshot] = useState<OtaListenerSnapshot>({
    channelId,
    connectionState: "idle",
    activeTransport: "none",
    officialStatus: null,
    latestReport: null,
    recentEvents: [],
    lastSyncAt: null,
    pollCycles: 0,
    errorMessage: null,
  });
  const [otaEvents, setOtaEvents] = useState<OtaEvent[]>([]);
  const [toast, setToast] = useState<ToastAlert | null>(null);

  const notificationSupported =
    typeof window !== "undefined" && "Notification" in window;
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      return window.Notification.permission === "granted";
    }
    return false;
  });

  const toastTimerRef = useRef<number | null>(null);
  const selectedReportIdRef = useRef<string | null>(null);
  const otaListenerRef = useRef<OtaAuditListenerService | null>(null);

  useEffect(() => {
    selectedReportIdRef.current = selectedReport?.id ?? null;
    window.scrollTo({ top: 0, behavior: "instant" });
    syncScopedWebMcpTools({ selectedReport });
  }, [selectedReport, activeView]);

  const showToast = useCallback((next: ToastAlert) => {
    setToast(next);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 5500);
  }, []);

  const fetchAudits = useCallback(async () => {
    try {
      const res = await fetch("/api/audits");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.audits)) {
        setAudits(data.audits as AuditReport[]);
      }
      if (Array.isArray(data.recentEvents)) {
        setOtaEvents((prev) => {
          const seen = new Set(prev.map((e) => e.id));
          const merged = [...prev];
          for (const evt of data.recentEvents as OtaEvent[]) {
            if (!seen.has(evt.id)) {
              merged.push(evt);
            }
          }
          return merged.slice(0, 40);
        });
      }
    } catch {
      // Initial fetch failure is non-fatal; user can retry or submit new audits
    } finally {
      setLoadingAudits(false);
    }
  }, []);

  useEffect(() => {
    fetchAudits();
  }, [fetchAudits]);

  useEffect(() => {
    try {
      localStorage.setItem("apex_judge_default_stack", defaultStack);
    } catch {
      // Ignore storage restrictions
    }
  }, [defaultStack]);

  useEffect(() => {
    try {
      localStorage.setItem("apex_judge_channel_id", channelId);
    } catch {
      // Ignore storage restrictions
    }
  }, [channelId]);

  useEffect(() => {
    try {
      localStorage.setItem("apex_judge_ota_mode", listenerMode);
    } catch {
      // Ignore storage restrictions
    }
  }, [listenerMode]);

  // Real-time OTA Listener Service (SSE stream with automatic secure polling fallback)
  useEffect(() => {
    const baseUrl =
      typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

    const listener = new OtaAuditListenerService({
      baseUrl,
      channelId,
      mode: listenerMode,
      pollIntervalMs: 8000,
      onOtaEvent: (evt) => {
        setOtaEvents((prev) => {
          if (prev.some((e) => e.id === evt.id)) return prev;
          return [evt, ...prev].slice(0, 40);
        });
      },
      onAuditReportReceived: (report, officialStatus) => {
        setAudits((prev) => [report, ...prev.filter((a) => a.id !== report.id)]);

        if (selectedReportIdRef.current !== report.id) {
          const verdictTitle = `${officialStatus.verdict} (${officialStatus.score.toFixed(
            1
          )}/${officialStatus.maxScore}) — ${officialStatus.projectName}`;
          showToast({
            id: `ota-${report.id}`,
            title: verdictTitle,
            detail: report.summary,
            tone: officialStatus.verdict === "PASS" ? "pass" : "reject",
            auditId: report.id,
          });
        }

        if (
          notificationsEnabled &&
          typeof window !== "undefined" &&
          "Notification" in window &&
          window.Notification.permission === "granted"
        ) {
          try {
            new window.Notification(`Apex Judge: ${officialStatus.verdict}`, {
              body: `${officialStatus.projectName} scored ${officialStatus.score.toFixed(1)}/100. ${report.summary}`,
            });
          } catch {
            // Ignore sandboxed notification restrictions
          }
        }
      },
    });

    otaListenerRef.current = listener;
    const unsubscribe = listener.subscribe((snap) => {
      setOtaSnapshot(snap);
    });
    listener.start();

    return () => {
      unsubscribe();
      listener.stop();
      otaListenerRef.current = null;
    };
  }, [channelId, listenerMode, notificationsEnabled, showToast]);

  const handleManualOtaPoll = useCallback(async () => {
    await otaListenerRef.current?.pollOnce();
    await fetchAudits();
  }, [fetchAudits]);

  const handleToggleNotifications = async () => {
    if (!notificationSupported) return;
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setNotificationsEnabled(result === "granted");
    } catch {
      setNotificationsEnabled(false);
    }
  };

  const handleAuditCompleted = (report: AuditReport) => {
    selectedReportIdRef.current = report.id;
    setAudits((prev) => [report, ...prev.filter((a) => a.id !== report.id)]);
    otaListenerRef.current?.ingestReport(report, false);
    setSelectedReport(report);
  };

  const handleAuditReceivedFromSim = (report: AuditReport) => {
    setAudits((prev) => [report, ...prev.filter((a) => a.id !== report.id)]);
    otaListenerRef.current?.ingestReport(report, false);
  };

  const handleDeleteAudit = async (id: string) => {
    setAudits((prev) => prev.filter((item) => item.id !== id));
    if (selectedReport?.id === id) {
      setSelectedReport(null);
    }
    try {
      await fetch(`/api/audits/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    } catch {
      fetchAudits();
    }
  };

  const handleInspectAuditById = async (auditId: string) => {
    const existing = audits.find((a) => a.id === auditId);
    if (existing) {
      setSelectedReport(existing);
      setActiveView("bench");
      return;
    }
    try {
      const res = await fetch(`/api/audits/${encodeURIComponent(auditId)}`);
      if (res.ok) {
        const report = (await res.json()) as AuditReport;
        setSelectedReport(report);
        setActiveView("bench");
      }
    } catch {
      // Ignore network errors
    }
  };

  const handleReAudit = (report: AuditReport) => {
    setPrefillSubmission({
      projectName: report.projectName,
      sourceApp: report.sourceApp,
      targetStack: report.targetStack,
      artifactStage: report.artifactStage,
      blueprintVersion: report.blueprintVersion,
      auditMode: report.auditMode,
      previousAuditId: report.id,
      previousScore: report.totalScore,
      blueprintContent: report.blueprintContent || report.blueprintPreview,
    });
    setTweakBanner(null);
    setBenchMountKey((k) => k + 1);
    setSelectedReport(null);
    setActiveView("bench");
  };

  const handleApplyTweak = (report: AuditReport, tweak: TweakBlueprintResponse) => {
    setPrefillSubmission({
      projectName: report.projectName,
      sourceApp: report.sourceApp,
      targetStack: report.targetStack,
      artifactStage: report.artifactStage,
      blueprintVersion: tweak.tweakedVersion,
      auditMode: tweak.mode,
      previousAuditId: report.id,
      previousScore: report.totalScore,
      blueprintContent: tweak.tweakedContent,
    });
    setTweakBanner({
      changesApplied: tweak.changesApplied,
      previousAuditId: report.id,
      previousScore: report.totalScore,
    });
    setBenchMountKey((k) => k + 1);
    setSelectedReport(null);
    setActiveView("bench");
  };

  const handleNavigate = (view: NavView) => {
    setSelectedReport(null);
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const handleStartNewAudit = () => {
    setSelectedReport(null);
    setPrefillSubmission(null);
    setTweakBanner(null);
    setBenchMountKey((k) => k + 1);
    setActiveView("bench");
    setMobileMenuOpen(false);
  };

  const passedCount = audits.filter((a) => a.verdict === "PASS").length;

  const currentBreadcrumbLabel = selectedReport
    ? `Verdict Dossier / ${selectedReport.id}`
    : NAV_ITEMS.find((item) => item.id === activeView)?.label || "Audit Bench";

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleStartNewAudit();
          }}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Apex Judge
        </a>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Primary Workspace Navigation" className="flex-1 p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id && !selectedReport;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 text-xs text-slate-600 space-y-2">
        {otaSnapshot.officialStatus && (
          <button
            type="button"
            onClick={() => handleInspectAuditById(otaSnapshot.officialStatus!.auditId)}
            aria-label={`Inspect official OTA score ${otaSnapshot.officialStatus.score.toFixed(1)} out of 100 for ${otaSnapshot.officialStatus.projectName}`}
            className="w-full text-left rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors p-2.5 space-y-1 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600">
                Official OTA Score
              </span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  otaSnapshot.officialStatus.verdict === "PASS"
                    ? "text-emerald-700"
                    : otaSnapshot.officialStatus.verdict === "REVISE"
                    ? "text-amber-700"
                    : "text-red-700"
                }`}
              >
                {otaSnapshot.officialStatus.score.toFixed(1)}/100 ·{" "}
                {otaSnapshot.officialStatus.verdict}
              </span>
            </div>
            <p className="text-[11px] text-slate-700 truncate font-medium">
              {otaSnapshot.officialStatus.projectName}
            </p>
          </button>
        )}
        <div className="flex items-center justify-between">
          <span>Certified (90+)</span>
          <span className="font-mono tabular-nums font-semibold text-slate-900">
            {passedCount} / {audits.length}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>OTA Listener</span>
          <span className="font-mono text-slate-900 truncate max-w-[125px]">
            {otaSnapshot.connectionState === "live-sse"
              ? `SSE · ${channelId}`
              : otaSnapshot.connectionState === "polling"
              ? `Poll · ${channelId}`
              : channelId}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-500 hidden sm:inline whitespace-nowrap">
                Apex Judge
              </span>
              <span aria-hidden="true" className="text-slate-300 hidden sm:inline">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {currentBreadcrumbLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {otaSnapshot.officialStatus && (
              <button
                type="button"
                data-testid="official-score-indicator"
                onClick={() => handleInspectAuditById(otaSnapshot.officialStatus!.auditId)}
                className={`hidden md:inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  otaSnapshot.officialStatus.verdict === "PASS"
                    ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-50"
                    : otaSnapshot.officialStatus.verdict === "REVISE"
                    ? "border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-50"
                    : "border-red-200 bg-red-50/70 text-red-900 hover:bg-red-50"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    otaSnapshot.officialStatus.verdict === "PASS"
                      ? "bg-emerald-600"
                      : otaSnapshot.officialStatus.verdict === "REVISE"
                      ? "bg-amber-500"
                      : "bg-red-600"
                  }`}
                />
                <span className="font-medium text-slate-700 max-w-[160px] truncate">
                  {otaSnapshot.officialStatus.projectName}
                </span>
                <span className="font-mono font-bold tabular-nums">
                  {otaSnapshot.officialStatus.score.toFixed(1)}/100
                </span>
                <span className="font-mono font-semibold">
                  {otaSnapshot.officialStatus.verdict}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleStartNewAudit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New Audit
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {selectedReport ? (
            <VerdictDossier
              report={selectedReport}
              onBack={() => setSelectedReport(null)}
              onReAudit={handleReAudit}
              onApplyTweak={handleApplyTweak}
            />
          ) : activeView === "bench" ? (
            <AuditBench
              key={benchMountKey}
              defaultStack={defaultStack}
              channelId={channelId}
              recentAudits={audits}
              prefillSubmission={prefillSubmission}
              tweakBanner={tweakBanner}
              onClearPrefill={() => setPrefillSubmission(null)}
              onDismissTweakBanner={() => setTweakBanner(null)}
              onAuditCompleted={handleAuditCompleted}
              onSelectAudit={(report) => setSelectedReport(report)}
            />
          ) : activeView === "ledger" ? (
            <VerdictLedger
              audits={audits}
              loading={loadingAudits}
              onSelectAudit={(report) => setSelectedReport(report)}
              onDeleteAudit={handleDeleteAudit}
              onStartNewAudit={handleStartNewAudit}
            />
          ) : activeView === "ota" ? (
            <OtaBridge
              channelId={channelId}
              onChangeChannelId={setChannelId}
              sseConnected={otaSnapshot.connectionState === "live-sse"}
              otaSnapshot={otaSnapshot}
              listenerMode={listenerMode}
              onChangeListenerMode={setListenerMode}
              onManualPoll={handleManualOtaPoll}
              events={otaEvents}
              notificationsEnabled={notificationsEnabled}
              notificationSupported={notificationSupported}
              onToggleNotifications={handleToggleNotifications}
              onInspectAuditById={handleInspectAuditById}
              onAuditReceivedFromSim={handleAuditReceivedFromSim}
            />
          ) : activeView === "seked" ? (
            <SekedGate channelId={channelId} />
          ) : (
            <StandardsCharter
              defaultStack={defaultStack}
              onChangeDefaultStack={setDefaultStack}
            />
          )}
        </main>
      </div>

      {/* Non-Intrusive Real-Time OTA Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 w-[340px] max-w-[calc(100vw-2.5rem)] bg-white border border-slate-200 rounded-xl shadow-lg p-4 space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <p
              className={`text-xs font-bold ${
                toast.tone === "pass"
                  ? "text-emerald-700"
                  : toast.tone === "reject"
                  ? "text-red-700"
                  : "text-blue-700"
              }`}
            >
              OTA Verdict · {toast.title}
            </p>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{toast.detail}</p>
          {toast.auditId && (
            <button
              type="button"
              onClick={() => {
                const targetId = toast.auditId!;
                setToast(null);
                handleInspectAuditById(targetId);
              }}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              Open Verdict Dossier
            </button>
          )}
        </div>
      )}
    </div>
  );
}
