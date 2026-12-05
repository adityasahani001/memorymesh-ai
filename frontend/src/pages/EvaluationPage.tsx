import React, { useEffect, useState } from "react";
import { CheckCircle2, Play, XCircle } from "lucide-react";
import { api } from "../api/client";
import type { EvaluationReport } from "../api/types";
import { InteractiveCard } from "../components/InteractiveCard";
import { MagneticButton } from "../components/MagneticButton";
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
          <h1 className="text-2xl font-bold text-[var(--mm-text)]">Evaluation &amp; Basic RAG Baseline</h1>
          <p className="text-sm text-[var(--mm-text-muted)]">
            Live synthetic evaluation across all 12 lifecycle scenarios and comparative Basic RAG benchmark.
          </p>
        </div>
        <MagneticButton onClick={runSuite} disabled={running} className="px-4 py-2 text-xs">
          <Play className="h-3.5 w-3.5" />
          <span>{running ? "Running Benchmark..." : "Re-run Evaluation Suite"}</span>
        </MagneticButton>
      </div>

      {report && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <InteractiveCard className="p-4">
              <div className="text-xs font-medium text-[var(--mm-text-muted)]">Scenarios Passed</div>
              <div className="mt-1 text-2xl font-extrabold text-emerald-400">
                {report.passed_scenarios} / {report.total_scenarios}
              </div>
            </InteractiveCard>
            <InteractiveCard className="p-4">
              <div className="text-xs font-medium text-[var(--mm-text-muted)]">Lifecycle Decision Accuracy</div>
              <div className="mt-1 text-2xl font-extrabold text-[var(--mm-cyan)]">
                {(report.lifecycle_decision_accuracy * 100).toFixed(1)}%
              </div>
            </InteractiveCard>
            <InteractiveCard className="p-4">
              <div className="text-xs font-medium text-[var(--mm-text-muted)]">Temporal &amp; Context Accuracy</div>
              <div className="mt-1 text-2xl font-extrabold text-[var(--mm-violet)]">
                {(((report.temporal_retrieval_accuracy + report.context_separation_accuracy) / 2) * 100).toFixed(1)}%
              </div>
            </InteractiveCard>
            <InteractiveCard className="p-4">
              <div className="text-xs font-medium text-[var(--mm-text-muted)]">Cross-User Isolation</div>
              <div className="mt-1 text-2xl font-extrabold text-[var(--mm-text)]">
                {report.cross_user_isolation_passed ? "VERIFIED" : "FAILED"}
              </div>
            </InteractiveCard>
          </div>

          <InteractiveCard className="p-5">
            <h2 className="mb-3 text-sm font-bold text-[var(--mm-text)]">
              Measured Comparison: Basic RAG Baseline vs. MemoryMesh (Synthetic Benchmark)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--mm-border)] text-[var(--mm-text-muted)]">
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold">Capability Metric</th>
                    <th className="py-2.5 pr-4 font-semibold">Basic RAG</th>
                    <th className="py-2.5 pr-4 font-semibold">MemoryMesh</th>
                    <th className="py-2.5 font-semibold">Observed Behavior</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--mm-border)]">
                  {report.rag_comparison.map((row) => (
                    <tr key={row.metric}>
                      <td className="py-3 pr-4 font-semibold text-[var(--mm-text)]">{row.metric}</td>
                      <td className="py-3 pr-4 font-mono font-semibold text-rose-400">
                        {(row.basic_rag * 100).toFixed(1)}%
                      </td>
                      <td className="py-3 pr-4 font-mono font-semibold text-emerald-400">
                        {(row.memorymesh * 100).toFixed(1)}%
                      </td>
                      <td className="py-3 text-[var(--mm-text-secondary)]">{row.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </InteractiveCard>

          <InteractiveCard className="p-5">
            <h2 className="mb-3 text-sm font-bold text-[var(--mm-text)]">
              12-Scenario Synthetic Suite Breakdown
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--mm-border)] text-[var(--mm-text-muted)]">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">ID</th>
                    <th className="py-2 pr-3 font-semibold">Scenario</th>
                    <th className="py-2 pr-3 font-semibold">Expected</th>
                    <th className="py-2 pr-3 font-semibold">Actual</th>
                    <th className="py-2 pr-3 font-semibold">Latency</th>
                    <th className="py-2 font-semibold">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--mm-border)]">
                  {report.scenario_results.map((s) => (
                    <tr key={s.scenario_id}>
                      <td className="py-2.5 pr-3 font-mono text-[var(--mm-text-muted)]">{s.scenario_id}</td>
                      <td className="py-2.5 pr-3 text-[var(--mm-text)]">{s.description}</td>
                      <td className="py-2.5 pr-3"><StatusBadge value={s.expected_decision} /></td>
                      <td className="py-2.5 pr-3"><StatusBadge value={s.actual_decision} /></td>
                      <td className="py-2.5 pr-3 font-mono text-[var(--mm-text-muted)]">{s.latency_ms} ms</td>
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
          </InteractiveCard>
        </>
      )}
    </div>
  );
};

export default EvaluationPage;
