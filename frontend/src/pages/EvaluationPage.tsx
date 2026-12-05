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
          <h1 className="text-2xl font-bold text-white">Evaluation &amp; Basic RAG Baseline</h1>
          <p className="text-sm text-slate-400">
            Live synthetic evaluation across all 12 lifecycle scenarios and comparative Basic RAG benchmark.
          </p>
        </div>
        <button
          onClick={runSuite}
          disabled={running}
          className="flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          <span>{running ? "Running Benchmark..." : "Re-run Evaluation Suite"}</span>
        </button>
      </div>

      {report && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="text-xs text-slate-400">Scenarios Passed</div>
              <div className="mt-1 text-2xl font-bold text-emerald-400">
                {report.passed_scenarios} / {report.total_scenarios}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="text-xs text-slate-400">Lifecycle Decision Accuracy</div>
              <div className="mt-1 text-2xl font-bold text-sky-400">
                {(report.lifecycle_decision_accuracy * 100).toFixed(1)}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="text-xs text-slate-400">Temporal &amp; Context Accuracy</div>
              <div className="mt-1 text-2xl font-bold text-indigo-400">
                {(((report.temporal_retrieval_accuracy + report.context_separation_accuracy) / 2) * 100).toFixed(1)}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="text-xs text-slate-400">Cross-User Isolation</div>
              <div className="mt-1 text-2xl font-bold text-white">
                {report.cross_user_isolation_passed ? "VERIFIED" : "FAILED"}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">
              Measured Comparison: Basic RAG Baseline vs. MemoryMesh (Synthetic Benchmark)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-4">Capability Metric</th>
                    <th className="py-2.5 pr-4">Basic RAG</th>
                    <th className="py-2.5 pr-4">MemoryMesh</th>
                    <th className="py-2.5">Observed Behavior</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {report.rag_comparison.map((row) => (
                    <tr key={row.metric}>
                      <td className="py-3 pr-4 font-medium text-white">{row.metric}</td>
                      <td className="py-3 pr-4 font-mono text-rose-300">{(row.basic_rag * 100).toFixed(1)}%</td>
                      <td className="py-3 pr-4 font-mono text-emerald-300">{(row.memorymesh * 100).toFixed(1)}%</td>
                      <td className="py-3 text-slate-400">{row.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">12-Scenario Synthetic Suite Breakdown</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Scenario</th>
                    <th className="py-2 pr-3">Expected</th>
                    <th className="py-2 pr-3">Actual</th>
                    <th className="py-2 pr-3">Latency</th>
                    <th className="py-2">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {report.scenario_results.map((s) => (
                    <tr key={s.scenario_id}>
                      <td className="py-2.5 pr-3 font-mono text-slate-400">{s.scenario_id}</td>
                      <td className="py-2.5 pr-3 text-slate-200">{s.description}</td>
                      <td className="py-2.5 pr-3"><StatusBadge value={s.expected_decision} /></td>
                      <td className="py-2.5 pr-3"><StatusBadge value={s.actual_decision} /></td>
                      <td className="py-2.5 pr-3 font-mono text-slate-400">{s.latency_ms} ms</td>
                      <td className="py-2.5">
                        {s.passed ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <XCircle className="h-4 w-4 text-rose-400" />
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
