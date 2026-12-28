import { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  Download,
  EyeOff,
  FileText,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  XCircle,
} from "lucide-react";
import { compileDualPlanePackage } from "../lib/dualPlaneCompiler";
import { buildBlueprintFilename, downloadTextFile } from "../lib/exportBlueprint";
import {
  ARTIFACT_STAGES,
  STACK_PROFILES,
  ZERO_TOLERANCE_GATES,
} from "../lib/standardsCatalog";
import type {
  AuditMode,
  AuditReport,
  TweakBlueprintResponse,
} from "../types/audit";

interface VerdictDossierProps {
  report: AuditReport;
  onBack: () => void;
  onReAudit: (report: AuditReport) => void;
  onApplyTweak: (report: AuditReport, tweak: TweakBlueprintResponse) => void;
}

function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function VerdictDossier({
  report,
  onBack,
  onReAudit,
  onApplyTweak,
}: VerdictDossierProps) {
  const [copiedDirective, setCopiedDirective] = useState(false);
  const [copiedCert, setCopiedCert] = useState(false);
  const [copiedBlueprint, setCopiedBlueprint] = useState(false);
  const [showBlueprintSource, setShowBlueprintSource] = useState(false);
  const [tweaking, setTweaking] = useState(false);
  const [tweakError, setTweakError] = useState<string | null>(null);

  const blueprintSource = report.blueprintContent || report.blueprintPreview;
  const blueprintWordCount = blueprintSource.trim()
    ? blueprintSource.trim().split(/\s+/).length
    : 0;

  const dualPlanePkg = useMemo(() => compileDualPlanePackage(report), [report]);

  const handleCopyBlueprintSource = async () => {
    if (!blueprintSource.trim()) return;
    try {
      await navigator.clipboard.writeText(blueprintSource);
      setCopiedBlueprint(true);
      setTimeout(() => setCopiedBlueprint(false), 2000);
    } catch {
      setCopiedBlueprint(false);
    }
  };

  const handleDownloadBlueprintSource = () => {
    if (!blueprintSource.trim()) return;
    const filename = buildBlueprintFilename(
      report.projectName,
      report.blueprintVersion
    );
    downloadTextFile(filename, blueprintSource);
  };

  const handleCopyDirective = async () => {
    try {
      await navigator.clipboard.writeText(report.remediationDirective);
      setCopiedDirective(true);
      setTimeout(() => setCopiedDirective(false), 2000);
    } catch {
      setCopiedDirective(false);
    }
  };

  const handleCopyCert = async () => {
    if (!report.certificate) return;
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(report.certificate, null, 2)
      );
      setCopiedCert(true);
      setTimeout(() => setCopiedCert(false), 2000);
    } catch {
      setCopiedCert(false);
    }
  };

  const handleAutoTweak = async (forcedMode?: AuditMode) => {
    setTweaking(true);
    setTweakError(null);
    const mode = forcedMode || report.auditMode;
    try {
      const response = await fetch("/api/ota/tweak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auditId: report.id,
          report,
          mode,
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
        setTweakError(
          typeof payload.error === "string" && payload.error.trim()
            ? payload.error
            : `Unable to generate upgraded blueprint (HTTP ${response.status}).`
        );
        return;
      }
      onApplyTweak(report, payload as unknown as TweakBlueprintResponse);
    } catch {
      setTweakError(
        mode === "hybrid-ai"
          ? "Connection interrupted while waiting for AI remediation. Retry with the Static Engine option."
          : "Could not reach the Apex Judge remediation service."
      );
    } finally {
      setTweaking(false);
    }
  };

  const verdictStyle =
    report.verdict === "PASS"
      ? {
          container: "bg-emerald-50/70 border-emerald-200",
          label: "text-emerald-800",
          scoreText: "text-emerald-700",
          title: "PASS — Approved for Implementation",
          Icon: ShieldCheck,
        }
      : report.verdict === "REVISE"
      ? {
          container: "bg-amber-50/70 border-amber-200",
          label: "text-amber-900",
          scoreText: "text-amber-700",
          title: "REVISE — Below 90.0 Quality Floor",
          Icon: AlertTriangle,
        }
      : {
          container: "bg-red-50/70 border-red-200",
          label: "text-red-900",
          scoreText: "text-red-700",
          title: report.zeroTolerancePassed
            ? "REJECT — Substantial Standards Deficit"
            : "REJECT — Zero Tolerance Blocker Triggered",
          Icon: ShieldAlert,
        };

  const VerdictIcon = verdictStyle.Icon;
  const blockerCount = report.violations.filter((v) => v.zeroToleranceBlocker).length;
  const passedChecklistCount = report.checklist.filter((c) => c.passed).length;
  const stageMeta = ARTIFACT_STAGES[report.artifactStage];

  return (
    <div className="space-y-8">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Audit Bench
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {report.verdict !== "PASS" && (
            <button
              type="button"
              disabled={tweaking}
              onClick={() => handleAutoTweak()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {tweaking ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Upgrading Blueprint...
                </>
              ) : (
                <>
                  <Wrench className="w-4 h-4" />
                  Auto-Tweak &amp; Upgrade Blueprint
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => onReAudit(report)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            Revise Manually
          </button>
          <button
            type="button"
            onClick={handleDownloadBlueprintSource}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4" />
            Download .md
          </button>
          <button
            type="button"
            onClick={() =>
              downloadJsonFile(`${report.id.toLowerCase()}-verdict.json`, report)
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Export JSON
          </button>
        </div>
      </div>

      {/* Inline Tweak Error Recovery */}
      {tweakError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-sm text-red-800">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{tweakError}</span>
          </div>
          <button
            type="button"
            disabled={tweaking}
            onClick={() => handleAutoTweak("deterministic-static")}
            className="px-3 py-1.5 text-xs font-semibold text-red-900 bg-white border border-red-200 rounded-lg hover:bg-red-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Use Instant Static Tweaker
          </button>
        </div>
      )}

      {/* Verdict Summary Banner */}
      <section
        aria-label="Audit Verdict Summary"
        className={`rounded-xl border p-6 lg:p-8 ${verdictStyle.container}`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600 flex-wrap">
              <span className="font-mono">{report.id}</span>
              <span aria-hidden="true">·</span>
              <span>{report.sourceApp}</span>
              <span aria-hidden="true">·</span>
              <span>{stageMeta.shortLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{STACK_PROFILES[report.targetStack].label}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">v{report.blueprintVersion}</span>
              <span aria-hidden="true">·</span>
              <span>
                {report.auditMode === "hybrid-ai"
                  ? "Deep AI + Static"
                  : "Static Engine"}
              </span>
            </div>

            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              {report.projectName}
            </h1>

            <div className={`flex items-center gap-2 text-sm font-semibold ${verdictStyle.label}`}>
              <VerdictIcon className="w-4 h-4 shrink-0" />
              <span>{verdictStyle.title}</span>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed pt-1">
              {report.summary}
            </p>
          </div>

          <div className="flex items-end lg:flex-col lg:items-end justify-between border-t lg:border-t-0 lg:border-l border-slate-200/80 pt-4 lg:pt-0 lg:pl-8 shrink-0">
            <div className="text-left lg:text-right">
              <p className="text-xs font-medium text-slate-500">Independent Quality Score</p>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span
                  data-testid="dossier-total-score"
                  className={`text-4xl lg:text-5xl font-bold font-mono tabular-nums tracking-tight ${verdictStyle.scoreText}`}
                >
                  {report.totalScore.toFixed(1)}
                </span>
                <span className="text-lg font-mono text-slate-400 tabular-nums">/ 100</span>
              </div>
              {report.scoreDelta !== undefined && (
                <p
                  data-testid="dossier-score-delta"
                  className={`text-xs font-mono font-semibold tabular-nums mt-1 ${
                    report.scoreDelta >= 0 ? "text-emerald-700" : "text-red-700"
                  }`}
                >
                  {report.scoreDelta >= 0 ? "+" : ""}
                  {report.scoreDelta.toFixed(1)} pts vs {report.previousAuditId || "previous"}
                </p>
              )}
              <p className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
                Minimum required: 90.0 · {report.durationMs}ms
              </p>
            </div>

            <div className="text-right text-xs text-slate-600 lg:mt-4 space-y-0.5">
              <div>
                Spec Compliance:{" "}
                <strong
                  className={
                    report.specCompliance === "compliant"
                      ? "text-emerald-700"
                      : "text-red-700"
                  }
                >
                  {report.specCompliance === "compliant" ? "Compliant" : "Issues Found"}
                </strong>
              </div>
              <div>
                Zero Tolerance:{" "}
                <strong
                  className={
                    report.zeroTolerancePassed ? "text-emerald-700" : "text-red-700"
                  }
                >
                  {report.zeroTolerancePassed
                    ? "Cleared"
                    : `${blockerCount} Blocker${blockerCount === 1 ? "" : "s"}`}
                </strong>
              </div>
              <div className="font-mono tabular-nums">
                Checklist: {passedChecklistCount}/{report.checklist.length} passed
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Completion Certificate (Only when PASS) */}
      {report.certificate && (
        <section
          aria-label="Verified Completion Certificate"
          className="rounded-xl border border-emerald-200 bg-white p-6"
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-start gap-3">
              <Award className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Independent Completion Certificate Issued
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  {report.certificate.statement}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono mt-2">
                  <span>ID: {report.certificate.certificateId}</span>
                  <span aria-hidden="true">·</span>
                  <span>Signature: {report.certificate.signatureHash}</span>
                  <span aria-hidden="true">·</span>
                  <span>{new Date(report.certificate.issuedAt).toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyCert}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedCert ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedCert ? "Copied" : "Copy Proof"}
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadJsonFile(
                    `${report.certificate!.certificateId.toLowerCase()}-completion-package.json`,
                    {
                      certificate: report.certificate,
                      qualityControlScoreSheet: {
                        totalScore: report.totalScore,
                        minimumRequired: report.minimumRequired,
                        verdict: report.verdict,
                        specCompliance: report.specCompliance,
                        zeroTolerancePassed: report.zeroTolerancePassed,
                        categories: report.categories,
                      },
                      verifiedStrengths: report.strengths,
                      unverifiableRuntimeChecks: report.unverifiableClaims,
                      verificationChecklist: report.checklist,
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Download Completion Package
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Calibrated Review: Verified Strengths vs Unverifiable From Spec Alone */}
      {(report.strengths.length > 0 || report.unverifiableClaims.length > 0) && (
        <section
          aria-label="Calibrated Strengths and Unverifiable Runtime Claims"
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">
                Verified Strengths
              </h2>
            </div>
            <ul className="space-y-2">
              {report.strengths.map((item, idx) => (
                <li key={idx} className="text-xs text-slate-700 leading-relaxed flex gap-2">
                  <span className="text-emerald-600 select-none">–</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <EyeOff className="w-4 h-4 text-amber-600 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">
                Cannot Verify From Spec Alone
              </h2>
            </div>
            <ul className="space-y-2">
              {report.unverifiableClaims.map((claim, idx) => (
                <li key={idx} className="text-xs text-slate-700 leading-relaxed flex gap-2">
                  <span className="text-amber-600 select-none">–</span>
                  <span>{claim}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Self-Grading & Rationalization Audit (Shown when triggers detected) */}
      {report.rationalizationFlags.length > 0 && (
        <section
          aria-label="Self-Grading and Rationalization Audit"
          className="bg-white rounded-xl border border-red-200 overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-red-200 bg-red-50/50 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Self-Grading &amp; Rationalization Audit (ZT-07)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Authoring agent excuses never downgrade severity. Every unverified confidence claim below is countered directly.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono tabular-nums font-semibold text-red-700 shrink-0">
              {report.rationalizationFlags.length} flagged
            </span>
          </div>

          <div className="divide-y divide-slate-200">
            {report.rationalizationFlags.map((flag) => (
              <div
                key={flag.id}
                className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start"
              >
                <div className="md:col-span-5 space-y-1">
                  <p className="text-xs font-semibold text-red-700">
                    {flag.category}
                  </p>
                  <p className="text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-md px-3 py-2 break-words">
                    &ldquo;{flag.detectedPhrase}&rdquo;
                  </p>
                </div>
                <div className="md:col-span-7 space-y-1">
                  <p className="text-xs font-semibold text-slate-900">
                    Reality Counter
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {flag.realityCounter}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6-Category 100-Point Rubric Breakdown */}
      <section
        aria-label="100-Point Rubric Category Breakdown"
        className="bg-white rounded-xl border border-slate-200"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              100-Point Quality Control Breakdown
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Every category must clear its 90% minimum floor alongside zero unresolved blockers.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
            6 Weighted Categories
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-slate-200">
          {report.categories.map((cat) => {
            const pct = Math.min(100, Math.max(0, (cat.score / cat.maxPoints) * 100));
            const floorPct = (cat.minRequired / cat.maxPoints) * 100;

            return (
              <div key={cat.id} className="bg-white p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-sm font-semibold text-slate-900">{cat.label}</h3>
                    <div className="flex items-baseline gap-1 font-mono tabular-nums shrink-0">
                      <span
                        className={`text-base font-bold ${
                          cat.passedThreshold ? "text-emerald-700" : "text-red-700"
                        }`}
                      >
                        {cat.score.toFixed(1)}
                      </span>
                      <span className="text-xs text-slate-400">/ {cat.maxPoints}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                    <span
                      className={
                        cat.passedThreshold
                          ? "text-emerald-700 font-medium"
                          : "text-red-700 font-medium"
                      }
                    >
                      {cat.passedThreshold ? "Floor Cleared" : "Below Minimum Floor"}
                    </span>
                    <span className="font-mono tabular-nums">
                      Min {cat.minRequired.toFixed(1)}
                    </span>
                  </div>

                  {/* Progress Track with 90% Threshold Marker */}
                  <div className="relative h-2 w-full bg-slate-100 rounded-full mt-2.5 overflow-visible">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        cat.passedThreshold ? "bg-emerald-600" : "bg-red-600"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                    <div
                      title={`Minimum passing floor: ${cat.minRequired}`}
                      className="absolute -top-1 bottom-0 w-0.5 h-4 bg-slate-800/70"
                      style={{ left: `${floorPct}%` }}
                    />
                  </div>

                  <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                    {cat.rationale}
                  </p>
                </div>

                {cat.findings.length > 0 && (
                  <ul className="space-y-1.5 border-t border-slate-100 pt-3">
                    {cat.findings.map((finding, idx) => (
                      <li key={idx} className="text-xs text-slate-600 leading-relaxed flex gap-2">
                        <span className="text-slate-400 select-none">–</span>
                        <span>{finding}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Violations & Pre-Completion Checklist Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Rule Violations */}
        <section
          aria-label="Zero Tolerance and Rule Violations"
          className="lg:col-span-7 bg-white rounded-xl border border-slate-200 flex flex-col"
        >
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Standards &amp; Zero Tolerance Findings
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Calibrated as Critical (Blocker), Important, or Minor.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              {report.violations.length} finding{report.violations.length === 1 ? "" : "s"}
            </span>
          </div>

          {report.violations.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-900">
                Zero Standards Violations Detected
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Cleared all {ZERO_TOLERANCE_GATES.length} Zero Tolerance Iron Laws with zero placeholders, rationalizations, testing anti-patterns, or runtime traps.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {report.violations.map((v) => (
                <div key={v.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-900">
                        {v.ruleCode}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span
                        className={`font-semibold ${
                          v.zeroToleranceBlocker || v.severity === "critical"
                            ? "text-red-700"
                            : v.severity === "important"
                            ? "text-amber-700"
                            : "text-slate-600"
                        }`}
                      >
                        {v.zeroToleranceBlocker
                          ? "Zero Tolerance Blocker"
                          : v.severity === "critical"
                          ? "Critical"
                          : v.severity === "important"
                          ? "Important"
                          : "Minor"}
                      </span>
                    </div>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{v.title}</h3>
                  <p className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200/80 rounded-md px-3 py-2 break-all">
                    {v.evidence}
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong className="font-semibold text-slate-900">Required Fix: </strong>
                    {v.fixGuidance}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Pre-Completion Checklist */}
        <section
          aria-label="Pre-Completion Verification Checklist"
          className="lg:col-span-5 bg-white rounded-xl border border-slate-200 flex flex-col"
        >
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Pre-Completion Gate
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Automated mandatory readiness checks
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              {passedChecklistCount}/{report.checklist.length}
            </span>
          </div>

          <ul className="divide-y divide-slate-200">
            {report.checklist.map((item) => (
              <li key={item.id} className="px-5 py-3.5 flex items-start gap-3">
                {item.passed ? (
                  <CheckCircle2
                    aria-label="Passed"
                    className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                  />
                ) : (
                  <XCircle
                    aria-label="Failed"
                    className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                  />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{item.group}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        item.passed
                          ? "text-emerald-700 font-medium"
                          : "text-red-700 font-medium"
                      }
                    >
                      {item.passed ? "Verified" : "Missing"}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900 mt-0.5">
                    {item.label}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{item.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Return-to-Apex Remediation Directive */}
      <section
        aria-label="Return Directive for Apex Blueprint or IDE"
        className="bg-white rounded-xl border border-slate-200"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Return-to-Apex Remediation Directive
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Send this structured critique back to Apex Blueprint, Cursor, or your coding agent to close the grading loop.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyDirective}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedDirective ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedDirective ? "Directive Copied" : "Copy Return Directive"}
          </button>
        </div>

        <div className="p-6">
          <pre className="text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4 overflow-x-auto whitespace-pre-wrap leading-relaxed">
            {report.remediationDirective}
          </pre>
          {report.webhookDetail && (
            <p className="text-xs text-slate-600 mt-3 font-mono">
              Outbound OTA Webhook: {report.webhookDetail}
            </p>
          )}
        </div>
      </section>

      {/* Archived Blueprint Source */}
      <section
        aria-label="Archived Blueprint Source"
        className="bg-white rounded-xl border border-slate-200"
      >
        <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <FileText className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {report.verdict === "PASS"
                  ? "Finalized Blueprint Source"
                  : "Audited Blueprint Source"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                v{report.blueprintVersion} · {blueprintWordCount} words · Archived in Verdict Ledger ({report.id})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyBlueprintSource}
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
              onClick={handleDownloadBlueprintSource}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download .md
            </button>
            <button
              type="button"
              aria-expanded={showBlueprintSource}
              onClick={() => setShowBlueprintSource((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              {showBlueprintSource ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  Hide Source
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  View Full Source
                </>
              )}
            </button>
          </div>
        </div>

        {showBlueprintSource && (
          <div className="px-6 pb-6 pt-2 border-t border-slate-200">
            <pre
              data-testid="dossier-blueprint-source"
              className="text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4 max-h-[480px] overflow-y-auto overflow-x-auto whitespace-pre-wrap leading-relaxed"
            >
              {blueprintSource}
            </pre>
          </div>
        )}
      </section>

      {/* Single-IR Dual-Projection Machine Package (RFC-8785 Synced) */}
      <section
        aria-label="Two-Plane Machine Package"
        className="bg-white rounded-xl border border-slate-200"
      >
        <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200">
          <div className="flex items-start gap-2.5">
            <Cpu className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Single-IR Dual-Projection Package (Human + Machine Planes)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                RFC-8785 Sync:{" "}
                <strong
                  className={
                    dualPlanePkg.syncReport.synced ? "text-emerald-700" : "text-red-700"
                  }
                >
                  {dualPlanePkg.syncReport.fail_closed_gate}
                </strong>{" "}
                · {dualPlanePkg.syncReport.checked_rule_ids} invariants ·{" "}
                {dualPlanePkg.syncReport.checked_task_ids} tasks ·{" "}
                {dualPlanePkg.syncReport.checked_falsifier_ids} falsifiers
              </p>
            </div>
          </div>

          <span
            data-testid="dossier-rfc8785-digest"
            className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 truncate max-w-[300px]"
            title={dualPlanePkg.canonicalIr.rfc8785_digest}
          >
            {dualPlanePkg.canonicalIr.rfc8785_digest}
          </span>
        </div>

        <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-600 max-w-xl">
            Zero-LLM deterministic projections compiled from one Canonical IR. Hand{" "}
            <span className="font-mono text-slate-800">BLUEPRINT.agent.json</span> and{" "}
            <span className="font-mono text-slate-800">blueprint.verify.ts</span> to your IDE agent; both carry the exact same SHA-256 digest as{" "}
            <span className="font-mono text-slate-800">BLUEPRINT.human.md</span>.
          </p>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                downloadJsonFile("blueprint.ir.json", dualPlanePkg.canonicalIr)
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              blueprint.ir.json
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile("BLUEPRINT.human.md", dualPlanePkg.humanMarkdown)
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              BLUEPRINT.human.md
            </button>
            <button
              type="button"
              onClick={() =>
                downloadJsonFile("BLUEPRINT.agent.json", dualPlanePkg.agentManifest)
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              BLUEPRINT.agent.json
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  "blueprint.verify.ts",
                  dualPlanePkg.verifierScript,
                  "text/typescript;charset=utf-8"
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              blueprint.verify.ts
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
