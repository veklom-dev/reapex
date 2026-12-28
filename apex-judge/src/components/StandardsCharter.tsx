import { Check, Layers, ShieldAlert } from "lucide-react";
import {
  ARTIFACT_STAGES,
  PASSING_TOTAL_THRESHOLD,
  RUBRIC_CATEGORIES,
  STACK_PROFILES,
  ZERO_TOLERANCE_GATES,
} from "../lib/standardsCatalog";
import type { ArtifactStage, TargetStack } from "../types/audit";

interface StandardsCharterProps {
  defaultStack: TargetStack;
  onChangeDefaultStack: (stack: TargetStack) => void;
}

const STAGE_KEYS: ArtifactStage[] = [
  "design-spec",
  "implementation-plan",
  "code-implementation",
  "agent-skill",
];

export function StandardsCharter({
  defaultStack,
  onChangeDefaultStack,
}: StandardsCharterProps) {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
          Standards Charter &amp; 100-Point Rubric
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-2xl">
          The binding quality contract enforced by Apex Judge. Every artifact must achieve at least {PASSING_TOTAL_THRESHOLD}/100, clear every category floor, and pass all {ZERO_TOLERANCE_GATES.length} Zero Tolerance Iron Laws.
        </p>
      </div>

      {/* Default Target Stack Profile Selector */}
      <section aria-label="Target Stack Enforcement Profile" className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Active Stack Enforcement Profile
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(Object.keys(STACK_PROFILES) as TargetStack[]).map((stackKey) => {
            const profile = STACK_PROFILES[stackKey];
            const isSelected = defaultStack === stackKey;

            return (
              <button
                key={stackKey}
                type="button"
                onClick={() => onChangeDefaultStack(stackKey)}
                className={`text-left p-5 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between gap-4 ${
                  isSelected
                    ? "bg-blue-50/50 border-blue-600"
                    : "bg-white border-slate-200 hover:border-slate-300"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {profile.label}
                    </span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                        <Check className="w-3.5 h-3.5" />
                        Default
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    {profile.summary}
                  </p>
                </div>

                <ul className="space-y-1.5 border-t border-slate-200/70 pt-3">
                  {profile.keyChecks.slice(0, 3).map((item, idx) => (
                    <li key={idx} className="text-xs text-slate-600 flex gap-2">
                      <span className="text-slate-400">–</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>
      </section>

      {/* Artifact Stage Reviewer Lenses */}
      <section aria-label="Artifact Stage Reviewer Lenses" className="bg-white rounded-xl border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
          <Layers className="w-4 h-4 text-blue-600 shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Artifact Stage Review Rubrics (4 Stages)
            </h2>
            <p className="text-xs text-slate-500">
              Apex Judge shifts its reviewer lens depending on whether you submit a high-level spec, a task plan, a code diff, or a reusable AI skill.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-slate-200">
          {STAGE_KEYS.map((key) => {
            const stage = ARTIFACT_STAGES[key];
            return (
              <div key={key} className="bg-white p-6 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{stage.label}</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {stage.description}
                  </p>
                </div>
                <ul className="space-y-1.5 border-t border-slate-100 pt-3">
                  {stage.reviewerLens.map((item, idx) => (
                    <li key={idx} className="text-xs text-slate-700 leading-relaxed flex gap-2">
                      <span className="text-slate-400 select-none">–</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6 Weighted Rubric Categories */}
      <section
        aria-label="100-Point Scoring Breakdown"
        className="bg-white rounded-xl border border-slate-200"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Quality Control Scoring System (100 Points)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Minimum passing score: 90.0/100 across all six weighted pillars.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-slate-900">
            Total: 100 pts · Floor: 90.0 pts
          </span>
        </div>

        <div className="divide-y divide-slate-200">
          {RUBRIC_CATEGORIES.map((cat, idx) => (
            <div
              key={cat.id}
              className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
            >
              <div className="lg:col-span-4">
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  0{idx + 1}. Weight: {cat.maxPoints} pts · Min: {cat.minRequired} pts
                </div>
                <h3 className="text-sm font-semibold text-slate-900 mt-1">
                  {cat.label}
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  {cat.description}
                </p>
              </div>
              <ul className="lg:col-span-8 space-y-2">
                {cat.criteria.map((criterion, cIdx) => (
                  <li
                    key={cIdx}
                    className="text-xs text-slate-700 bg-slate-50 border border-slate-200/80 rounded-lg px-3.5 py-2.5 leading-relaxed"
                  >
                    {criterion}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Zero Tolerance Auto-Reject Gates */}
      <section
        aria-label="Zero Tolerance Auto-Reject Gates"
        className="bg-white rounded-xl border border-slate-200"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Zero Tolerance Iron Laws ({ZERO_TOLERANCE_GATES.length} Automatic Reject Triggers)
            </h2>
            <p className="text-xs text-slate-500">
              Any violation below immediately forces a REJECT verdict regardless of raw category totals.
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-200">
          {ZERO_TOLERANCE_GATES.map((gate) => (
            <div
              key={gate.code}
              className="px-6 py-4 flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-6"
            >
              <span className="font-mono text-xs font-bold text-red-700 w-16 shrink-0">
                {gate.code}
              </span>
              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{gate.label}</h3>
                  <span aria-hidden="true" className="text-slate-300 text-xs">
                    ·
                  </span>
                  <span className="text-xs text-slate-500">{gate.source}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {gate.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
