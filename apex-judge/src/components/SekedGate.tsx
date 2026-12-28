import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Gauge,
  KeyRound,
  Loader2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  compileSekedTelemetry,
  SEKED_TELEMETRY_PRESETS,
  type SekedCompilationResult,
  type SekedPrimitives,
  type SekedSensorTelemetryInput,
} from "../lib/sekedCompiler";

interface SekedGateProps {
  channelId: string;
}

type PrimitiveTab = keyof SekedPrimitives;

const PRIMITIVE_TABS: Array<{ key: PrimitiveTab; label: string; subtitle: string }> = [
  { key: "E", label: "E · Energy", subtitle: "EDP, CO2 Router, DDR5 Roofline & SARC" },
  { key: "R", label: "R · Resistance", subtitle: "JEPA Surprise, Z3 15ms, Proofreading Λ & Optical" },
  { key: "C", label: "C · Clarity", subtitle: "Hill φ(x), NoisyCoconut, Probe R² & σ₁/MMD" },
  { key: "D", label: "D · Drive", subtitle: "LeHami p_t, BiJEPA X↔Y, KV-PRM & Verifier V_P" },
  { key: "S", label: "S · Stability", subtitle: "Symplectic |log|det J|| & Baseline Integrity" },
];

export function SekedGate({ channelId }: SekedGateProps) {
  const [activePresetId, setActivePresetId] = useState<string>(SEKED_TELEMETRY_PRESETS[0].id);
  const [telemetry, setTelemetry] = useState<SekedSensorTelemetryInput>(
    () => structuredClone(SEKED_TELEMETRY_PRESETS[0].telemetry)
  );
  const [activeTab, setActiveTab] = useState<PrimitiveTab>("C");
  const [compilingServer, setCompilingServer] = useState(false);
  const [serverResult, setServerResult] = useState<SekedCompilationResult | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  const localResult = useMemo(() => compileSekedTelemetry(telemetry), [telemetry]);

  // Display live server CAPPO permit only when it matches the current compiled state & digest
  const activeCappoPermit =
    serverResult && serverResult.rfc8785Digest === localResult.rfc8785Digest
      ? serverResult.cappoPermit
      : undefined;

  const handleLoadPreset = (presetId: string) => {
    const found = SEKED_TELEMETRY_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(found.id);
    setTelemetry(structuredClone(found.telemetry));
    setServerError(null);
  };

  const updateEnergy = <K extends keyof SekedSensorTelemetryInput["energy"]>(
    key: K,
    value: SekedSensorTelemetryInput["energy"][K]
  ) => {
    setActivePresetId("custom");
    setTelemetry((prev) => ({ ...prev, energy: { ...prev.energy, [key]: value } }));
  };

  const updateResistance = <K extends keyof SekedSensorTelemetryInput["resistance"]>(
    key: K,
    value: SekedSensorTelemetryInput["resistance"][K]
  ) => {
    setActivePresetId("custom");
    setTelemetry((prev) => ({
      ...prev,
      resistance: { ...prev.resistance, [key]: value },
    }));
  };

  const updateClarity = <K extends keyof SekedSensorTelemetryInput["clarity"]>(
    key: K,
    value: SekedSensorTelemetryInput["clarity"][K]
  ) => {
    setActivePresetId("custom");
    setTelemetry((prev) => ({ ...prev, clarity: { ...prev.clarity, [key]: value } }));
  };

  const updateDrive = <K extends keyof SekedSensorTelemetryInput["drive"]>(
    key: K,
    value: SekedSensorTelemetryInput["drive"][K]
  ) => {
    setActivePresetId("custom");
    setTelemetry((prev) => ({ ...prev, drive: { ...prev.drive, [key]: value } }));
  };

  const updateStability = <K extends keyof SekedSensorTelemetryInput["stability"]>(
    key: K,
    value: SekedSensorTelemetryInput["stability"][K]
  ) => {
    setActivePresetId("custom");
    setTelemetry((prev) => ({
      ...prev,
      stability: { ...prev.stability, [key]: value },
    }));
  };

  const handleCompileOnServer = async () => {
    setCompilingServer(true);
    setServerError(null);
    try {
      const response = await fetch("/api/seked/compile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telemetry, channelId }),
      });
      const data = await response.json();
      if (!response.ok) {
        setServerError(data.error || "SEKED server compilation failed.");
        return;
      }
      setServerResult(data as SekedCompilationResult);
    } catch {
      setServerError("Unable to reach /api/seked/compile.");
    } finally {
      setCompilingServer(false);
    }
  };

  const handleCopyPayload = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(
          {
            stateCode: localResult.stateCode,
            primitives: localResult.primitives,
            metrics: localResult.metrics,
            directive: localResult.directive,
            runtimeBinding: localResult.runtimeBinding,
            denoise: localResult.denoise,
            rfc8785Digest: localResult.rfc8785Digest,
            cappoPermit: activeCappoPermit ?? null,
          },
          null,
          2
        )
      );
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      setCopiedJson(false);
    }
  };

  const familyColors =
    localResult.actionFamily === "EXECUTE_EXPAND"
      ? {
          border: "border-emerald-200",
          bg: "bg-emerald-50/70",
          badge: "bg-emerald-700 text-white",
          text: "text-emerald-900",
          subtext: "text-emerald-800",
        }
      : localResult.actionFamily === "CLARIFY_WAIT"
      ? {
          border: "border-amber-200",
          bg: "bg-amber-50/70",
          badge: "bg-amber-600 text-white",
          text: "text-amber-950",
          subtext: "text-amber-900",
        }
      : {
          border: "border-red-200",
          bg: "bg-red-50/70",
          badge: "bg-red-700 text-white",
          text: "text-red-950",
          subtext: "text-red-800",
        };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            SEKED Closed-Loop Telemetry Gate
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Replaces subjective self-reporting with objective hardware sensors and external verifiers. Denoises latent telemetry before quantizing{" "}
            <span className="font-mono text-slate-800">[E][R][C][D][S]</span> onto 0–9 and binding the directive to live runtime enforcement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyPayload}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            {copiedJson ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedJson ? "Copied State JSON" : "Copy Compiled JSON"}
          </button>
          <button
            type="button"
            onClick={handleCompileOnServer}
            disabled={compilingServer}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            {compilingServer ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <KeyRound className="w-3.5 h-3.5" />
            )}
            Compile &amp; Bind via Server
          </button>
        </div>
      </div>

      {/* Telemetry Scenario Presets */}
      <section
        aria-label="Objective Telemetry Presets"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {SEKED_TELEMETRY_PRESETS.map((preset) => {
          const isSelected = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleLoadPreset(preset.id)}
              className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer space-y-1 ${
                isSelected
                  ? "border-slate-900 bg-white ring-1 ring-slate-900/10"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  {preset.label}
                </span>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    preset.expectedFamily === "EXECUTE_EXPAND"
                      ? "bg-emerald-600"
                      : preset.expectedFamily === "CLARIFY_WAIT"
                      ? "bg-amber-500"
                      : "bg-red-600"
                  }`}
                />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                {preset.description}
              </p>
            </button>
          );
        })}
      </section>

      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-900"
        >
          {serverError}
        </div>
      )}

      {/* Primary Output: 5-Digit [E][R][C][D][S] State, Metrics, Directive & Runtime Binding */}
      <section
        aria-label="Compiled SEKED State and Runtime Binding"
        data-testid="seked-directive-card"
        className={`rounded-xl border ${familyColors.border} ${familyColors.bg} p-5 space-y-4`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* 5-Digit [E][R][C][D][S] Monospace Vector */}
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Quantized State [E][R][C][D][S]
              </p>
              <div
                data-testid="seked-state-code"
                className="inline-flex items-center gap-1.5"
              >
                {(["E", "R", "C", "D", "S"] as PrimitiveTab[]).map((k) => (
                  <div
                    key={k}
                    className="w-11 h-12 rounded-lg bg-white border border-slate-200 flex flex-col items-center justify-center shadow-2xs"
                  >
                    <span className="text-[10px] font-mono text-slate-400 leading-none">
                      {k}
                    </span>
                    <span className="text-lg font-bold font-mono tabular-nums text-slate-900 leading-tight">
                      {localResult.primitives[k]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="h-12 w-px bg-slate-300/70 hidden sm:block" />

            {/* Stateless Compiler Invariants */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-[11px] font-medium text-slate-600">σ Ratio</p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {localResult.metrics.sigma.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-600">Clarity (CI)</p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {localResult.metrics.clarityIndex.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-600">Stability (SI)</p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {localResult.metrics.stabilityIndex.toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          {/* Active Directive & Enforcement Badge */}
          <div className="flex flex-col lg:items-end gap-1.5">
            <div className="flex items-center gap-2">
              <span
                data-testid="seked-directive-badge"
                className={`px-3 py-1 rounded-md text-xs font-mono font-bold tracking-wide ${familyColors.badge}`}
              >
                {localResult.directive}
              </span>
              <span className="text-xs font-mono text-slate-600">
                {localResult.rfc8785Digest.slice(0, 22)}...
              </span>
            </div>
            <p className={`text-xs font-semibold ${familyColors.text}`}>
              {localResult.runtimeBinding.runtimeAction}
            </p>
          </div>
        </div>

        {/* Runtime Binding Details & Live CAPPO Permit */}
        <div className="rounded-lg bg-white/90 border border-slate-200/80 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            {localResult.actionFamily === "EXECUTE_EXPAND" ? (
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            ) : localResult.actionFamily === "CLARIFY_WAIT" ? (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            )}
            <p className="text-xs text-slate-700 leading-relaxed">
              {localResult.runtimeBinding.summary}
            </p>
          </div>

          {activeCappoPermit ? (
            <div
              data-testid="seked-cappo-permit"
              className="shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-right"
            >
              <p className="text-[11px] font-mono font-bold text-emerald-800">
                {activeCappoPermit.permitId}
              </p>
              <p className="text-[10px] font-mono text-emerald-700">
                Single-Use CAPPO · run_now
              </p>
            </div>
          ) : localResult.runtimeBinding.stochasticResetRequired ? (
            <div className="shrink-0 inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-mono font-semibold text-red-800">
              <RotateCcw className="w-3.5 h-3.5" />
              Stochastic Reset Staged
            </div>
          ) : null}
        </div>
      </section>

      {/* Stage 1 Sentinel Diagnostics & 3-Stage Closed-Loop Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Stage 1 Denoise + 5-Primitive Objective Map */}
        <section
          aria-label="Closed-Loop Denoising and Primitive Breakdown"
          className="lg:col-span-5 space-y-4"
        >
          {/* Stage 1: Denoise Before Quantizing */}
          <div
            data-testid="seked-denoise-panel"
            className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-slate-700" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Stage 1 · Denoise &amp; Collapse Sentinels
                </h2>
              </div>
              <span
                className={`text-[11px] font-mono font-semibold ${
                  localResult.denoise.activeSentinelAlerts.length === 0
                    ? "text-emerald-700"
                    : "text-red-700"
                }`}
              >
                {localResult.denoise.activeSentinelAlerts.length === 0
                  ? "ALL CLEAR"
                  : `${localResult.denoise.activeSentinelAlerts.length} ALERT(S)`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                <p className="text-[11px] text-slate-500">Hill Filter φ(x)</p>
                <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                  {localResult.denoise.hillFilteredSignal.toFixed(3)}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                <p className="text-[11px] text-slate-500">Noise Floor σ²√(d/T)</p>
                <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                  {localResult.denoise.finiteSampleNoiseFloor.toFixed(4)}
                </p>
              </div>
            </div>

            {localResult.denoise.activeSentinelAlerts.length > 0 ? (
              <ul className="space-y-1.5">
                {localResult.denoise.activeSentinelAlerts.map((alertText, idx) => (
                  <li
                    key={idx}
                    className="text-xs text-red-900 bg-red-50/70 border border-red-200 rounded-lg px-3 py-2 leading-snug"
                  >
                    {alertText}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                No signal collapse, spectral/MMD drift, DDR5 saturation, Z3 timeout, or optical faults detected. Primitives are safe to quantize.
              </p>
            )}
          </div>

          {/* Stage 2: Objective Sensor Mapping per Primitive */}
          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            <div className="px-4 py-3 flex items-center gap-2">
              <Gauge className="w-4 h-4 text-slate-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Stage 2 · Verified [E][R][C][D][S] Signals
              </h2>
            </div>

            {localResult.breakdown.map((item) => (
              <div key={item.key} className="p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-xs font-bold font-mono text-slate-900">
                      [{item.key}] {item.name}
                    </span>
                    <span className="text-[11px] text-slate-500 ml-2">
                      {item.measures}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums px-2 py-0.5 rounded ${
                      item.status === "healthy"
                        ? "bg-emerald-50 text-emerald-800"
                        : item.status === "degraded"
                        ? "bg-amber-50 text-amber-800"
                        : "bg-red-50 text-red-800"
                    }`}
                  >
                    {item.quantized} / 9
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {item.signals.map((sig) => (
                    <div
                      key={sig.label}
                      className={`rounded border px-2 py-1 text-[11px] flex items-center justify-between gap-1 ${
                        sig.alert
                          ? "border-red-200 bg-red-50/50 text-red-900"
                          : "border-slate-100 bg-slate-50/70 text-slate-700"
                      }`}
                    >
                      <span className="truncate">{sig.label}</span>
                      <span className="font-mono font-medium shrink-0">{sig.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Interactive Objective Sensor & External Verifier Console */}
        <section
          aria-label="Objective Sensor and External Verifier Controls"
          className="lg:col-span-7 bg-white rounded-xl border border-slate-200 flex flex-col"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-slate-700" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Objective Sensor &amp; External Verifier Inputs
                </h2>
                <p className="text-xs text-slate-500">
                  Adjust any telemetry probe to inspect real-time denoising, collapse detection, and directive transitions.
                </p>
              </div>
            </div>
          </div>

          <div className="px-5 pt-4">
            <div
              role="tablist"
              aria-label="SEKED Primitive Sensor Groups"
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {PRIMITIVE_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === tab.key
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500 mt-2.5">
              {PRIMITIVE_TABS.find((t) => t.key === activeTab)?.subtitle}
            </p>
          </div>

          <div className="p-5 space-y-4">
            {activeTab === "E" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SensorSlider
                  id="sensor-edp"
                  label="Energy-Delay Product (EDP Ratio)"
                  value={telemetry.energy.edpRatio}
                  min={0.3}
                  max={3.0}
                  step={0.05}
                  display={`${telemetry.energy.edpRatio.toFixed(2)}x`}
                  hint="Lower is better (< 1.0x optimal compute efficiency)"
                  onChange={(v) => updateEnergy("edpRatio", v)}
                />
                <SensorSlider
                  id="sensor-co2"
                  label="CO2 Router Marginal Carbon"
                  value={telemetry.energy.gridCarbonGPerKwh}
                  min={20}
                  max={800}
                  step={10}
                  display={`${Math.round(telemetry.energy.gridCarbonGPerKwh)} gCO2/kWh`}
                  hint="Marginal grid carbon intensity"
                  onChange={(v) => updateEnergy("gridCarbonGPerKwh", v)}
                />
                <SensorSlider
                  id="sensor-water"
                  label="Regional Water Stress Index"
                  value={telemetry.energy.waterStressIndex}
                  min={0}
                  max={1}
                  step={0.02}
                  display={telemetry.energy.waterStressIndex.toFixed(2)}
                  hint="0.00 abundant cooling headroom · 1.00 severe stress"
                  onChange={(v) => updateEnergy("waterStressIndex", v)}
                />
                <SensorSlider
                  id="sensor-ddr5"
                  label="DDR5-5600 Memory Bandwidth"
                  value={telemetry.energy.ddr5BandwidthGbPerSec}
                  min={10}
                  max={80}
                  step={0.5}
                  display={`${telemetry.energy.ddr5BandwidthGbPerSec.toFixed(1)} GB/s`}
                  hint="76 GB/s roofline warning · 80 GB/s hard saturation"
                  onChange={(v) => updateEnergy("ddr5BandwidthGbPerSec", v)}
                />
                <SensorSlider
                  id="sensor-sarc"
                  label="Green SARC Token/Cost Budget"
                  value={telemetry.energy.greenSarcBudgetPct}
                  min={0}
                  max={100}
                  step={1}
                  display={`${Math.round(telemetry.energy.greenSarcBudgetPct)}%`}
                  hint="Remaining ecological/token budget headroom"
                  onChange={(v) => updateEnergy("greenSarcBudgetPct", v)}
                />
              </div>
            )}

            {activeTab === "R" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SensorSlider
                  id="sensor-jepa"
                  label="JEPA World-Model Surprise"
                  value={telemetry.resistance.jepaSurprise}
                  min={0}
                  max={1}
                  step={0.02}
                  display={telemetry.resistance.jepaSurprise.toFixed(2)}
                  hint="Unsupervised temporal prediction error"
                  onChange={(v) => updateResistance("jepaSurprise", v)}
                />
                <SensorSlider
                  id="sensor-z3"
                  label="Z3 Symbolic Solver Latency"
                  value={telemetry.resistance.z3LatencyMs}
                  min={0.5}
                  max={22}
                  step={0.2}
                  display={`${telemetry.resistance.z3LatencyMs.toFixed(1)} ms`}
                  hint="15.0 ms hard timeout boundary"
                  onChange={(v) => updateResistance("z3LatencyMs", v)}
                />
                <SensorSlider
                  id="sensor-lambda"
                  label="Kinetic Proofreading Ratio Λ (k_off / k_fwd)"
                  value={telemetry.resistance.proofreadingLambda}
                  min={0.1}
                  max={2.2}
                  step={0.05}
                  display={telemetry.resistance.proofreadingLambda.toFixed(2)}
                  hint="Λ > 1.0 indicates repeated unbinding dominates"
                  onChange={(v) => updateResistance("proofreadingLambda", v)}
                />
                <SensorSlider
                  id="sensor-drops"
                  label="Burst Packet Drops (Consecutive)"
                  value={telemetry.resistance.burstPacketDrops}
                  min={0}
                  max={8}
                  step={1}
                  display={`${telemetry.resistance.burstPacketDrops} drops`}
                  hint="3+ consecutive drops triggers physical fault"
                  onChange={(v) => updateResistance("burstPacketDrops", Math.round(v))}
                />
                <SensorSlider
                  id="sensor-fringe"
                  label="Optical Fringe Visibility V"
                  value={telemetry.resistance.opticalFringeVisibility}
                  min={0.93}
                  max={1.0}
                  step={0.001}
                  display={telemetry.resistance.opticalFringeVisibility.toFixed(3)}
                  hint="V ≤ 0.98 flags optical interference degradation"
                  onChange={(v) => updateResistance("opticalFringeVisibility", v)}
                />
                <SensorSlider
                  id="sensor-discard"
                  label="Optical Discard-Port Violations D_vio^0"
                  value={telemetry.resistance.discardPortViolations}
                  min={0}
                  max={6}
                  step={1}
                  display={`${telemetry.resistance.discardPortViolations}`}
                  hint="D_vio^0 > 1 flags optical discard-port anomaly"
                  onChange={(v) => updateResistance("discardPortViolations", Math.round(v))}
                />
              </div>
            )}

            {activeTab === "C" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SensorSlider
                  id="sensor-raw-amp"
                  label="Raw Latent Signal Amplitude x"
                  value={telemetry.clarity.rawSignalAmplitude}
                  min={0}
                  max={1}
                  step={0.02}
                  display={telemetry.clarity.rawSignalAmplitude.toFixed(2)}
                  hint={`Hill squashed φ(x) = ${localResult.denoise.hillFilteredSignal.toFixed(3)}`}
                  onChange={(v) => updateClarity("rawSignalAmplitude", v)}
                />
                <SensorSlider
                  id="sensor-hill-theta"
                  label="Hill Noise Threshold θ (N=4)"
                  value={telemetry.clarity.hillThresholdTheta}
                  min={0.15}
                  max={0.7}
                  step={0.01}
                  display={telemetry.clarity.hillThresholdTheta.toFixed(2)}
                  hint="Small-amplitude noise below θ is squashed toward 0"
                  onChange={(v) => updateClarity("hillThresholdTheta", v)}
                />
                <SensorSlider
                  id="sensor-coconut"
                  label="NoisyCoconut 5-Path Consensus"
                  value={telemetry.clarity.noisyCoconutAgreements}
                  min={0}
                  max={5}
                  step={1}
                  display={`${telemetry.clarity.noisyCoconutAgreements} / 5 paths`}
                  hint="5/5 unanimous agreement cuts error rates from 40–70% to <15%"
                  onChange={(v) => updateClarity("noisyCoconutAgreements", Math.round(v))}
                />
                <SensorSlider
                  id="sensor-probe-r2"
                  label="Held-Out Linear Probe R²"
                  value={telemetry.clarity.heldOutProbeR2}
                  min={0}
                  max={1}
                  step={0.02}
                  display={telemetry.clarity.heldOutProbeR2.toFixed(2)}
                  hint="Separates true state recovery from finite-sample collapse"
                  onChange={(v) => updateClarity("heldOutProbeR2", v)}
                />
                <SensorSlider
                  id="sensor-latent-var"
                  label="Observed Latent Variance"
                  value={telemetry.clarity.latentVariance}
                  min={0}
                  max={1}
                  step={0.02}
                  display={telemetry.clarity.latentVariance.toFixed(2)}
                  hint="High variance + low Probe R² triggers collapse sentinel"
                  onChange={(v) => updateClarity("latentVariance", v)}
                />
                <SensorSlider
                  id="sensor-iso"
                  label="Effective Rank / IsoScore"
                  value={telemetry.clarity.isoScore}
                  min={0}
                  max={1}
                  step={0.02}
                  display={telemetry.clarity.isoScore.toFixed(2)}
                  hint="Detects dimensional collapse (< 0.35 triggers sentinel)"
                  onChange={(v) => updateClarity("isoScore", v)}
                />
                <SensorSlider
                  id="sensor-sigma1"
                  label="Spectral Drift σ₁"
                  value={telemetry.clarity.spectralDriftSigma1}
                  min={0}
                  max={0.1}
                  step={0.002}
                  display={telemetry.clarity.spectralDriftSigma1.toFixed(3)}
                  hint="σ₁ > 0.030 triggers spectral drift alert"
                  onChange={(v) => updateClarity("spectralDriftSigma1", v)}
                />
                <SensorSlider
                  id="sensor-mmd"
                  label="MMD Distribution Drift"
                  value={telemetry.clarity.mmdDrift}
                  min={0}
                  max={0.15}
                  step={0.003}
                  display={telemetry.clarity.mmdDrift.toFixed(3)}
                  hint="MMD > 0.050 triggers distribution drift alert"
                  onChange={(v) => updateClarity("mmdDrift", v)}
                />
              </div>
            )}

            {activeTab === "D" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SensorSlider
                  id="sensor-momentum"
                  label="LeHami Canonical Momentum |p_t|"
                  value={telemetry.drive.canonicalMomentum}
                  min={0}
                  max={1}
                  step={0.02}
                  display={telemetry.drive.canonicalMomentum.toFixed(2)}
                  hint="Zero-parameter Savitzky-Golay directional velocity"
                  onChange={(v) => updateDrive("canonicalMomentum", v)}
                />
                <SensorSlider
                  id="sensor-bijepa"
                  label="BiJEPA Cycle Consistency (X ↔ Y)"
                  value={telemetry.drive.biJepaConsistency}
                  min={0}
                  max={1}
                  step={0.02}
                  display={telemetry.drive.biJepaConsistency.toFixed(2)}
                  hint="Prevents shortcut trajectories (< 0.45 caps Drive)"
                  onChange={(v) => updateDrive("biJepaConsistency", v)}
                />
                <SensorSlider
                  id="sensor-kvprm"
                  label="KV-PRM Step Trajectory Value"
                  value={telemetry.drive.kvPrmScore}
                  min={0}
                  max={1}
                  step={0.02}
                  display={`${telemetry.drive.kvPrmScore.toFixed(2)} (${telemetry.drive.kvPrmLatencyMs.toFixed(1)} ms)`}
                  hint="O(L) process reward model (~4.6 ms at 8B)"
                  onChange={(v) => updateDrive("kvPrmScore", v)}
                />
                <SensorSlider
                  id="sensor-uhead"
                  label="Uncertainty Head (UHead) Confidence"
                  value={telemetry.drive.uHeadConfidence}
                  min={0}
                  max={1}
                  step={0.02}
                  display={telemetry.drive.uHeadConfidence.toFixed(2)}
                  hint="Calibrated epistemic step certainty"
                  onChange={(v) => updateDrive("uHeadConfidence", v)}
                />
                <SensorSlider
                  id="sensor-vp"
                  label="Programmatic Verifier V_P(x, d)"
                  value={telemetry.drive.programmaticVerifierScore}
                  min={0}
                  max={1}
                  step={0.02}
                  display={telemetry.drive.programmaticVerifierScore.toFixed(2)}
                  hint="External deterministic check confirming convergence"
                  onChange={(v) => updateDrive("programmaticVerifierScore", v)}
                />
              </div>
            )}

            {activeTab === "S" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SensorSlider
                  id="sensor-jacobian"
                  label="Symplectic |log|det J|| (LeHami)"
                  value={telemetry.stability.jacobianLogDetAbs}
                  min={0}
                  max={0.4}
                  step={0.005}
                  display={telemetry.stability.jacobianLogDetAbs.toFixed(3)}
                  hint="0.000 = exact symplectic volume preservation (>0.12 flags drift)"
                  onChange={(v) => updateStability("jacobianLogDetAbs", v)}
                />
                <SensorSlider
                  id="sensor-integrity"
                  label="Structural Integrity Under Load"
                  value={telemetry.stability.structuralIntegrity}
                  min={0}
                  max={1}
                  step={0.02}
                  display={`${Math.round(telemetry.stability.structuralIntegrity * 100)}%`}
                  hint="Zero-tolerance gate & control-plane health under load"
                  onChange={(v) => updateStability("structuralIntegrity", v)}
                />
                <SensorSlider
                  id="sensor-checkpoint"
                  label="Verified Baseline Checkpoint Readiness"
                  value={telemetry.stability.baselineCheckpointHealth}
                  min={0}
                  max={1}
                  step={0.02}
                  display={`${Math.round(telemetry.stability.baselineCheckpointHealth * 100)}%`}
                  hint="Stochastic resetting fallback baseline readiness"
                  onChange={(v) => updateStability("baselineCheckpointHealth", v)}
                />
              </div>
            )}

            {/* 9-Directive Reference Matrix */}
            <div className="pt-3 border-t border-slate-100">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Closed-Loop Runtime Action Binding Rules
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                <div
                  className={`rounded-lg border p-2.5 ${
                    localResult.actionFamily === "HALT_SCALE_BACK"
                      ? "border-red-300 bg-red-50/70"
                      : "border-slate-200 bg-slate-50/60"
                  }`}
                >
                  <p className="font-mono font-bold text-red-800">HALT / SCALE BACK</p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    σ &lt; 1.0 or σ ≥ 6.0 or low SI → CO2 Router / SARC deny/throttle + stochastic reset to verified baseline.
                  </p>
                </div>
                <div
                  className={`rounded-lg border p-2.5 ${
                    localResult.actionFamily === "CLARIFY_WAIT"
                      ? "border-amber-300 bg-amber-50/70"
                      : "border-slate-200 bg-slate-50/60"
                  }`}
                >
                  <p className="font-mono font-bold text-amber-800">CLARIFY / WAIT</p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    CI &lt; 0.50 → NoisyCoconut 5-path counterfactual consensus or 15 ms Z3 symbolic gate before commit.
                  </p>
                </div>
                <div
                  className={`rounded-lg border p-2.5 ${
                    localResult.actionFamily === "EXECUTE_EXPAND"
                      ? "border-emerald-300 bg-emerald-50/70"
                      : "border-slate-200 bg-slate-50/60"
                  }`}
                >
                  <p className="font-mono font-bold text-emerald-800">EXECUTE / EXPAND</p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    σ ∈ [2.0, 6.0), CI ≥ 0.50, strong SI → Authorizes run_now under single-use VEKLOM CAPPO permit.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

interface SensorSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  hint: string;
  onChange: (value: number) => void;
}

function SensorSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  hint,
  onChange,
}: SensorSliderProps) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-slate-800">
          {label}
        </label>
        <span className="text-xs font-mono font-semibold text-slate-900 tabular-nums shrink-0">
          {display}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-slate-900 cursor-pointer"
      />
      <p className="text-[11px] text-slate-500">{hint}</p>
    </div>
  );
}
