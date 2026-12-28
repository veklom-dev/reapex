import { useMemo, useState } from "react";
import { ArrowUpRight, Search, Trash2 } from "lucide-react";
import { ARTIFACT_STAGES, STACK_PROFILES } from "../lib/standardsCatalog";
import type { AuditReport, VerdictStatus } from "../types/audit";

interface VerdictLedgerProps {
  audits: AuditReport[];
  loading: boolean;
  onSelectAudit: (report: AuditReport) => void;
  onDeleteAudit: (id: string) => void;
  onStartNewAudit: () => void;
}

type FilterOption = "ALL" | VerdictStatus;

export function VerdictLedger({
  audits,
  loading,
  onSelectAudit,
  onDeleteAudit,
  onStartNewAudit,
}: VerdictLedgerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<FilterOption>("ALL");

  const stats = useMemo(() => {
    const passed = audits.filter((a) => a.verdict === "PASS").length;
    const rejected = audits.filter((a) => a.verdict === "REJECT").length;
    const avgScore =
      audits.length > 0
        ? audits.reduce((sum, a) => sum + a.totalScore, 0) / audits.length
        : 0;
    return { total: audits.length, passed, rejected, avgScore };
  }, [audits]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return audits.filter((item) => {
      if (statusFilter !== "ALL" && item.verdict !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.projectName.toLowerCase().includes(q) ||
        item.sourceApp.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        ARTIFACT_STAGES[item.artifactStage].shortLabel.toLowerCase().includes(q) ||
        STACK_PROFILES[item.targetStack].label.toLowerCase().includes(q)
      );
    });
  }, [audits, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Verdict Ledger
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Persistent audit archive across Apex Blueprint, desktop OTA agents, and IDE submissions.
          </p>
        </div>
      </div>

      {/* Compact Single-Row Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white rounded-xl border border-slate-200 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Audits</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {stats.total}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Passed (90+ Certified)</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {stats.passed}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Rejected / Blocked</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">
            {stats.rejected}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Mean Quality Score</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {stats.avgScore.toFixed(1)}
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter verdicts by status"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
          >
            {(["ALL", "PASS", "REVISE", "REJECT"] as FilterOption[]).map((opt) => (
              <button
                key={opt}
                type="button"
                role="tab"
                aria-selected={statusFilter === opt}
                onClick={() => setStatusFilter(opt)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === opt
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt === "ALL"
                  ? "All Verdicts"
                  : opt === "PASS"
                  ? "Passed"
                  : opt === "REVISE"
                  ? "Revise"
                  : "Rejected"}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search audits by project, ID, stage, or source"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search project, ID, stage..."
              className="w-full pl-9 pr-3 py-1.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>

        {/* Table Content */}
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3].map((row) => (
              <div key={row} className="px-6 py-4 flex items-center justify-between animate-pulse">
                <div className="h-4 w-48 bg-slate-200 rounded" />
                <div className="h-4 w-24 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">
              {audits.length === 0
                ? "No audited blueprints recorded yet"
                : "No audits match your current filter"}
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {audits.length === 0
                ? "Submit a blueprint from the Audit Bench or POST directly to /api/ota/audit from Apex Blueprint."
                : "Try clearing your search query or switching to All Verdicts."}
            </p>
            {audits.length === 0 && (
              <button
                type="button"
                onClick={onStartNewAudit}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Run First Audit
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-5">Blueprint &amp; Stage</th>
                  <th className="py-3 px-4">Stack Profile</th>
                  <th className="py-3 px-4">Zero Tolerance</th>
                  <th className="py-3 px-4 text-right">Score</th>
                  <th className="py-3 px-4">Verdict</th>
                  <th className="py-3 px-4 text-right">Audited</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((audit) => (
                  <tr
                    key={audit.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <button
                        type="button"
                        onClick={() => onSelectAudit(audit)}
                        className="text-left group cursor-pointer"
                      >
                        <p className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                          {audit.projectName}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span className="font-mono">{audit.id}</span> ·{" "}
                          {ARTIFACT_STAGES[audit.artifactStage].shortLabel} · {audit.sourceApp} · v{audit.blueprintVersion}
                        </p>
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {STACK_PROFILES[audit.targetStack].label}
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          audit.zeroTolerancePassed
                            ? "text-emerald-700 font-medium"
                            : "text-red-700 font-medium"
                        }
                      >
                        {audit.zeroTolerancePassed ? "Cleared" : "Blocked"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                      <div>
                        {audit.totalScore.toFixed(1)}
                        <span className="text-slate-400 font-normal">/100</span>
                      </div>
                      {audit.scoreDelta !== undefined && (
                        <div
                          className={`text-[11px] font-semibold ${
                            audit.scoreDelta >= 0 ? "text-emerald-700" : "text-red-700"
                          }`}
                        >
                          {audit.scoreDelta >= 0 ? "+" : ""}
                          {audit.scoreDelta.toFixed(1)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          audit.verdict === "PASS"
                            ? "text-emerald-700"
                            : audit.verdict === "REVISE"
                            ? "text-amber-700"
                            : "text-red-700"
                        }
                      >
                        {audit.verdict}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(audit.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectAudit(audit)}
                          aria-label={`Inspect ${audit.projectName}`}
                          className="p-1.5 text-slate-500 hover:text-blue-600 rounded-md hover:bg-blue-50 transition-colors cursor-pointer"
                        >
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAudit(audit.id)}
                          aria-label={`Delete ${audit.projectName}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
