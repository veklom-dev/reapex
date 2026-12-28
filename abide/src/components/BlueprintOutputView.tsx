import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileText,
  Lock,
  Package,
  ShieldCheck,
  TrendingUp,
  X,
} from "lucide-react";
import type { BlueprintResult } from "../types";
import type { CanonicalTargetStack } from "../core/reprojectBlueprintStack";
import { BlueprintVisualGlance } from "./BlueprintVisualGlance";
import CapabilityGraphComponent from "./CapabilityGraph";
import GovernanceSimulator from "./GovernanceSimulator";

type AddOnModalKey = "ide" | "revenue" | "validator" | null;

const OUTPUT_STACK_OPTIONS: Array<{ id: CanonicalTargetStack; label: string }> = [
  { id: "react-native-expo", label: "Expo / RN" },
  { id: "web-react", label: "Web" },
  { id: "desktop-ide-extension", label: "IDE" },
  { id: "api-only", label: "API" },
];

interface BlueprintOutputViewProps {
  result: BlueprintResult;
  onNewPlan: () => void;
  onDownloadTxt: () => void;
  onDownloadZip: () => void;
  onSwitchTargetStack?: (stack: CanonicalTargetStack) => void;
}

export const BlueprintOutputView: React.FC<BlueprintOutputViewProps> = ({
  result,
  onNewPlan,
  onDownloadTxt,
  onDownloadZip,
  onSwitchTargetStack,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeAddOn, setActiveAddOn] = useState<AddOnModalKey>(null);
  const closeModalBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!activeAddOn) return;
    lastTriggerRef.current = document.activeElement as HTMLElement | null;
    closeModalBtnRef.current?.focus();
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setActiveAddOn(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      lastTriggerRef.current?.focus();
    };
  }, [activeAddOn]);

  const dual = result.dualBlueprint;
  const human = dual?.humanDocument;
  const m2m = dual?.m2mSpecification;
  const market = dual?.marketForesight || result.marketForesight;
  const reality = dual?.realityGrounding || result.realityGrounding;
  const qualityGate = dual?.qualityControlGate || result.qualityControlGate;
  const officialCert = dual?.officialCertificate || result.officialCertificate;
  const lifecycle = human?.businessLifecycle;

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-24">
      {/* Top Action Strip */}
      <div className="border-b border-[#1E1E1E] pb-8 mb-10">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <button
            type="button"
            onClick={onNewPlan}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#9CA3AF] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
          >
            <ArrowLeft size={14} />
            <span>Back to Chalkboard</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onDownloadTxt}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#262626] bg-[#0D0D0D] hover:border-[#00F0FF]/60 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
            >
              <FileText size={14} className="text-[#00F0FF]" />
              <span>Save Plan (.txt)</span>
            </button>
            <button
              type="button"
              onClick={onDownloadZip}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#00F0FF] hover:bg-white text-black transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
            >
              <Download size={14} />
              <span>Download Build Bundle (.zip)</span>
            </button>
          </div>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white text-balance">
          {human?.title || result.title}
        </h1>
        <p className="mt-3 text-base text-[#A3A3A3] max-w-3xl leading-relaxed">
          {human?.subtitle || result.tagline}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-[#737373]">
            <span>Spec Parity Locked</span>
            {human?.targetStack && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#00F0FF]">{human.targetStack}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{human?.coreFeatures?.length || 0} Core Features</span>
            <span aria-hidden="true">·</span>
            <span>{m2m?.tddTestMatrix?.length || 0} TDD Gates</span>
            <span aria-hidden="true">·</span>
            <span>External Audit Required (&gt;=90/100)</span>
          </div>

          {onSwitchTargetStack && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                id="output-target-stack-label"
                className="text-[11px] font-mono uppercase tracking-wider text-[#737373] mr-1"
              >
                Stack:
              </span>
              <div
                role="radiogroup"
                aria-labelledby="output-target-stack-label"
                className="flex flex-wrap items-center gap-1"
              >
                {OUTPUT_STACK_OPTIONS.map((opt) => {
                  const activeStack = (human?.targetStack || "web-react").toLowerCase();
                  const isSelected =
                    opt.id === "react-native-expo"
                      ? activeStack.includes("expo") || activeStack.includes("react-native")
                      : activeStack === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => {
                        if (!isSelected) onSwitchTargetStack(opt.id);
                      }}
                      className={`px-2.5 py-1 text-[11px] font-mono border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] ${
                        isSelected
                          ? "border-[#00D8F0] bg-[#00D8F0] text-[#090B0E] font-bold"
                          : "border-[#262626] bg-[#0D0D0D] text-[#A3A3A3] hover:border-[#00D8F0]/60 hover:text-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {officialCert && (
          <div className="mt-6 p-4 sm:p-5 bg-[#0A0E12] border border-[#00F0FF]/35 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <ShieldCheck size={15} className="text-emerald-400 shrink-0" />
                <span className="font-bold text-white tracking-wide">
                  OFFICIALLY STAMPED SPECIFICATION
                </span>
                <span className="text-[#00F0FF]">
                  {officialCert.certificateId}
                </span>
              </div>
                <div className="text-xs text-[#A3A3A3] leading-relaxed space-y-1">
                  <p>
                    Stamped behind the scenes with Abide II ({officialCert.seked.directive} ·{" "}
                    {officialCert.z3Verification.status === "VERIFIED_SAT" ? "SMT Constraints SAT" : officialCert.z3Verification.status} ·{" "}
                    {officialCert.tlaVerification.status === "VERIFIED_DEADLOCK_FREE" ? "TLA+ Deadlock-Free" : officialCert.tlaVerification.status} ·{" "}
                    Hoverboard {officialCert.seked.hoverboardPassed ? "Passed" : "Flagged"}). Pre-build stamp only — live build must still pass external audit (&gt;={officialCert.minimumExternalAuditScore}/100).
                  </p>
                  {dual?.dualPlaneSync && (
                    <p className="font-mono text-[11px] text-[#00F0FF]">
                      Dual-Plane IR ({dual.dualPlaneSync.blueprintId}) · RFC-8785 SHA-256: {dual.dualPlaneSync.rfc8785Digest.slice(0, 16)}… ·{" "}
                      {dual.dualPlaneSync.passed ? "1:1 Parity Verified" : "Sync Drift"} ({dual.dualPlaneSync.checkedRuleIds.length} rules · {dual.dualPlaneSync.checkedTaskIds.length} tasks)
                    </p>
                  )}
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => copyText("cert-id", `${officialCert.certificateId} | ${officialCert.canonicalHash} | ${officialCert.hmacSignature}`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-[#262626] bg-[#0D0D10] hover:border-[#00F0FF] text-white cursor-pointer"
              >
                {copiedKey === "cert-id" ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                <span>{copiedKey === "cert-id" ? "Stamp Copied" : "Copy Seal"}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveAddOn("validator")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-emerald-400/40 bg-[#0D1512] hover:border-emerald-400 text-emerald-300 cursor-pointer"
              >
                <ShieldCheck size={12} />
                <span>Inspect Stamp</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Client-Facing Build Plan */}
      <div className="space-y-14">
        <BlueprintVisualGlance result={result} />

        {/* 01. Overview & Truthful Reality Adjustments */}
        <section className="space-y-5">
          <h2 className="font-display text-xl font-bold text-white">
            01. Product &amp; Business Overview
          </h2>
          <p className="text-[15px] leading-relaxed text-[#D4D4D4] max-w-4xl">
            {human?.executiveSummary || result.tagline}
          </p>
          {human?.architectureOverview && (
            <p className="text-sm leading-relaxed text-[#A3A3A3] max-w-4xl">
              {human.architectureOverview}
            </p>
          )}

          {reality && (
            <div className="p-5 bg-[#0B0B0B] border border-[#1E1E1E] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono text-[#E6D35C]">
                  REALITY CHECK &amp; SMART FILL-INS
                </span>
                <span className="text-xs font-mono text-amber-300">
                  {reality.truthfulnessScore !== null
                    ? `Truthfulness ${reality.truthfulnessScore}%`
                    : "Pending External Audit"} · {reality.assumptionsFilledCount} gaps grounded
                </span>
              </div>
              <p className="text-xs text-[#C4C4C4] leading-relaxed">
                {reality.summary}
              </p>
              <div className="space-y-3 pt-2 border-t border-[#181818]">
                {reality.corrections.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-[#090B0E] p-3.5 border border-[#181818]">
                    <div className="space-y-1">
                      <div className="font-mono text-[10px] text-[#8A8A8A]">
                        {item.verdict === "IMPOSSIBLE"
                          ? "ADJUSTED FROM UNREALISTIC REQUEST"
                          : item.verdict === "UNVERIFIED_ASSUMPTION"
                          ? "VERIFIED ASSUMPTION"
                          : "MISSING DETAIL AUTO-FILLED"}
                      </div>
                      <div className="text-white font-medium">{item.originalRequest}</div>
                      <div className="text-[#9CA3AF] leading-relaxed">{item.truthfulExplanation}</div>
                    </div>
                    <div className="space-y-1 md:border-l md:border-[#1E1E1E] md:pl-3">
                      <div className="font-mono text-[10px] text-[#00F0FF]">GROUNDED SOLUTION IN PLAN</div>
                      <div className="text-[#D4D4D4] leading-relaxed">{item.groundedReplacement}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 02. Market Insights & Competitive Edge */}
        {market && (
          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-white">
              02. Market Advantage & 6–18 Month Outlook
            </h2>
            <div className="p-6 bg-[#0B0B0B] border border-[#1E1E1E] space-y-5">
              <div className="space-y-2">
                <p className="text-sm text-[#D4D4D4] leading-relaxed">
                  {market.sectorSummary}
                </p>
                <p className="text-xs font-mono text-[#00F0FF]">
                  {market.marketSizeSignal}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#181818]">
                <div className="space-y-2">
                  <div className="text-xs font-mono text-[#8A8A8A]">
                    WHAT IS SHIFTING NEXT
                  </div>
                  <ul className="space-y-1.5 text-sm text-[#D4D4D4]">
                    {market.forecast6To18Months.map((item, idx) => (
                      <li key={idx}>— {item}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-mono text-[#8A8A8A]">
                    HOW YOU WIN AGAINST COMPETITORS
                  </div>
                  <div className="space-y-3">
                    {market.competitorGaps.map((gap, idx) => (
                      <div key={idx} className="text-xs space-y-0.5">
                        <div className="text-white font-semibold">{gap.competitor}</div>
                        <div className="text-[#9CA3AF]">Weakness: {gap.weakness}</div>
                        <div className="text-emerald-400">Your edge: {gap.moatOpportunity}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {market.sources && market.sources.length > 0 && (
                <div className="pt-3 border-t border-[#181818] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-[#8A8A8A]">
                  <span>Sources:</span>
                  {market.sources.map((src, i) => (
                    <a
                      key={i}
                      href={src.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#00F0FF] hover:underline truncate max-w-xs"
                    >
                      {src.title}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* 03. Recommended Architecture & Tech Stack */}
        <section>
          <h2 className="font-display text-xl font-bold text-white mb-4">
            03. Recommended Tech Stack & Why
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {(human?.stackDecisions || []).map((sd, idx) => (
              <div
                key={idx}
                className="p-6 bg-[#0B0B0B] border border-[#1E1E1E] space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-[#00F0FF]">{sd.layer}</span>
                  <span className="text-[#8A8A8A]">{sd.language}</span>
                </div>
                <h3 className="font-display text-lg font-bold text-white">
                  {sd.chosenTechnology}
                </h3>
                <p className="text-sm text-[#D4D4D4] leading-relaxed">{sd.whyChosen}</p>
                <p className="pt-2 border-t border-[#181818] text-xs text-[#9CA3AF] leading-relaxed">
                  {sd.whyOthersRejected}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 04. Core Features */}
        <section>
          <h2 className="font-display text-xl font-bold text-white mb-4">
            04. Core Features to Build
          </h2>
          <div className="border border-[#1E1E1E] divide-y divide-[#1E1E1E] bg-[#0B0B0B]">
            {(human?.coreFeatures || []).map((feat) => (
              <div
                key={feat.requirementId}
                className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="text-[11px] font-mono text-[#00F0FF]">{feat.requirementId}</div>
                  <h3 className="text-base font-semibold text-white">{feat.name}</h3>
                  <p className="text-sm text-[#C4C4C4] leading-relaxed">
                    {feat.plainEnglishDescription}
                  </p>
                </div>
                <div className="text-xs text-[#9CA3AF] sm:text-right sm:max-w-xs shrink-0">
                  {feat.userValue}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Design Tokens, Screen Flows & Accessibility */}
        {(human?.designTokens || (human?.screenFlows && human.screenFlows.length > 0)) && (
          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-white">
              Design Tokens, Screen Flows, UI States &amp; Accessibility
            </h2>
            {human?.designTokens && (
              <div className="p-5 bg-[#0B0B0B] border border-[#1E1E1E] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="font-mono text-[10px] text-[#00F0FF] mb-1">TYPOGRAPHY SCALE</div>
                  <p className="text-[#D4D4D4] leading-relaxed">{human.designTokens.typographyScale}</p>
                </div>
                <div>
                  <div className="font-mono text-[10px] text-[#00F0FF] mb-1">SPACING &amp; RADII</div>
                  <p className="text-[#D4D4D4] leading-relaxed">
                    {human.designTokens.spacingGrid} · {human.designTokens.borderRadii}
                  </p>
                </div>
                <div>
                  <div className="font-mono text-[10px] text-[#E6D35C] mb-1">MOTION &amp; COMPLETION UX</div>
                  <p className="text-[#D4D4D4] leading-relaxed">
                    {human.designTokens.motionCurves} · {human.designTokens.completionDelight}
                  </p>
                </div>
              </div>
            )}
            {human?.screenFlows && human.screenFlows.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {human.screenFlows.map((sf, idx) => (
                  <div key={idx} className="p-5 bg-[#0B0B0B] border border-[#1E1E1E] space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2 font-mono">
                      <span className="text-[#00F0FF]">{sf.persona}</span>
                      <span className="text-[#8A8A8A]">{sf.route}</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-white">{sf.screenName}</h3>
                    <ul className="space-y-1 text-[#C4C4C4]">
                      {sf.componentsAndPrimitives.map((comp, j) => (
                        <li key={j}>— {comp}</li>
                      ))}
                    </ul>
                    <div className="pt-2 border-t border-[#181818] space-y-1 text-[#A3A3A3]">
                      <div><span className="text-white">Loading:</span> {sf.states.loading}</div>
                      <div><span className="text-white">Empty:</span> {sf.states.empty}</div>
                      <div><span className="text-white">Error:</span> {sf.states.error}</div>
                      {sf.stateModel && (
                        <div><span className="text-[#00F0FF]">State Model:</span> {sf.stateModel}</div>
                      )}
                      {sf.performanceBudget && (
                        <div><span className="text-[#E6D35C]">Perf Budget:</span> {sf.performanceBudget}</div>
                      )}
                      <div className="text-emerald-400 pt-1">{sf.accessibilityAndErgonomics}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Payment Custody & Failure Recovery */}
        {(human?.moneyAndStateMachines || (human?.failureAndRecoveryFlows && human.failureAndRecoveryFlows.length > 0)) && (
          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-white">
              Payment Custody &amp; Failure-Recovery Flows
            </h2>
            {human?.moneyAndStateMachines && (
              <div className="p-5 bg-[#0B0B0B] border border-[#1E1E1E] space-y-3 text-xs">
                <div className="font-mono text-[#E6D35C]">CUSTODY MODEL &amp; STATE TRANSITIONS</div>
                <p className="text-sm text-[#D4D4D4] leading-relaxed">
                  {human.moneyAndStateMachines.custodyModel}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#181818]">
                  <ul className="space-y-1.5 text-[#C4C4C4] font-mono">
                    {human.moneyAndStateMachines.stateTransitions.map((t, i) => (
                      <li key={i}>• {t}</li>
                    ))}
                  </ul>
                  <ul className="space-y-1.5 text-emerald-300">
                    {human.moneyAndStateMachines.invariants.map((inv, i) => (
                      <li key={i}>Invariant: {inv}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
            {human?.failureAndRecoveryFlows && human.failureAndRecoveryFlows.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {human.failureAndRecoveryFlows.map((fr, idx) => (
                  <div key={idx} className="p-4 bg-[#0B0B0B] border border-[#1E1E1E] space-y-2 text-xs">
                    <div className="font-semibold text-white">{fr.scenario}</div>
                    <div className="text-[#9CA3AF]">Detection: {fr.detection}</div>
                    <div className="text-[#00F0FF] font-mono">{fr.stateTransition}</div>
                    <div className="text-[#D4D4D4]">Recovery UI: {fr.userRecoveryUi}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 05. End-to-End Business & Launch Lifecycle */}
        <section className="space-y-5">
          <h2 className="font-display text-xl font-bold text-white">
            05. End-to-End Business &amp; Launch Lifecycle
          </h2>

          {lifecycle && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-[#0B0B0B] border border-[#1E1E1E] space-y-1.5">
                <div className="text-[11px] font-mono text-[#00F0FF]">GO-TO-MARKET</div>
                <p className="text-xs text-[#D4D4D4] leading-relaxed">
                  {lifecycle.goToMarketStrategy}
                </p>
              </div>
              <div className="p-4 bg-[#0B0B0B] border border-[#1E1E1E] space-y-1.5">
                <div className="text-[11px] font-mono text-[#E6D35C]">MONETIZATION</div>
                <p className="text-xs text-[#D4D4D4] leading-relaxed">
                  {lifecycle.monetizationModel}
                </p>
              </div>
              <div className="p-4 bg-[#0B0B0B] border border-[#1E1E1E] space-y-1.5">
                <div className="text-[11px] font-mono text-emerald-400">UNIT ECONOMICS</div>
                <p className="text-xs text-[#D4D4D4] leading-relaxed">
                  {lifecycle.unitEconomicsTarget}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(human?.buildSteps || []).map((step, i) => (
              <div
                key={i}
                className="p-6 bg-[#0B0B0B] border border-[#1E1E1E] space-y-3"
              >
                <div className="flex items-center justify-between text-xs font-mono text-[#8A8A8A]">
                  <span className="text-[#00F0FF]">{step.phase}</span>
                  <span>{step.durationEstimate}</span>
                </div>
                <h3 className="font-display text-base font-bold text-white">
                  {step.title}
                </h3>
                <ul className="space-y-2 text-sm text-[#C4C4C4]">
                  {step.deliverables.map((d, j) => (
                    <li key={j} className="leading-relaxed">
                      — {d}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {lifecycle?.maturityMilestones && lifecycle.maturityMilestones.length > 0 && (
            <div className="p-5 bg-[#0B0B0B] border border-[#1E1E1E] space-y-2">
              <div className="text-xs font-mono text-[#8A8A8A]">FULL MATURITY LIFECYCLE</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#D4D4D4]">
                {lifecycle.maturityMilestones.map((m, idx) => (
                  <div key={idx} className="p-3 bg-[#08090B] border border-[#181818]">
                    {m}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 06. Decisions to Finalize */}
        <section>
          <h2 className="font-display text-xl font-bold text-white mb-4">
            06. Final Decisions Before Launch
          </h2>
          <div className="border border-[#1E1E1E] divide-y divide-[#1E1E1E] bg-[#0B0B0B]">
            {(human?.decisionsToMake || []).map((dec) => (
              <div key={dec.id} className="p-5 space-y-2">
                <h3 className="text-base font-semibold text-white">{dec.question}</h3>
                <p className="text-sm text-[#A3A3A3]">{dec.impact}</p>
                <div className="pt-1 text-xs text-[#D4D4D4]">
                  <span className="text-[#00F0FF] font-medium">Recommended: </span>
                  {dec.recommendedDefault}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Packaged Revenue Add-Ons (Optional Extras for Builders & Teams) */}
        <section className="pt-6 border-t border-[#1E1E1E]">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Pro Execution Add-Ons
              </h2>
              <p className="text-xs text-[#9CA3AF] mt-1">
                Optional engineering, monetization, and launch-verification packages compiled alongside your plan.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Add-On 1: IDE Code Pack */}
            <div className="p-6 bg-[#0B0B0B] border border-[#1E1E1E] flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="inline-flex items-center gap-1.5 text-[#00F0FF]">
                    <Package size={13} />
                    <span>ADD-ON PACK</span>
                  </span>
                  <span className="text-white font-semibold">$19</span>
                </div>
                <h3 className="font-display text-base font-bold text-white">
                  IDE Autopilot Code Pack
                </h3>
                <p className="text-xs text-[#A3A3A3] leading-relaxed">
                  Drop-in <code className="text-white">AGENTS.md</code>, locked module contracts, and starter code files so Cursor or VS Code builds cleanly without breaking.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveAddOn("ide")}
                className="w-full py-2.5 text-xs font-semibold border border-[#2A2A2A] bg-[#121214] hover:border-[#00F0FF] text-white transition-colors cursor-pointer"
              >
                Open IDE Pack
              </button>
            </div>

            {/* Add-On 2: Business & Revenue Model */}
            <div className="p-6 bg-[#0B0B0B] border border-[#1E1E1E] flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="inline-flex items-center gap-1.5 text-[#E6D35C]">
                    <TrendingUp size={13} />
                    <span>ADD-ON PACK</span>
                  </span>
                  <span className="text-white font-semibold">$29</span>
                </div>
                <h3 className="font-display text-base font-bold text-white">
                  Pricing & Payment Architecture
                </h3>
                <p className="text-xs text-[#A3A3A3] leading-relaxed">
                  Per-feature unit margins, revenue tiers, card & automated settlement rails, and product capability map.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveAddOn("revenue")}
                className="w-full py-2.5 text-xs font-semibold border border-[#2A2A2A] bg-[#121214] hover:border-[#E6D35C] text-white transition-colors cursor-pointer"
              >
                Open Revenue Pack
              </button>
            </div>

            {/* Add-On 3: Launch & Policy Validator Tool */}
            <div className="p-6 bg-[#0B0B0B] border border-[#1E1E1E] flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <ShieldCheck size={13} />
                    <span>ADD-ON TOOL</span>
                  </span>
                  <span className="text-white font-semibold">$39</span>
                </div>
                <h3 className="font-display text-base font-bold text-white">
                  Launch Validator & Risk Audit
                </h3>
                <p className="text-xs text-[#A3A3A3] leading-relaxed">
                  Interactive pre-launch policy validator, payment stress checks, and engineering gap report before shipping to customers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveAddOn("validator")}
                className="w-full py-2.5 text-xs font-semibold border border-[#2A2A2A] bg-[#121214] hover:border-emerald-400 text-white transition-colors cursor-pointer"
              >
                Open Validator Tool
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Add-On Inspection Modal */}
      {activeAddOn && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-5xl max-h-[88vh] bg-[#09090B] border border-[#262626] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E1E1E] bg-[#0D0D10]">
              <div className="flex items-center gap-2.5">
                <Lock size={15} className="text-[#00F0FF]" />
                <span className="font-display font-bold text-white text-base">
                  {activeAddOn === "ide"
                    ? "IDE Autopilot Code Pack"
                    : activeAddOn === "revenue"
                    ? "Pricing & Payment Architecture"
                    : "Launch Validator & Risk Audit"}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onDownloadZip}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#00F0FF] hover:bg-white text-black cursor-pointer"
                >
                  <Download size={13} />
                  <span>Export Bundle</span>
                </button>
                <button
                  ref={closeModalBtnRef}
                  type="button"
                  onClick={() => setActiveAddOn(null)}
                  aria-label="Close add-on drawer"
                  className="p-1.5 border border-[#262626] text-[#9CA3AF] hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {activeAddOn === "ide" && (
                <>
                  {m2m?.agentsMd && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono text-[#00F0FF]">AGENTS.md (Drop into repo root)</span>
                        <button
                          type="button"
                          onClick={() => copyText("addon-agents", m2m.agentsMd)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-mono border border-[#262626] hover:border-[#00F0FF] text-white cursor-pointer"
                        >
                          {copiedKey === "addon-agents" ? <Check size={12} /> : <Copy size={12} />}
                          <span>{copiedKey === "addon-agents" ? "Copied" : "Copy AGENTS.md"}</span>
                        </button>
                      </div>
                      <pre className="p-4 bg-[#050505] border border-[#1E1E1E] text-xs font-mono text-[#D4D4D4] overflow-x-auto max-h-72 leading-relaxed">
                        <code>{m2m.agentsMd}</code>
                      </pre>
                    </div>
                  )}

                  {m2m?.canonicalEntities && m2m.canonicalEntities.length > 0 && (
                    <div className="space-y-3">
                      <div className="text-xs font-mono text-[#8A8A8A]">
                        CANONICAL ENTITIES, BOUNDED CONTEXTS &amp; QUERY INDEXES ({m2m.canonicalEntities.length})
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {m2m.canonicalEntities.map((e) => (
                          <div key={e.entity} className="p-4 bg-[#0D0D10] border border-[#1E1E1E] space-y-1.5 text-xs font-mono">
                            <div className="flex flex-wrap justify-between gap-2">
                              <span className="text-white font-semibold">{e.entity}</span>
                              <span className="text-[#00F0FF]">
                                {e.boundedContext || "Core Domain"} · {e.dataClassification || "authoritative"}
                              </span>
                            </div>
                            <div className="text-[#9CA3AF]">PK: {e.primaryKey}</div>
                            <div className="text-[#D4D4D4]">{e.fields.join(", ")}</div>
                            {e.indexes?.length ? (
                              <div className="text-emerald-300">Indexes: {e.indexes.join("; ")}</div>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    <div className="text-xs font-mono text-[#8A8A8A]">
                      MODULE CONTRACTS ({m2m?.moduleContracts?.length || 0})
                    </div>
                    {(m2m?.moduleContracts || []).map((c) => (
                      <div key={c.contractId} className="p-4 bg-[#0D0D10] border border-[#1E1E1E] space-y-2 text-xs font-mono">
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="text-[#00F0FF] font-semibold">
                            {c.contractId} · {c.filePath}
                            {c.boundedContext ? ` · ${c.boundedContext}` : ""}
                          </span>
                          <span className="text-emerald-400">$ {c.verificationCommand}</span>
                        </div>
                        {c.taskEndpoint && (
                          <div className="text-[#E6D35C]">Task Endpoint: {c.taskEndpoint}</div>
                        )}
                        {c.rbacRoles?.length ? (
                          <div className="text-[#A3A3A3]">RBAC: {c.rbacRoles.join(", ")}</div>
                        ) : null}
                        {c.injectedDependencies?.length ? (
                          <div className="text-[#C4C4C4]">DI Boundaries: {c.injectedDependencies.join("; ")}</div>
                        ) : null}
                        {c.outboxEvents?.length ? (
                          <div className="text-[#9CA3AF]">Outbox Events: {c.outboxEvents.join("; ")}</div>
                        ) : null}
                        {c.compensationRule && (
                          <div className="text-amber-300">Compensation: {c.compensationRule}</div>
                        )}
                        <div className="text-[#D4D4D4]">
                          {c.inputSchema} → {c.outputSchema}
                        </div>
                      </div>
                    ))}
                  </div>

                  {m2m?.tddTestMatrix && m2m.tddTestMatrix.length > 0 && (
                    <div className="space-y-3">
                      <div className="text-xs font-mono text-[#8A8A8A]">
                        TDD RED-GREEN TEST MATRIX ({m2m.tddTestMatrix.length})
                      </div>
                      {m2m.tddTestMatrix.map((t) => (
                        <div key={t.testId} className="p-4 bg-[#0D0D10] border border-[#1E1E1E] space-y-1.5 text-xs font-mono">
                          <div className="text-[#00F0FF] font-semibold">
                            {t.testId} · {t.requirementId} ↔ {t.contractId} ({t.targetFile})
                          </div>
                          <div className="text-red-300">{t.redFailingCondition}</div>
                          <div className="text-emerald-300">{t.greenPassingAssertion}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeAddOn === "revenue" && (
                <>
                  <div className="overflow-x-auto border border-[#1E1E1E] bg-[#0B0B0B]">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#1E1E1E] text-xs font-mono text-[#8A8A8A] bg-[#080808]">
                          <th className="py-3 px-4">CAPABILITY</th>
                          <th className="py-3 px-4">BILLING UNIT</th>
                          <th className="py-3 px-4 text-right">FLOOR</th>
                          <th className="py-3 px-4 text-right">MARGIN</th>
                          <th className="py-3 px-4">SETTLEMENT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1A1A1A] text-sm">
                        {(result.capabilities || []).map((cap) => (
                          <tr key={cap.id}>
                            <td className="py-3 px-4 font-medium text-white">{cap.name}</td>
                            <td className="py-3 px-4 font-mono text-xs text-[#9CA3AF]">
                              {cap.pricingModel?.billingUnit || "Per Execution"}
                            </td>
                            <td className="py-3 px-4 font-mono text-right text-[#00F0FF]">
                              ${(cap.pricingModel?.priceFloor ?? 0).toFixed(4)}
                            </td>
                            <td className="py-3 px-4 font-mono text-right text-emerald-400">
                              {cap.pricingModel?.marginEstimate ?? 0}%
                            </td>
                            <td className="py-3 px-4 text-xs text-[#D4D4D4]">
                              {cap.pricingModel?.settlementCompat || "Automated Escrow"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="p-4 bg-[#0B0B0B] border border-[#1E1E1E]">
                    <CapabilityGraphComponent
                      companyGraph={result.companyGraph}
                      capabilities={result.capabilities}
                    />
                  </div>
                </>
              )}

              {activeAddOn === "validator" && (
                <>
                  {officialCert && (
                    <div className="p-4 bg-[#0A0E12] border border-[#00F0FF]/35 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                        <span className="text-emerald-400 font-semibold">
                          ABIDE II OFFICIAL CRYPTOGRAPHIC STAMP · {officialCert.certificateId}
                        </span>
                        <span className="text-[#9CA3AF]">
                          Scope: Pre-Build Spec Seal · Post-Build Audit Pending (&gt;={officialCert.minimumExternalAuditScore}/100)
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono">
                        <div className="p-3 bg-[#080A0D] border border-[#1E1E1E] space-y-1">
                          <div className="text-[#00F0FF]">SEKED v4.02 TRIAGE</div>
                          <div className="text-white">{officialCert.seked.directive} (Score {officialCert.seked.compositeScore}/9)</div>
                          <div className="text-[#9CA3AF]">
                            Hoverboard Gate: {officialCert.seked.hoverboardPassed ? "PASS" : "GATED"}
                          </div>
                        </div>
                        <div className="p-3 bg-[#080A0D] border border-[#1E1E1E] space-y-1">
                          <div className="text-[#00F0FF]">SMT / Z3 CONSTRAINTS</div>
                          <div className="text-white">{officialCert.z3Verification.status} ({officialCert.z3Verification.checkedAssertionsCount} checks)</div>
                          <div className="text-[#9CA3AF]">{officialCert.z3Verification.solverType}</div>
                        </div>
                        <div className="p-3 bg-[#080A0D] border border-[#1E1E1E] space-y-1">
                          <div className="text-[#00F0FF]">TLA+ STATE SPACE</div>
                          <div className="text-white">{officialCert.tlaVerification.status}</div>
                          <div className="text-[#9CA3AF]">
                            {officialCert.tlaVerification.statesExplored} states · {officialCert.tlaVerification.transitionsChecked} transitions
                          </div>
                        </div>
                      </div>
                      <div className="font-mono text-[11px] text-[#9CA3AF] break-all pt-1">
                        HMAC Seal ({officialCert.algorithm}): {officialCert.hmacSignature}
                      </div>
                    </div>
                  )}

                  {qualityGate && (
                    <div className="p-4 bg-[#0D0D10] border border-[#1E1E1E] space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-mono text-emerald-400">
                          90+ EXTERNAL AUDIT ACCEPTANCE GATE
                        </span>
                        <span className="text-xs font-mono text-amber-300">
                          {qualityGate.projectedScore !== null
                            ? `Audited ${qualityGate.projectedScore}/100 (Minimum ${qualityGate.minimumRequired})`
                            : `Pending Independent Audit (Min ${qualityGate.minimumRequired}/100 · Self-Grading Disabled)`}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {qualityGate.categories.map((cat) => (
                          <div key={cat.name} className="p-3 bg-[#09090B] border border-[#181818] space-y-1 text-xs">
                            <div className="flex items-center justify-between font-mono">
                              <span className="text-white font-semibold">{cat.name}</span>
                              <span className="text-[#00F0FF]">
                                {cat.score !== null
                                  ? `${cat.score}/${cat.maxScore}`
                                  : `Min ${cat.minRequired ?? Math.round(cat.maxScore * 0.9)}/${cat.maxScore} · Pending`}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#9CA3AF] leading-relaxed">{cat.standard}</p>
                          </div>
                        ))}
                      </div>
                      <div className="pt-2 border-t border-[#181818] space-y-1.5">
                        <div className="text-[11px] font-mono text-[#8A8A8A]">ZERO-TOLERANCE CHECKS</div>
                        {qualityGate.zeroToleranceChecks.map((chk, idx) => (
                          <div key={idx} className="text-xs text-[#D4D4D4]">— {chk}</div>
                        ))}
                      </div>
                    </div>
                  )}

                  {result.gapsReport && result.gapsReport.length > 0 && (
                    <div className="p-4 bg-[#0D0D10] border border-[#1E1E1E] space-y-3">
                      <div className="text-xs font-mono text-[#8A8A8A]">PRE-LAUNCH RISK & GAP AUDIT</div>
                      <div className="divide-y divide-[#181818]">
                        {result.gapsReport.map((gap, idx) => (
                          <div key={idx} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <div>
                              <span
                                className={`font-mono font-semibold mr-2 ${
                                  gap.severity === "Critical"
                                    ? "text-red-400"
                                    : gap.severity === "Medium"
                                    ? "text-amber-400"
                                    : "text-[#00F0FF]"
                                }`}
                              >
                                {gap.severity}
                              </span>
                              <span className="text-white font-semibold">{gap.system}:</span>{" "}
                              <span className="text-[#D4D4D4]">{gap.missing}</span>
                            </div>
                            <span className="text-[#9CA3AF]">{gap.impact}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="p-4 bg-[#0B0B0B] border border-[#1E1E1E]">
                    <GovernanceSimulator capabilities={result.capabilities} />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
