import React, { useEffect, useState } from "react";
import { CheckCircle2, Play, XCircle } from "lucide-react";
import { api } from "../api/client";
import type { EvaluationReport } from "../api/types";
import { StatusBadge } from "../components/StatusBadge";

export const EvaluationPage: React.FC = () => {
  const [report, setReport] = useState<EvaluationReport | null>(null);
  const [running, setRunning] = useState(false);

  const runSuite = async () => {
    setRunning(true);
    try {
      setReport(await api.runEvaluation());
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    api.latestEvaluation().then(setReport);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Evaluation &amp; Basic RAG Baseline</h1>
          <p className="text-sm text-slate-500">
            Live synthetic evaluation across all 12 lifecycle scenarios and comparative Basic RAG benchmark.
          </p>
        </div>
        <button
          onClick={runSuite}
          disabled={running}
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-500 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          <span>{running ? "Running Benchmark..." : "Re-run Evaluation Suite"}</span>
        </button>
      </div>

      {report && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">Scenarios Passed</div>
              <div className="mt-1 text-2xl font-extrabold text-emerald-600">
                {report.passed_scenarios} / {report.total_scenarios}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">Lifecycle Decision Accuracy</div>
              <div className="mt-1 text-2xl font-extrabold text-sky-600">
                {(report.lifecycle_decision_accuracy * 100).toFixed(1)}%
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">Temporal &amp; Context Accuracy</div>
              <div className="mt-1 text-2xl font-extrabold text-indigo-600">
                {(((report.temporal_retrieval_accuracy + report.context_separation_accuracy) / 2) * 100).toFixed(1)}%
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">Cross-User Isolation</div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900">
                {report.cross_user_isolation_passed ? "VERIFIED" : "FAILED"}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              Measured Comparison: Basic RAG Baseline vs. MemoryMesh (Synthetic Benchmark)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold">Capability Metric</th>
                    <th className="py-2.5 pr-4 font-semibold">Basic RAG</th>
                    <th className="py-2.5 pr-4 font-semibold">MemoryMesh</th>
                    <th className="py-2.5 font-semibold">Observed Behavior</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.rag_comparison.map((row) => (
                    <tr key={row.metric}>
                      <td className="py-3 pr-4 font-semibold text-slate-900">{row.metric}</td>
                      <td className="py-3 pr-4 font-mono font-semibold text-rose-600">
                        {(row.basic_rag * 100).toFixed(1)}%
                      </td>
                      <td className="py-3 pr-4 font-mono font-semibold text-emerald-600">
                        {(row.memorymesh * 100).toFixed(1)}%
                      </td>
                      <td className="py-3 text-slate-600">{row.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-slate-900">12-Scenario Synthetic Suite Breakdown</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">ID</th>
                    <th className="py-2 pr-3 font-semibold">Scenario</th>
                    <th className="py-2 pr-3 font-semibold">Expected</th>
                    <th className="py-2 pr-3 font-semibold">Actual</th>
                    <th className="py-2 pr-3 font-semibold">Latency</th>
                    <th className="py-2 font-semibold">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.scenario_results.map((s) => (
                    <tr key={s.scenario_id}>
                      <td className="py-2.5 pr-3 font-mono text-slate-400">{s.scenario_id}</td>
                      <td className="py-2.5 pr-3 text-slate-800">{s.description}</td>
                      <td className="py-2.5 pr-3"><StatusBadge value={s.expected_decision} /></td>
                      <td className="py-2.5 pr-3"><StatusBadge value={s.actual_decision} /></td>
                      <td className="py-2.5 pr-3 font-mono text-slate-500">{s.latency_ms} ms</td>
                      <td className="py-2.5">
                        {s.passed ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <XCircle className="h-4 w-4 text-rose-600" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
