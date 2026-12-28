import { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileUp,
  FolderUp,
  Loader2,
  Scale,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  ingestUploadedBundle,
  type BundleIngestionResult,
  type RawUploadedFile,
} from "../lib/bundleIngestion";
import { buildBlueprintFilename, downloadTextFile } from "../lib/exportBlueprint";
import { SAMPLE_BLUEPRINTS, type SampleBlueprint } from "../lib/sampleBlueprints";
import {
  ARTIFACT_STAGES,
  STACK_PROFILES,
  ZERO_TOLERANCE_GATES,
} from "../lib/standardsCatalog";
import type {
  ArtifactStage,
  AuditMode,
  AuditReport,
  AuditSubmission,
  TargetStack,
} from "../types/audit";

export interface TweakBannerContext {
  changesApplied: string[];
  previousAuditId: string;
  previousScore: number;
}

interface AuditBenchProps {
  defaultStack: TargetStack;
  channelId: string;
  recentAudits: AuditReport[];
  prefillSubmission: Partial<AuditSubmission> | null;
  tweakBanner: TweakBannerContext | null;
  onClearPrefill: () => void;
  onDismissTweakBanner: () => void;
  onAuditCompleted: (report: AuditReport) => void;
  onSelectAudit: (report: AuditReport) => void;
}

const STAGE_ORDER: ArtifactStage[] = [
  "design-spec",
  "implementation-plan",
  "code-implementation",
  "agent-skill",
];

export function AuditBench({
  defaultStack,
  channelId,
  recentAudits,
  prefillSubmission,
  tweakBanner,
  onClearPrefill,
  onDismissTweakBanner,
  onAuditCompleted,
  onSelectAudit,
}: AuditBenchProps) {
  const [projectName, setProjectName] = useState(
    prefillSubmission?.projectName ?? ""
  );
  const [sourceApp, setSourceApp] = useState(
    prefillSubmission?.sourceApp ?? "Apex Blueprint"
  );
  const [targetStack, setTargetStack] = useState<TargetStack>(
    prefillSubmission?.targetStack ?? defaultStack
  );
  const [artifactStage, setArtifactStage] = useState<ArtifactStage>(
    prefillSubmission?.artifactStage ?? "design-spec"
  );
  const [blueprintVersion, setBlueprintVersion] = useState(
    prefillSubmission?.blueprintVersion ?? "1.0.0"
  );
  const [auditMode, setAuditMode] = useState<AuditMode>(
    prefillSubmission?.auditMode ?? "hybrid-ai"
  );
  const [blueprintContent, setBlueprintContent] = useState(
    prefillSubmission?.blueprintContent ?? ""
  );
  const [callbackWebhookUrl, setCallbackWebhookUrl] = useState(
    prefillSubmission?.callbackWebhookUrl ?? ""
  );
  const [previousAuditId, setPreviousAuditId] = useState<string | undefined>(
    prefillSubmission?.previousAuditId
  );
  const [previousScore, setPreviousScore] = useState<number | undefined>(
    prefillSubmission?.previousScore
  );
  const [showAdvancedOta, setShowAdvancedOta] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedBlueprint, setCopiedBlueprint] = useState(false);
  const [bundleSummary, setBundleSummary] = useState<BundleIngestionResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorHint, setErrorHint] = useState<string | null>(null);
  const [offerStaticFallback, setOfferStaticFallback] = useState(false);

  const folderInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const wordCount = blueprintContent.trim()
    ? blueprintContent.trim().split(/\s+/).length
    : 0;

  const handleCopyBlueprint = async () => {
    if (!blueprintContent.trim()) return;
    try {
      await navigator.clipboard.writeText(blueprintContent);
      setCopiedBlueprint(true);
      setTimeout(() => setCopiedBlueprint(false), 2000);
    } catch {
      setCopiedBlueprint(false);
    }
  };

  const handleDownloadBlueprint = () => {
    if (!blueprintContent.trim()) return;
    const filename = buildBlueprintFilename(
      projectName || "upgraded-blueprint",
      blueprintVersion
    );
    downloadTextFile(filename, blueprintContent);
  };

  const handleLoadSample = (sample: SampleBlueprint) => {
    setProjectName(sample.projectName);
    setSourceApp(sample.sourceApp);
    setTargetStack(sample.targetStack);
    setArtifactStage(sample.artifactStage);
    setBlueprintVersion(sample.blueprintVersion);
    setBlueprintContent(sample.content);
    setPreviousAuditId(undefined);
    setPreviousScore(undefined);
    setBundleSummary(null);
    setErrorMessage(null);
    setErrorHint(null);
    onClearPrefill();
    onDismissTweakBanner();
  };

  const handleIngestSelectedFiles = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    try {
      const filesArray = Array.from(fileList);
      const rawFiles: RawUploadedFile[] = await Promise.all(
        filesArray.map(async (file) => {
          const withRel = file as File & { webkitRelativePath?: string };
          const relativePath = withRel.webkitRelativePath || file.name;
          let content = "";
          try {
            // Skip reading binary blobs > 2MB into memory
            if (file.size <= 2 * 1024 * 1024) {
              content = await file.text();
            }
          } catch {
            content = "";
          }
          return {
            name: file.name,
            relativePath,
            content,
            size: file.size,
          };
        })
      );

      const result = ingestUploadedBundle(rawFiles);
      if (!result.ok) {
        setBundleSummary(null);
        setErrorMessage(
          result.guidanceMessage ||
            "Could not extract a readable Apex Blueprint spec from the selected folder or file."
        );
        setErrorHint(
          "Export a Save Bundle folder from Apex Blueprint (unzipping first if zipped), then click Upload Folder — or upload a single .md / .txt / .json spec."
        );
        return;
      }

      setBlueprintContent(result.formattedContent);
      setBundleSummary(result);
      if (result.detectedProjectName && !projectName.trim()) {
        setProjectName(result.detectedProjectName);
      }
      if (result.detectedVersion) {
        setBlueprintVersion(result.detectedVersion);
      }
      if (result.detectedStack) {
        setTargetStack(result.detectedStack);
      }
      setErrorMessage(null);
      setErrorHint(null);
    } catch {
      setErrorMessage(
        "Could not read the selected folder or file. Select an extracted Apex Blueprint bundle folder or a plain text/markdown file."
      );
      setErrorHint(null);
    } finally {
      event.target.value = "";
    }
  };

  const executeAuditSubmission = async (modeOverride?: AuditMode) => {
    setErrorMessage(null);
    setErrorHint(null);
    setOfferStaticFallback(false);

    if (!projectName.trim()) {
      setErrorMessage("Enter a project name before running an independent audit.");
      return;
    }
    if (blueprintContent.trim().length < 20) {
      setErrorMessage(
        "Paste or upload at least 20 characters of blueprint specification or source code."
      );
      return;
    }

    const activeMode = modeOverride ?? auditMode;
    if (modeOverride) {
      setAuditMode(modeOverride);
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/ota/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: projectName.trim(),
          sourceApp: sourceApp.trim() || "Apex Blueprint",
          targetStack,
          artifactStage,
          blueprintVersion: blueprintVersion.trim() || "1.0.0",
          auditMode: activeMode,
          channelId,
          callbackWebhookUrl: callbackWebhookUrl.trim() || undefined,
          previousAuditId,
          previousScore,
          blueprintContent,
        }),
      });

      const rawBody = await response.text();
      let payload: Record<string, unknown> = {};
      try {
        payload = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
      } catch {
        payload = {};
      }

      if (!response.ok) {
        const msg =
          typeof payload.error === "string" && payload.error.trim()
            ? payload.error
            : response.status === 413
            ? "Uploaded bundle is larger than the server request limit."
            : response.status === 504 || response.status === 503
            ? "The AI grading request timed out or hit a temporary demand spike."
            : `Audit request failed (HTTP ${response.status}).`;
        setErrorMessage(msg);
        setErrorHint(
          typeof payload.hint === "string"
            ? payload.hint
            : activeMode === "hybrid-ai"
            ? "Switch to Static Engine to grade your blueprint immediately with zero external wait."
            : null
        );
        if (activeMode === "hybrid-ai") {
          setOfferStaticFallback(true);
        }
        return;
      }

      onClearPrefill();
      onDismissTweakBanner();
      onAuditCompleted(payload as unknown as AuditReport);
    } catch {
      setErrorMessage(
        activeMode === "hybrid-ai"
          ? "Connection interrupted while waiting for the AI grading response."
          : "Unable to reach the Apex Judge server. Verify the server is running and try again."
      );
      if (activeMode === "hybrid-ai") {
        setErrorHint(
          "This usually happens if the upstream AI model stalls or the browser proxy times out. You can run the Static Engine immediately below."
        );
        setOfferStaticFallback(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeAuditSubmission();
  };

  const activeProfile = STACK_PROFILES[targetStack];
  const activeStage = ARTIFACT_STAGES[artifactStage];

  return (
    <div className="space-y-6">
      {/* Intro Heading */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            Independent Audit Bench
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Audit design specs, implementation plans, code diffs, and agent skills independently across the 100-point rubric and {ZERO_TOLERANCE_GATES.length} Zero Tolerance Iron Laws.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono shrink-0">
          <span>OTA Channel:</span>
          <span className="text-slate-900 font-medium">{channelId}</span>
        </div>
      </div>

      {/* Tweaked Blueprint Ready Banner */}
      {tweakBanner && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Upgraded Blueprint Loaded — Ready for Verification Re-Audit
                </p>
                <p className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
                  Baseline {tweakBanner.previousAuditId}: {tweakBanner.previousScore.toFixed(1)}/100 · {tweakBanner.changesApplied.length} remediation patch{tweakBanner.changesApplied.length === 1 ? "" : "es"} applied
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissTweakBanner}
              aria-label="Dismiss upgrade summary"
              className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <ul className="pl-6 space-y-1">
            {tweakBanner.changesApplied.slice(0, 5).map((change, idx) => (
              <li key={idx} className="text-xs text-slate-700 flex gap-2">
                <span className="text-emerald-700 select-none">–</span>
                <span>{change}</span>
              </li>
            ))}
          </ul>
          <div className="pt-2.5 mt-1 border-t border-emerald-200/80 pl-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600">
              Loaded in the editor below. Export now or click{" "}
              <span className="font-semibold text-slate-900">Run Independent Audit</span>{" "}
              to certify at 90+ PASS and archive in Verdict Ledger.
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyBlueprint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedBlueprint ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedBlueprint ? "Copied Blueprint" : "Copy Blueprint"}
              </button>
              <button
                type="button"
                onClick={handleDownloadBlueprint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Download Fixed .md
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Sample Loaders */}
      <div className="bg-white rounded-xl border border-slate-200 px-5 py-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="text-xs text-slate-600">
          <span className="font-semibold text-slate-900">Load sample artifact:</span>{" "}
          Test gold specs, rationalized implementation plans, and RN anti-pattern diffs.
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {SAMPLE_BLUEPRINTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleLoadSample(sample)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main 2-Column Bench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Submission Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 bg-white rounded-xl border border-slate-200 divide-y divide-slate-200"
        >
          <div className="p-6 space-y-5">
            {/* Artifact Stage Selector */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Artifact Stage &amp; Reviewer Lens
              </span>
              <div
                role="radiogroup"
                aria-label="Artifact Stage"
                className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200"
              >
                {STAGE_ORDER.map((stageId) => {
                  const stage = ARTIFACT_STAGES[stageId];
                  const active = artifactStage === stageId;
                  return (
                    <button
                      key={stageId}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setArtifactStage(stageId)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {stage.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="audit-project-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Project Name
                </label>
                <input
                  id="audit-project-name"
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g. PulseLedger Mobile Wallet"
                  className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="audit-source-app"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Originating System
                </label>
                <input
                  id="audit-source-app"
                  type="text"
                  value={sourceApp}
                  onChange={(e) => setSourceApp(e.target.value)}
                  placeholder="Apex Blueprint, Cursor, VS Code..."
                  className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5">
                <label
                  htmlFor="audit-target-stack"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Target Stack Profile
                </label>
                <select
                  id="audit-target-stack"
                  value={targetStack}
                  onChange={(e) => setTargetStack(e.target.value as TargetStack)}
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  <option value="react-native-expo">Expo / React Native</option>
                  <option value="web-fullstack">Web Full-Stack (React / API)</option>
                  <option value="systems-architecture">Systems &amp; Blueprint Spec</option>
                  <option value="veklom-raft-api-mcp">Veklom Raft Slab (API / CLI / SDK / MCP)</option>
                  <option value="spatial-kinetic-3d-ide">Veklom Spatial / Kinetic 3D IDE</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="audit-version"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Version
                </label>
                <input
                  id="audit-version"
                  type="text"
                  value={blueprintVersion}
                  onChange={(e) => setBlueprintVersion(e.target.value)}
                  placeholder="1.0.0"
                  className="w-full px-3.5 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div className="md:col-span-4">
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Grading Engine
                </span>
                <div
                  role="radiogroup"
                  aria-label="Grading Engine Mode"
                  className="grid grid-cols-2 p-0.5 bg-slate-100 rounded-lg border border-slate-200"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={auditMode === "hybrid-ai"}
                    onClick={() => setAuditMode("hybrid-ai")}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      auditMode === "hybrid-ai"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    AI + Static
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={auditMode === "deterministic-static"}
                    onClick={() => setAuditMode("deterministic-static")}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      auditMode === "deterministic-static"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Static Engine
                  </button>
                </div>
              </div>
            </div>

            {/* Blueprint Textarea + File Upload */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="audit-blueprint-content"
                  className="text-xs font-semibold text-slate-700"
                >
                  Blueprint Specification, Plan, or Code Payload
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {wordCount} words
                  </span>
                  {blueprintContent.trim().length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={handleCopyBlueprint}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                      >
                        {copiedBlueprint ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedBlueprint ? "Copied" : "Copy"}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadBlueprint}
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download .md
                      </button>
                    </>
                  )}
                  <input
                    ref={folderInputRef}
                    type="file"
                    multiple
                    {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
                    onChange={handleIngestSelectedFiles}
                    className="hidden"
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".md,.txt,.json,.ts,.tsx,.js,.jsx,.sql,.tla,.smt,.smt2,.yaml,.yml,.zip"
                    onChange={handleIngestSelectedFiles}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => folderInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
                  >
                    <FolderUp className="w-3.5 h-3.5" />
                    Upload Folder
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    File
                  </button>
                </div>
              </div>

              {bundleSummary && bundleSummary.includedFiles.length > 0 && (
                <div
                  role="status"
                  className="mb-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2 text-slate-700">
                    <span className="font-semibold text-slate-900">
                      Bundle Loaded: {bundleSummary.bundleName}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {bundleSummary.includedFiles.length} file
                      {bundleSummary.includedFiles.length === 1 ? "" : "s"} extracted
                      {bundleSummary.skippedFiles.length > 0
                        ? ` · ${bundleSummary.skippedFiles.length} skipped`
                        : ""}
                    </span>
                    {bundleSummary.dualPlaneSync && (
                      <span
                        className={`font-mono font-semibold ${
                          bundleSummary.dualPlaneSync.synced
                            ? "text-emerald-700"
                            : "text-red-700"
                        }`}
                      >
                        · RFC-8785 Sync: {bundleSummary.dualPlaneSync.fail_closed_gate}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setBundleSummary(null)}
                    aria-label="Dismiss bundle summary"
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <textarea
                id="audit-blueprint-content"
                rows={13}
                value={blueprintContent}
                onChange={(e) => setBlueprintContent(e.target.value)}
                placeholder="Paste your Apex Blueprint spec, click Upload Folder for a full Save Bundle folder, or upload a single file..."
                className="w-full px-3.5 py-3 text-sm font-mono text-slate-900 bg-slate-50/70 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 leading-relaxed resize-y"
              />
            </div>

            {/* Optional Outbound Webhook Callback */}
            <div className="pt-1">
              <button
                type="button"
                aria-expanded={showAdvancedOta}
                onClick={() => setShowAdvancedOta((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                {showAdvancedOta ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
                Outbound OTA Return Webhook (Optional)
              </button>

              {showAdvancedOta && (
                <div className="mt-3 pt-3 border-t border-slate-100">
                  <label
                    htmlFor="audit-webhook-url"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Callback Webhook URL (POST signed verdict back to Apex Blueprint)
                  </label>
                  <input
                    id="audit-webhook-url"
                    type="url"
                    value={callbackWebhookUrl}
                    onChange={(e) => setCallbackWebhookUrl(e.target.value)}
                    placeholder="https://your-apex-blueprint-host/api/judge-callback"
                    className="w-full px-3.5 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              )}
            </div>

            {/* Error Alert */}
            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3.5 flex items-start gap-2.5 text-sm text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="space-y-1">
                    <p className="font-medium">{errorMessage}</p>
                    {errorHint && <p className="text-xs text-red-700">{errorHint}</p>}
                  </div>
                  {offerStaticFallback && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => executeAuditSubmission("deterministic-static")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Run with Static Engine Now
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Form Footer */}
          <div className="px-6 py-4 bg-slate-50/70 rounded-b-xl flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              Verdict broadcasts live over OTA stream channel{" "}
              <span className="font-mono text-slate-700">{channelId}</span>.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Grading Artifact...
                </>
              ) : (
                <>
                  <Scale className="w-4 h-4" />
                  Run Independent Audit
                </>
              )}
            </button>
          </div>
        </form>

        {/* Right: Active Standards Gate & Recent Audits */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">
                Active Enforcement Gate
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Minimum Pass</p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  90.0 / 100
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Iron Laws</p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {ZERO_TOLERANCE_GATES.length} Gates
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700">
                {activeStage.shortLabel} Lens
              </p>
              <ul className="mt-2 space-y-1.5">
                {activeStage.reviewerLens.slice(0, 3).map((check, i) => (
                  <li key={i} className="text-xs text-slate-600 leading-relaxed flex gap-2">
                    <span className="text-slate-400 select-none">–</span>
                    <span>{check}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700">
                {activeProfile.label} Checks
              </p>
              <ul className="mt-2 space-y-1.5">
                {activeProfile.keyChecks.slice(0, 3).map((check, i) => (
                  <li key={i} className="text-xs text-slate-600 leading-relaxed flex gap-2">
                    <span className="text-slate-400 select-none">–</span>
                    <span>{check}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Recent Graded Dossiers */}
          <div className="bg-white rounded-xl border border-slate-200">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Recent Verdicts</h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {recentAudits.length} total
              </span>
            </div>

            {recentAudits.length === 0 ? (
              <p className="p-5 text-xs text-slate-500">
                No blueprints audited yet. Load a sample or paste a spec to run your first verdict.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentAudits.slice(0, 4).map((audit) => (
                  <button
                    key={audit.id}
                    type="button"
                    onClick={() => onSelectAudit(audit)}
                    className="w-full px-5 py-3.5 text-left hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {audit.projectName}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {ARTIFACT_STAGES[audit.artifactStage].shortLabel} ·{" "}
                        <span
                          className={
                            audit.verdict === "PASS"
                              ? "text-emerald-700 font-medium"
                              : audit.verdict === "REVISE"
                              ? "text-amber-700 font-medium"
                              : "text-red-700 font-medium"
                          }
                        >
                          {audit.verdict}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                        {audit.totalScore.toFixed(1)}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
