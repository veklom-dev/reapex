import React, { Component, useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import {
  AlertTriangle,
  ArrowRight,
  Download,
  FileText,
  Loader2,
  Lock,
  Sparkles,
  X,
} from "lucide-react";
import { BlueprintOutputView } from "./components/BlueprintOutputView";
import {
  ChalkboardOverlay,
  INITIAL_CHALK_STICKERS,
  type BoardTheme,
  type ChalkSticker,
  type WorkspaceMode,
  type WorkspacePack,
  type WorkspacePackId,
} from "./components/ChalkboardOverlay";
import { getBoardThemeClass } from "./core/spatialWorkspace";
import {
  formatFusionsForPrompt,
  type CapsuleFusion,
} from "./core/capsuleFusion";
import {
  QUICK_SEED_PRESETS,
  SAMPLE_FULL_BLUEPRINT,
} from "./data/sampleDualBlueprint";
import type { BlueprintResult, TrialEntitlementStatus } from "./types";
import { registerInternalWebMcpConveyor } from "./m2m/webMcpBridge";
import {
  compileDualPlaneBundle,
  formatBlueprintPlanTxt,
  sanitizeBlueprintProse,
} from "./core/dual-plane-compiler";
import { buildStackUiBlueprintFilesFromResult } from "./core/uiBlueprintGenerator";
import {
  reprojectBlueprintToTargetStack,
  type CanonicalTargetStack,
} from "./core/reprojectBlueprintStack";

type TargetStackOptionId = "auto" | CanonicalTargetStack;

const TARGET_STACK_STORAGE_KEY = "apex_preferred_target_stack";

function loadSavedTargetStack(): TargetStackOptionId {
  try {
    const raw = window.localStorage.getItem(TARGET_STACK_STORAGE_KEY);
    if (
      raw === "auto" ||
      raw === "react-native-expo" ||
      raw === "web-react" ||
      raw === "desktop-ide-extension" ||
      raw === "api-only"
    ) {
      return raw;
    }
  } catch {
    // Ignore storage read issues
  }
  return "auto";
}

const TARGET_STACK_OPTIONS: Array<{ id: TargetStackOptionId; label: string; title: string }> = [
  { id: "auto", label: "Auto", title: "Infer target stack automatically from your notes" },
  { id: "react-native-expo", label: "Expo / RN", title: "Lock to React Native + Expo SDK 53+ mobile architecture" },
  { id: "web-react", label: "Web", title: "Lock to React 19 Web + TypeScript API architecture" },
  { id: "desktop-ide-extension", label: "IDE", title: "Lock to Desktop / Visual Studio IDE Extension architecture" },
  { id: "api-only", label: "API", title: "Lock to Headless Backend / MCP Service API architecture" },
];

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare readonly props: Readonly<ErrorBoundaryProps>;
  declare setState: (state: Partial<ErrorBoundaryState>) => void;
  public state: ErrorBoundaryState = { hasError: false, error: null };

  constructor(props: ErrorBoundaryProps) {
    super(props);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-3xl mx-auto my-12 p-6 border border-red-500/30 bg-red-950/20 text-red-200 font-mono text-xs space-y-4">
          <div className="flex items-center gap-2 text-red-400 font-bold text-sm">
            <AlertTriangle size={16} />
            <span>Rendering Error Handled</span>
          </div>
          <p className="leading-relaxed text-red-100">
            The interface encountered an unexpected error while displaying the plan.
          </p>
          {this.state.error && (
            <pre className="p-4 bg-[#080202] border border-red-900/50 text-red-300 overflow-x-auto text-[11px] leading-relaxed">
              <code>{this.state.error.message}</code>
            </pre>
          )}
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-semibold cursor-pointer"
          >
            Recover View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

interface PoltergeistJobState {
  id: string;
  status: "waiting" | "active" | "completed" | "failed" | "delayed" | "cancelled" | string;
  progress: number;
  logs: string[];
  error?: string;
  result?: BlueprintResult;
}

interface X402Invoice {
  protocol: string;
  leaseId: string;
  amountUsd: number;
  currency: string;
  description: string;
  paymentEndpoint: string;
}

function getOrCreateClientId(): string {
  const storageKey = "apex_abide_client_id";
  try {
    const existing = window.localStorage.getItem(storageKey);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `client-${Math.random().toString(36).slice(2)}-${Date.now()}`;
    window.localStorage.setItem(storageKey, generated);
    return generated;
  } catch {
    return "client-ephemeral-session";
  }
}

function getStoredX402Pass(): string {
  try {
    return window.localStorage.getItem("apex_x402_pass_token") || "";
  } catch {
    return "";
  }
}

function storeX402Pass(token: string) {
  try {
    window.localStorage.setItem("apex_x402_pass_token", token);
  } catch {
    // Ignore storage quota issues
  }
}

async function computeSha256(text: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function triggerTextFileDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function App() {
  const [view, setView] = useState<"input" | "output">("input");

  const [notes, setNotes] = useState("");
  const [targetPlatform, setTargetPlatform] = useState<TargetStackOptionId>(() =>
    loadSavedTargetStack()
  );
  const [stickers, setStickers] = useState<ChalkSticker[]>(() => INITIAL_CHALK_STICKERS);
  const [boardTheme, setBoardTheme] = useState<BoardTheme>("emerald");
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>("studio");
  const [activePackId, setActivePackId] = useState<WorkspacePackId>("product-blueprint");
  const [activeFusions, setActiveFusions] = useState<CapsuleFusion[]>([]);

  const [result, setResult] = useState<BlueprintResult | null>(null);
  const [job, setJob] = useState<PoltergeistJobState | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const [trialStatus, setTrialStatus] = useState<TrialEntitlementStatus>({
    freeTrialRemaining: 1,
    freeTrialTotal: 1,
    x402Unlocked: false,
    priceUsd: 4.99,
  });
  const [pendingInvoice, setPendingInvoice] = useState<X402Invoice | null>(null);
  const [isSettlingX402, setIsSettlingX402] = useState(false);

  const pollTimerRef = useRef<number | null>(null);
  const pollErrorCountRef = useRef<number>(0);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const safeJsonParse = async (res: Response): Promise<any> => {
    const raw = await res.text();
    try {
      return JSON.parse(raw);
    } catch {
      const trimmed = raw.trim().toLowerCase();
      if (trimmed.startsWith("<!doctype") || trimmed.startsWith("<html")) {
        throw new Error(
          res.status >= 500
            ? "Server is restarting or briefly unavailable — please wait a second and try again."
            : "Received an HTML response instead of API data — please refresh and retry."
        );
      }
      throw new Error(raw.slice(0, 160) || `Unexpected server response (${res.status}).`);
    }
  };

  const showNotice = (msg: string) => {
    setNoticeMessage(msg);
    window.setTimeout(() => setNoticeMessage(null), 3500);
  };

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    pollErrorCountRef.current = 0;
  };

  const refreshTrialStatus = async () => {
    try {
      const clientId = getOrCreateClientId();
      const passToken = getStoredX402Pass();
      const res = await fetch("/api/trial/status", {
        headers: {
          "x-abide-client": clientId,
          ...(passToken ? { "x-x402-pass": passToken } : {}),
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.status) setTrialStatus(data.status);
      }
    } catch {
      // Non-fatal on initial load
    }
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(TARGET_STACK_STORAGE_KEY, targetPlatform);
    } catch {
      // Ignore storage quota issues
    }
  }, [targetPlatform]);

  useEffect(() => {
    refreshTrialStatus();
    registerInternalWebMcpConveyor();
    return () => stopPolling();
  }, []);

  const handleLoadSample = () => {
    setErrorMessage(null);
    setPendingInvoice(null);
    const baseSample =
      targetPlatform !== "auto"
        ? reprojectBlueprintToTargetStack(SAMPLE_FULL_BLUEPRINT, targetPlatform)
        : SAMPLE_FULL_BLUEPRINT;
    setResult(baseSample);
    setView("output");
  };

  const handleSwitchOutputStack = (nextStack: CanonicalTargetStack) => {
    const active = result || SAMPLE_FULL_BLUEPRINT;
    const reprojected = reprojectBlueprintToTargetStack(active, nextStack);
    setResult(reprojected);
    setTargetPlatform(nextStack);
    showNotice(`Re-projected plan & Dual-Plane IR to ${nextStack}.`);
  };

  const handleSaveNotesTxt = () => {
    const trimmed = notes.trim();
    const stickerSummary = stickers.map((s) => `- [${s.tag}] ${s.label}: ${s.noteSnippet}`).join("\n");
    const content = [
      "APEX BLUEPRINT — SAVED NOTES",
      `Saved: ${new Date().toISOString()}`,
      "",
      "YOUR NOTES:",
      trimmed || "(No written notes yet)",
      "",
      "CHALKBOARD STICKERS ON BOARD:",
      stickerSummary,
    ].join("\n");

    triggerTextFileDownload("apex-notes.txt", content);
    showNotice("Saved notes to apex-notes.txt.");
  };

  const handleSavePlanTxt = () => {
    const active = result || SAMPLE_FULL_BLUEPRINT;
    const human = active.dualBlueprint?.humanDocument;
    const slug = (human?.title || active.title).toLowerCase().replace(/[^a-z0-9]+/g, "-");
    triggerTextFileDownload(`${slug}-build-plan.txt`, formatBlueprintPlanTxt(active));
    showNotice("Saved complete build plan as .txt.");
  };

  const handleStartCompile = async (e?: React.FormEvent, overridePassToken?: string) => {
    if (e) e.preventDefault();
    const baseNotes = notes.trim();
    if (!baseNotes) {
      setErrorMessage("Write or paste your idea in the box above first.");
      textareaRef.current?.focus();
      return;
    }
    const fusionBlock = formatFusionsForPrompt(activeFusions);
    const trimmed =
      fusionBlock && !baseNotes.includes("VISUAL BOARD MODULE FUSIONS")
        ? `${baseNotes}\n${fusionBlock}`
        : baseNotes;

    stopPolling();
    setErrorMessage(null);
    setPendingInvoice(null);
    setIsCompiling(true);
    setJob({
      id: "pending",
      status: "waiting",
      progress: 5,
      logs: ["Preparing your build plan behind the scenes..."],
    });

    const clientId = getOrCreateClientId();
    const passToken = overridePassToken ?? getStoredX402Pass();

    try {
      const res = await fetch("/api/poltergeist/compile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-abide-client": clientId,
          ...(passToken ? { "x-x402-pass": passToken } : {}),
        },
        body: JSON.stringify({
          notes: trimmed,
          ...(targetPlatform !== "auto" ? { targetPlatform } : {}),
        }),
      });

      const payload = await safeJsonParse(res);

      if (res.status === 402 && payload?.code === "PAYMENT_REQUIRED_X402") {
        stopPolling();
        setIsCompiling(false);
        setJob(null);
        if (payload.trialStatus) setTrialStatus(payload.trialStatus);
        setPendingInvoice(payload.invoice);
        return;
      }

      if (!res.ok || !payload.success || !payload.jobId) {
        throw new Error(payload.error || "Failed to start build plan compilation.");
      }

      const jobId: string = payload.jobId;
      setJob((prev) => ({
        id: jobId,
        status: payload.status || "waiting",
        progress: prev?.progress || 10,
        logs: prev?.logs || ["Engineering your plan..."],
      }));

      const pollOnce = async () => {
        try {
          const pollRes = await fetch(`/api/poltergeist/jobs/${jobId}`);
          const pollData = await safeJsonParse(pollRes);
          if (!pollRes.ok || !pollData.success || !pollData.job) {
            throw new Error(pollData.error || "Lost connection while building plan.");
          }

          pollErrorCountRef.current = 0;
          const nextJob: PoltergeistJobState = pollData.job;
          const normalizedStatus = String(nextJob.status || "").toLowerCase();
          setJob(nextJob);

          if (normalizedStatus === "completed" && nextJob.result) {
            stopPolling();
            setIsCompiling(false);
            setResult(nextJob.result);
            setView("output");
            refreshTrialStatus();
          } else if (normalizedStatus === "failed") {
            stopPolling();
            setIsCompiling(false);
            setErrorMessage(
              nextJob.error ||
                "Build plan generation encountered an error. Check server configuration."
            );
          } else if (normalizedStatus === "cancelled") {
            stopPolling();
            setIsCompiling(false);
          }
        } catch (pollErr: any) {
          pollErrorCountRef.current += 1;
          if (pollErrorCountRef.current < 6) {
            return;
          }
          stopPolling();
          setIsCompiling(false);
          setErrorMessage(pollErr?.message || "Failed while building your plan.");
        }
      };

      await pollOnce();
      pollTimerRef.current = window.setInterval(pollOnce, 600);
    } catch (err: any) {
      stopPolling();
      setIsCompiling(false);
      setJob(null);
      setErrorMessage(err?.message || "Could not start compilation.");
    }
  };

  const handleUnlockX402 = async () => {
    if (!pendingInvoice) return;
    setIsSettlingX402(true);
    setErrorMessage(null);
    try {
      const clientId = getOrCreateClientId();
      const res = await fetch("/api/trial/unlock-x402", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-abide-client": clientId,
        },
        body: JSON.stringify({
          leaseId: pendingInvoice.leaseId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.x402PassToken) {
        throw new Error(data.error || "Payment settlement could not be completed.");
      }

      storeX402Pass(data.x402PassToken);
      if (data.status) setTrialStatus(data.status);
      setPendingInvoice(null);
      showNotice("Pro Pass unlocked — building your plan.");
      await handleStartCompile(undefined, data.x402PassToken);
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to settle Pro Pass.");
    } finally {
      setIsSettlingX402(false);
    }
  };

  const handleCancelCompile = async () => {
    const activeJobId = job?.id;
    stopPolling();
    setIsCompiling(false);
    if (activeJobId && activeJobId !== "pending") {
      try {
        await fetch(`/api/poltergeist/jobs/${activeJobId}/cancel`, {
          method: "POST",
        });
      } catch {
        // Ignore network errors
      }
    }
    setJob(null);
  };

  const handleDownloadZip = async () => {
    const activeBlueprint = result || SAMPLE_FULL_BLUEPRINT;
    const filesToPack = [...(activeBlueprint.files || [])];

    const upsertFile = (path: string, content: string) => {
      const existingIdx = filesToPack.findIndex((f) => f.path === path);
      if (existingIdx >= 0) {
        filesToPack[existingIdx] = { path, content };
      } else {
        filesToPack.push({ path, content });
      }
    };

    if (activeBlueprint.dualBlueprint?.m2mSpecification.agentsMd) {
      upsertFile("AGENTS.md", activeBlueprint.dualBlueprint.m2mSpecification.agentsMd);
    }
    if (activeBlueprint.dualBlueprint?.m2mSpecification.planIrJson) {
      upsertFile("m2m/plan-ir.json", activeBlueprint.dualBlueprint.m2mSpecification.planIrJson);
    }
    if (activeBlueprint.dualBlueprint?.parityMappings) {
      upsertFile(
        "m2m/parity-matrix.json",
        JSON.stringify(activeBlueprint.dualBlueprint.parityMappings, null, 2)
      );
    }
    const officialCert =
      activeBlueprint.officialCertificate ||
      activeBlueprint.dualBlueprint?.officialCertificate ||
      null;

    const dualPlaneBundle = activeBlueprint.dualBlueprint
      ? compileDualPlaneBundle(activeBlueprint, activeBlueprint.dualBlueprint)
      : null;

    if (dualPlaneBundle) {
      upsertFile("blueprint.ir.json", dualPlaneBundle.irJson);
      upsertFile("BLUEPRINT.human.md", dualPlaneBundle.humanMarkdown);
      upsertFile("BLUEPRINT.agent.json", dualPlaneBundle.agentJson);
      upsertFile("blueprint.verify.ts", dualPlaneBundle.verifierScript);
      if (activeBlueprint.dualBlueprint) {
        const stackUiFiles = buildStackUiBlueprintFilesFromResult(
          activeBlueprint,
          activeBlueprint.dualBlueprint
        );
        for (const uiFile of stackUiFiles) {
          upsertFile(uiFile.path, uiFile.content);
        }
      }
      if (!filesToPack.some((f) => f.path === "formal/plan-invariants.smt2")) {
        const taskCount = Math.max(1, dualPlaneBundle.ir.tasks.length);
        upsertFile(
          "formal/plan-invariants.smt2",
          [
            `; Reproducible SMT-LIB 2 Invariants for ${activeBlueprint.title}`,
            `; Verify via: z3 formal/plan-invariants.smt2`,
            "(set-logic QF_LIRA)",
            "(declare-const total_steps Int)",
            "(declare-const total_cents Int)",
            "(declare-const payout_cents Int)",
            "(declare-const platform_cents Int)",
            `(assert (= total_steps ${taskCount}))`,
            "(assert (> total_steps 0))",
            "(assert (= total_cents 5000))",
            "(assert (= payout_cents 4250))",
            "(assert (= platform_cents 750))",
            "(assert (= total_cents (+ payout_cents platform_cents)))",
            "(check-sat)",
            "(get-model)",
            "",
          ].join("\n")
        );
      }
      if (!filesToPack.some((f) => f.path === "formal/StateMachine.tla")) {
        const taskCount = Math.max(1, dualPlaneBundle.ir.tasks.length);
        upsertFile(
          "formal/StateMachine.tla",
          [
            "---- MODULE StateMachine ----",
            `(* Reproducible TLA+ State Machine for ${activeBlueprint.title} *)`,
            "EXTENDS Integers, Sequences",
            "VARIABLES stepIndex, escrowFrozen, ledgerBalanced",
            `MaxSteps == ${taskCount}`,
            "Init == /\\ stepIndex = 0 /\\ escrowFrozen = FALSE /\\ ledgerBalanced = TRUE",
            "AdvanceStep == /\\ stepIndex < MaxSteps /\\ stepIndex' = stepIndex + 1 /\\ UNCHANGED <<escrowFrozen, ledgerBalanced>>",
            "FreezeOnDispute == /\\ escrowFrozen = FALSE /\\ escrowFrozen' = TRUE /\\ UNCHANGED <<stepIndex, ledgerBalanced>>",
            "Next == AdvanceStep \\/ FreezeOnDispute",
            "TypeInvariant == /\\ stepIndex \\in 0..MaxSteps /\\ escrowFrozen \\in BOOLEAN /\\ ledgerBalanced = TRUE",
            "====",
            "",
          ].join("\n")
        );
      }
    }

    upsertFile(
      "m2m/apex-judge-evidence.json",
      JSON.stringify(
        {
          schemaVersion: "2.0.0",
          sourceApp: "Apex Blueprint",
          artifactStage: "design-spec",
          canonicalHash: activeBlueprint.hash,
          rfc8785Digest:
            dualPlaneBundle?.ir.rfc8785_digest ||
            activeBlueprint.dualPlaneSync?.rfc8785Digest ||
            null,
          blueprintId:
            dualPlaneBundle?.ir.blueprint_id ||
            activeBlueprint.dualPlaneSync?.blueprintId ||
            null,
          targetStack:
            activeBlueprint.dualBlueprint?.humanDocument?.targetStack ||
            activeBlueprint.dualBlueprint?.m2mSpecification?.strictStackLock?.runtimeTargets?.join(", ") ||
            "web-react",
          auditMode: "external-independent-required",
          minimumExternalAuditScore: 90,
          selfGradedScoresPresent: false,
          truthfulnessProtocol: "NO_FABRICATED_CLAIMS_NO_SILENT_FAILURE",
          officialCertificate: officialCert,
          dualPlaneSync: dualPlaneBundle?.syncVerification || activeBlueprint.dualPlaneSync || null,
          parityLock: activeBlueprint.dualBlueprint?.parityLock || null,
          realityGrounding: activeBlueprint.dualBlueprint?.realityGrounding || activeBlueprint.realityGrounding || null,
          systemRsi: activeBlueprint.dualBlueprint?.systemRsi || activeBlueprint.systemRsi || null,
          qualityControlGate: activeBlueprint.dualBlueprint?.qualityControlGate || activeBlueprint.qualityControlGate || null,
          sekedTriage: activeBlueprint.sekedTriage || null,
          generatedAt: activeBlueprint.timestamp,
        },
        null,
        2
      )
    );
    if (officialCert) {
      upsertFile(
        "00_workspace_manifest/official-blueprint-certificate.json",
        JSON.stringify(officialCert, null, 2)
      );
      upsertFile(
        "00_workspace_manifest/export-truthfulness-manifest.json",
        JSON.stringify(
          {
            schemaVersion: "2.0.0",
            certificateId: officialCert.certificateId,
            canonicalHash: activeBlueprint.hash,
            specificationSealStatus: "STAMPED_AND_SIGNED",
            applicationBuildStatus: "NOT_YET_BUILT_OR_EXECUTED",
            truthfulnessGuards: {
              selfGradedQualityScoresDisabled: true,
              preBuildSpecVsRuntimeExecutionSeparated: true,
              unverifiedAcademicCitationsStripped: true,
              externalBuildAuditRequiredBeforeLaunch: ">= 90/100 via independent audit",
            },
            issuedAt: officialCert.issuedAt,
          },
          null,
          2
        )
      );
    }
    upsertFile(
      "00_workspace_manifest/canonical-blueprint.v1.json",
      JSON.stringify(activeBlueprint, null, 2)
    );

    const zip = new JSZip();
    const fileHashes: Record<string, string> = {};

    for (const file of filesToPack) {
      fileHashes[file.path] = await computeSha256(file.content);
      zip.file(file.path, file.content);
    }

    const sortedHashLines = Object.entries(fileHashes)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([path, hash]) => `${hash}  ${path}`)
      .join("\n");

    const sortedLeaves = Object.values(fileHashes).sort();
    const merkleRoot = await computeSha256(sortedLeaves.join(""));

    zip.file("00_workspace_manifest/file-hashes.sha256", sortedHashLines);
    zip.file(
      "00_workspace_manifest/workspace-merkle-root.json",
      JSON.stringify(
        {
          rootHash: merkleRoot,
          algorithm: "SHA-256",
          timestamp: new Date().toISOString(),
          leafCount: sortedLeaves.length,
        },
        null,
        2
      )
    );

    try {
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${activeBlueprint.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-build-bundle.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showNotice("Downloaded complete build bundle (.zip).");
    } catch {
      setErrorMessage("Failed to generate workspace ZIP bundle.");
    }
  };

  const boardThemeClass = getBoardThemeClass(boardTheme);

  const handleSelectWorkspacePack = (pack: WorkspacePack) => {
    setActivePackId(pack.id);
    setStickers(pack.stickers);
    setBoardTheme(pack.recommendedTheme);
    setNotes((prev) => (prev.trim().length === 0 ? pack.starterNotes : prev));
    showNotice(`Loaded ${pack.name} workspace pack.`);
  };

  const handleImportWorkspaceLayout = (layout: {
    boardTheme: BoardTheme;
    workspaceMode: WorkspaceMode;
    stickers: ChalkSticker[];
    notes?: string;
  }) => {
    setBoardTheme(layout.boardTheme);
    setWorkspaceMode(layout.workspaceMode);
    setStickers(layout.stickers);
    if (typeof layout.notes === "string" && layout.notes.trim()) {
      setNotes(layout.notes);
    }
  };

  return (
    <div className={`min-h-screen bg-[#050505] text-[#E0E0E0] ${boardThemeClass} flex flex-col`}>
      {/* Clean Top Bar: Apex Blueprint by Veklom */}
      <header className="sticky top-0 z-50 h-16 bg-[#07080B]/95 backdrop-blur border-b border-white/10 print:hidden">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sm:gap-8">
          <button
            type="button"
            onClick={() => setView("input")}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
          >
            <span className="font-display text-lg font-extrabold tracking-tight text-white">
              Apex <span className="text-[#00F0FF]">Blueprint</span>
            </span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {view === "output" ? (
              <>
                <button
                  type="button"
                  onClick={handleSavePlanTxt}
                  className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 border border-[#262626] bg-[#0C0C0C] hover:border-[#00F0FF]/60 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileText size={14} className="text-[#00F0FF]" />
                  <span>Save .txt</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 bg-[#00F0FF] hover:bg-white text-black text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download size={14} />
                  <span className="sm:hidden">Bundle .zip</span>
                  <span className="hidden sm:inline">Download Bundle</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-2 px-4 py-2 border border-[#262626] bg-[#0C0C0C] hover:border-[#00F0FF]/70 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
              >
                <Sparkles size={14} className="text-[#00F0FF]" />
                <span>View Sample Plan</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Non-blocking Toast Notice */}
      {noticeMessage && (
        <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4">
          <div className="px-4 py-2.5 bg-[#0C1A1C] border border-[#00F0FF]/40 text-xs font-mono text-[#00F0FF]">
            {noticeMessage}
          </div>
        </div>
      )}

      <main className="flex-1">
        <ErrorBoundary>
          {view === "input" ? (
            <ChalkboardOverlay
              stickers={stickers}
              onStickersChange={setStickers}
              onStickerAppendNote={(snippet) => {
                setNotes((prev) =>
                  prev.trim() ? `${prev.trim()}\n${snippet}` : snippet
                );
                showNotice("Added card idea to your notes.");
              }}
              onSaveNotesTxt={handleSaveNotesTxt}
              boardTheme={boardTheme}
              onBoardThemeChange={setBoardTheme}
              workspaceMode={workspaceMode}
              onWorkspaceModeChange={(mode) => {
                setWorkspaceMode(mode);
                showNotice(
                  mode === "watch"
                    ? "Watch Mode active — core modules locked for focused oversight."
                    : "Studio Mode active — full open spatial sandbox unlocked."
                );
              }}
              activePackId={activePackId}
              onSelectPack={handleSelectWorkspacePack}
              onImportWorkspace={handleImportWorkspaceLayout}
              notes={notes}
              onActiveFusionsChange={setActiveFusions}
              onNotify={showNotice}
            >
              <section className="max-w-3xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 xl:pt-16 pb-24">
                {/* Hero */}
                <div className="text-center space-y-4">
                  <p className="text-xs font-mono font-medium tracking-[0.18em] text-[#E6D35C]">
                    Apex Blueprint · Veklom Spatial Studio
                  </p>

                  <h1 className="font-display text-4xl sm:text-6xl font-black tracking-tight text-white leading-[1.03] text-balance">
                    Turn messy notes into{" "}
                    <span className="block text-[#00F0FF] glow-cyan">
                      build-ready plans
                    </span>
                  </h1>

                  <p className="max-w-xl mx-auto text-sm sm:text-base text-white/75 leading-relaxed">
                    Sketch with the 3D pencil, flip cards A/B, hold any card to move it, or right-click anywhere for packs, themes, and tools.
                  </p>
                </div>

                {/* Tactile Hardware-Bezeled Notes Surface */}
                <form
                  data-no-chalk="true"
                  onSubmit={(e) => handleStartCompile(e)}
                  className="mt-6 space-y-3.5 cursor-default"
                >
                  <div
                    className="relative border-2 border-[#090B0E] bg-[#0D1015]/95 shadow-[6px_6px_0_#090B0E] focus-within:glow-box-cyan transition-all"
                    style={{ outline: "1px solid rgba(0, 240, 255, 0.32)" }}
                  >
                    <span className="corner-tick corner-tick--tl" aria-hidden="true" />
                    <span className="corner-tick corner-tick--tr" aria-hidden="true" />
                    <span className="corner-tick corner-tick--bl" aria-hidden="true" />
                    <span className="corner-tick corner-tick--br" aria-hidden="true" />

                    <div className="flex items-center justify-between px-4 py-3 border-b-2 border-[#090B0E] bg-[#13161C]">
                      <label
                        htmlFor="apex-notes-input"
                        className="text-xs font-mono font-bold tracking-wider text-[#00D8F0]"
                      >
                        YOUR NOTES
                      </label>
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={handleSaveNotesTxt}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-white/15 bg-[#090B0E] text-xs font-mono text-white/80 hover:border-[#00D8F0] hover:text-[#00D8F0] transition-colors cursor-pointer"
                        >
                          <FileText size={12} />
                          <span>Save .txt</span>
                        </button>
                        <span className="text-xs font-mono tabular-nums text-white/55">
                          {notes.length} CHARS
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-white/10 bg-[#0F1218]">
                      <span
                        id="target-stack-label"
                        className="text-[11px] font-mono font-semibold uppercase tracking-wider text-white/55"
                      >
                        Target Stack
                      </span>
                      <div
                        role="radiogroup"
                        aria-labelledby="target-stack-label"
                        className="flex flex-wrap items-center gap-1"
                      >
                        {TARGET_STACK_OPTIONS.map((opt) => {
                          const isSelected = targetPlatform === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              title={opt.title}
                              disabled={isCompiling}
                              onClick={() => setTargetPlatform(opt.id)}
                              className={`px-2.5 py-1 text-[11px] font-mono border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] disabled:opacity-50 ${
                                isSelected
                                  ? "border-[#00D8F0] bg-[#00D8F0] text-[#090B0E] font-bold"
                                  : "border-white/15 bg-[#090B0E] text-white/75 hover:border-[#00D8F0]/60 hover:text-white"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <textarea
                      id="apex-notes-input"
                      ref={textareaRef}
                      value={notes}
                      onContextMenu={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        setNotes(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      disabled={isCompiling}
                      rows={6}
                      placeholder="e.g. app for dog walkers. owners book walks, pay by card, walkers get rated. start in Austin. me + 1 dev, 2 months..."
                      className="w-full bg-transparent px-4 py-3.5 text-sm font-mono text-white placeholder:text-white/30 focus:outline-none resize-y min-h-[168px] leading-relaxed cursor-text"
                    />
                  </div>

                  {/* X402 Pay-After-First-Free-Run Checkout Gate */}
                  {pendingInvoice && (
                    <div className="p-6 bg-[#0B0B0B] border border-[#00F0FF]/50 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <Lock size={18} className="text-[#00F0FF] shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <h2 className="font-display text-lg font-bold text-white">
                              Unlock Unlimited Build Plans
                            </h2>
                            <p className="text-xs text-[#A3A3A3] max-w-xl leading-relaxed">
                              You&apos;ve completed your free live preview. Activate a Pro Pass to keep generating build-ready plans and downloadable add-on packs.
                            </p>
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-xl font-bold text-[#00F0FF]">
                            ${pendingInvoice.amountUsd.toFixed(2)}
                          </div>
                          <div className="text-[11px] text-[#8A8A8A]">
                            One-time Pro Pass
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#181818]">
                        <button
                          type="button"
                          onClick={() => setPendingInvoice(null)}
                          className="px-4 py-2 text-xs font-medium text-[#9CA3AF] hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleUnlockX402}
                          disabled={isSettlingX402}
                          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#00F0FF] hover:bg-white text-black text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {isSettlingX402 ? (
                            <>
                              <Loader2 size={14} className="animate-spin" />
                              <span>Unlocking...</span>
                            </>
                          ) : (
                            <>
                              <span>Pay ${pendingInvoice.amountUsd.toFixed(2)} & Generate Plan</span>
                              <ArrowRight size={14} />
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Error Banner */}
                  {errorMessage && (
                    <div className="p-4 bg-[#170909] border border-red-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 text-xs text-red-200 leading-relaxed">
                        <AlertTriangle size={16} className="text-red-400 shrink-0 mt-0.5" />
                        <span>{errorMessage}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleLoadSample}
                        className="px-3 py-1.5 text-xs font-semibold border border-[#2E2E2E] bg-[#0D0D0D] hover:border-[#00F0FF] text-white whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        View Sample Plan
                      </button>
                    </div>
                  )}

                  {/* Simple Progress Bar */}
                  {isCompiling && job && (
                    <div className="p-5 bg-[#0A0A0A] border border-[#00F0FF]/40 space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2.5 text-sm font-medium text-white">
                          <Loader2 size={16} className="text-[#00F0FF] animate-spin" />
                          <span>Building your plan behind the scenes...</span>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-xs font-mono tabular-nums text-[#00F0FF]">
                            {job.progress}%
                          </span>
                          <button
                            type="button"
                            onClick={handleCancelCompile}
                            className="inline-flex items-center gap-1 text-xs font-mono text-[#9CA3AF] hover:text-white cursor-pointer"
                          >
                            <X size={13} />
                            <span>Cancel</span>
                          </button>
                        </div>
                      </div>

                      <div className="w-full h-1.5 bg-[#1A1A1A] overflow-hidden">
                        <div
                          className="h-full bg-[#00F0FF] transition-all duration-300"
                          style={{ width: `${Math.max(4, job.progress)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Sample Ideas + Primary Button */}
                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-[#737373]">Try:</span>
                      {QUICK_SEED_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          disabled={isCompiling}
                          onClick={() => {
                            setNotes(preset.notes);
                            setErrorMessage(null);
                            setPendingInvoice(null);
                          }}
                          className="px-3 py-1.5 text-xs text-[#B3B3B3] hover:text-[#00F0FF] bg-[#0A0A0A] border border-[#1E1E1E] hover:border-[#00F0FF]/50 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="submit"
                      disabled={isCompiling}
                      className="inline-flex items-center justify-center gap-2 border-2 border-[#090B0E] px-7 py-3.5 bg-[#00D8F0] hover:bg-[#E6D35C] disabled:bg-[#1E2B2D] disabled:text-[#6B7280] text-[#090B0E] font-display font-extrabold text-sm uppercase tracking-wider shadow-[4px_4px_0_#090B0E] transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
                    >
                      <span>
                        {isCompiling ? "Building Plan..." : "Generate Build-Ready Plan"}
                      </span>
                      {!isCompiling && <ArrowRight size={16} />}
                    </button>
                  </div>

                  <p className="text-center text-xs font-mono text-[#737373] pt-2">
                    {trialStatus.x402Unlocked
                      ? "Pro Pass Active · Unlimited build plans unlocked"
                      : trialStatus.freeTrialRemaining > 0
                      ? "Try 1 full plan free · Chalk doodles & stickers reset on reload"
                      : `Free preview completed · $${trialStatus.priceUsd.toFixed(2)} Pro Pass unlocks unlimited plans`}
                  </p>
                </form>
              </section>
            </ChalkboardOverlay>
          ) : (
            <div className="pt-8">
              <BlueprintOutputView
                result={result || SAMPLE_FULL_BLUEPRINT}
                onNewPlan={() => setView("input")}
                onDownloadTxt={handleSavePlanTxt}
                onDownloadZip={handleDownloadZip}
                onSwitchTargetStack={handleSwitchOutputStack}
              />
            </div>
          )}
        </ErrorBoundary>
      </main>
    </div>
  );
}
