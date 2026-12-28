import React, { useState } from "react";
import {
  Cell,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { BlueprintResult } from "../types";

interface BlueprintVisualGlanceProps {
  result: BlueprintResult;
}

const SLICE_COLORS = ["#00D8F0", "#34C759", "#E6D35C", "#E03CC0", "#9366FF"];

export const BlueprintVisualGlance: React.FC<BlueprintVisualGlanceProps> = ({
  result,
}) => {
  const [viewSlot, setViewSlot] = useState<"A" | "B">("A");

  const dual = result.dualBlueprint;
  const human = dual?.humanDocument;
  const m2m = dual?.m2mSpecification;
  const sync = dual?.dualPlaneSync;

  const featureCount = human?.coreFeatures?.length || 0;
  const contractCount = m2m?.moduleContracts?.length || 0;
  const tddCount = m2m?.tddTestMatrix?.length || 0;
  const milestoneCount = human?.buildSteps?.length || 0;
  const entityCount = m2m?.canonicalEntities?.length || 0;
  const contractInvariantCount = (m2m?.moduleContracts || []).reduce(
    (sum, c) => sum + (c.errorInvariants?.length || 0),
    0
  );
  const ledgerInvariantCount =
    human?.moneyAndStateMachines?.invariants?.length || 0;
  const ruleCount =
    sync?.ruleCount ||
    contractInvariantCount + ledgerInvariantCount ||
    m2m?.rbacMatrix?.length ||
    0;

  const compositionData = [
    { name: "Features", value: featureCount },
    { name: "Contracts", value: contractCount },
    { name: "TDD Gates", value: tddCount },
    { name: "Guardrails", value: ruleCount },
    { name: "Phases", value: milestoneCount },
  ].filter((item) => item.value > 0);

  const totalArtifacts = compositionData.reduce((sum, item) => sum + item.value, 0);

  const coverageScore = (count: number, target: number) =>
    Math.min(100, Math.round((count / target) * 100));

  const radarData = [
    { axis: "Features", value: coverageScore(featureCount, 5) },
    { axis: "Contracts", value: coverageScore(contractCount, 5) },
    { axis: "Tests", value: coverageScore(tddCount, 5) },
    { axis: "Guardrails", value: coverageScore(ruleCount, 8) },
    { axis: "Data Model", value: coverageScore(entityCount, 5) },
  ];

  return (
    <section
      aria-label="Visual plan summary"
      className="border border-white/10 bg-[#0A0D12]/90 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <h2 className="font-display text-base font-bold text-white">
            Plan at a Glance
          </h2>
          <p className="text-xs text-white/60 mt-0.5">
            Visual shape of features, contracts, guardrails, and tests compiled from your notes.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#11151D] border border-white/10">
          <button
            type="button"
            onClick={() => setViewSlot("A")}
            aria-pressed={viewSlot === "A"}
            className={`px-3 py-1 text-xs font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              viewSlot === "A"
                ? "bg-[#00D8F0] text-[#090B0E] font-bold"
                : "text-white/65 hover:text-white"
            }`}
          >
            Visual View
          </button>
          <button
            type="button"
            onClick={() => setViewSlot("B")}
            aria-pressed={viewSlot === "B"}
            className={`px-3 py-1 text-xs font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              viewSlot === "B"
                ? "bg-[#E6D35C] text-[#090B0E] font-bold"
                : "text-white/65 hover:text-white"
            }`}
          >
            Quick Breakdown
          </button>
        </div>
      </div>

      {viewSlot === "A" ? (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          {/* Donut Chart: Blueprint Artifact Composition */}
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="w-44 h-44 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={compositionData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={72}
                    paddingAngle={2}
                    stroke="#0A0D12"
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {compositionData.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={SLICE_COLORS[idx % SLICE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#101217",
                      border: "1px solid rgba(0, 216, 240, 0.35)",
                      fontSize: "12px",
                      color: "#FFFFFF",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2 w-full">
              <div className="text-xs font-mono text-white/55">
                Blueprint Balance ·{" "}
                <span className="text-white tabular-nums font-bold">
                  {totalArtifacts} items
                </span>
              </div>
              <ul className="space-y-1.5 text-xs">
                {compositionData.map((item, idx) => (
                  <li
                    key={item.name}
                    className="flex items-center justify-between gap-3 text-white/80"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0"
                        style={{
                          backgroundColor:
                            SLICE_COLORS[idx % SLICE_COLORS.length],
                        }}
                      />
                      <span>{item.name}</span>
                    </span>
                    <span className="font-mono tabular-nums text-white font-semibold">
                      {item.value}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 5-Axis Readiness Stability Shape */}
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="72%">
                <PolarGrid stroke="rgba(255,255,255,0.12)" />
                <PolarAngleAxis
                  dataKey="axis"
                  tick={{ fill: "#CBD5E1", fontSize: 11 }}
                />
                <PolarRadiusAxis
                  angle={90}
                  domain={[0, 100]}
                  tick={false}
                  axisLine={false}
                />
                <Radar
                  name="Coverage"
                  dataKey="value"
                  stroke="#00D8F0"
                  strokeWidth={2}
                  fill="#00D8F0"
                  fillOpacity={0.22}
                  isAnimationActive={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#101217",
                    border: "1px solid rgba(0, 216, 240, 0.35)",
                    fontSize: "12px",
                    color: "#FFFFFF",
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-4">
          {[
            { label: "Features", value: featureCount, color: "#00D8F0" },
            { label: "Contracts", value: contractCount, color: "#34C759" },
            { label: "TDD Gates", value: tddCount, color: "#E6D35C" },
            { label: "Guardrails", value: ruleCount, color: "#E03CC0" },
            { label: "Data Entities", value: entityCount, color: "#9366FF" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-3.5 bg-[#0D1017] border border-white/10"
            >
              <div className="text-xs text-white/60">{stat.label}</div>
              <div
                className="mt-1 font-display text-2xl font-extrabold tabular-nums"
                style={{ color: stat.color }}
              >
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
