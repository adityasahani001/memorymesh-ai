import React, { useEffect, useState } from "react";
import { CheckCircle2, GitMerge, ShieldAlert, XCircle } from "lucide-react";
import { api } from "../api/client";
import type { ConflictItem } from "../api/types";
import { StatusBadge } from "../components/StatusBadge";

export const ConflictCenterPage: React.FC = () => {
  const [conflicts, setConflicts] = useState<ConflictItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [reasonInput, setReasonInput] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setConflicts(await api.listConflicts(statusFilter));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const handleResolve = async (id: string, action: string) => {
    const reason = reasonInput[id]?.trim() || `Resolved via Conflict Center (${action})`;
    await api.resolveConflict(id, { action, reason });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Conflict Center</h1>
          <p className="text-sm text-slate-400">
            Inspect contradictory or low-reliability claims side-by-side and resolve them with provenance.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200"
        >
          <option value="all">All Conflicts</option>
          <option value="unresolved">Unresolved</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
        </select>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Loading conflicts...</div>
      ) : conflicts.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-8 text-center text-sm text-slate-400">
          No conflicts found for the selected filter.
        </div>
      ) : (
        <div className="space-y-4">
          {conflicts.map((c) => {
            const existing = c.memories.find((m) => m.role === "existing")?.memory;
            const incoming = c.memories.find((m) => m.role === "incoming")?.memory;
            return (
              <div key={c.id} className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <ShieldAlert className="h-4 w-4 text-amber-400" />
                    <span className="text-sm font-semibold text-white">{c.conflict_type}</span>
                    <StatusBadge value={c.status} />
                    <span className="text-xs text-slate-400">
                      Suggested: <strong className="text-sky-300">{c.suggested_decision}</strong> (conf {c.confidence.toFixed(2)})
                    </span>
                  </div>
                  <span className="text-xs text-slate-500">
                    {new Date(c.created_at).toLocaleString()}
                  </span>
                </div>

                <p className="text-xs text-slate-300 bg-slate-950/60 border border-slate-800 rounded-lg p-3">
                  {c.reason}
                </p>

                <div className="grid gap-4 md:grid-cols-2">
                  {[
                    { title: "Existing Established Memory", mem: existing },
                    { title: "Incoming Conflicting Claim", mem: incoming },
                  ].map(({ title, mem }) => (
                    <div key={title} className="rounded-lg border border-slate-800 bg-slate-950/70 p-4 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-200">{title}</span>
                        {mem && <StatusBadge value={mem.status} />}
                      </div>
                      {mem ? (
                        <>
                          <div className="text-sm font-semibold text-sky-300">
                            {mem.entity_name}.{mem.attribute} = {mem.value}
                          </div>
                          <div className="text-slate-400">
                            Context: {JSON.stringify(mem.context)} &bull; Confidence: {mem.confidence.toFixed(2)}
                          </div>
                          {mem.sources.map((s) => (
                            <div key={s.source_id} className="rounded border border-slate-800 bg-slate-900 p-2 text-[11px] text-slate-300">
                              <span className="text-indigo-300">{s.source_type}</span> (rel {s.reliability_score.toFixed(2)}): &ldquo;{s.supporting_text}&rdquo;
                            </div>
                          ))}
                        </>
                      ) : (
                        <div className="text-slate-500">Memory record unavailable</div>
                      )}
                    </div>
                  ))}
                </div>

                {c.status === "unresolved" && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
                    <input
                      type="text"
                      value={reasonInput[c.id] || ""}
                      onChange={(e) => setReasonInput({ ...reasonInput, [c.id]: e.target.value })}
                      placeholder="Optional resolution explanation..."
                      className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                    />
                    <button
                      onClick={() => handleResolve(c.id, "KEEP_EXISTING")}
                      className="flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Keep Existing</span>
                    </button>
                    <button
                      onClick={() => handleResolve(c.id, "ACCEPT_NEW")}
                      className="flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/25"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Accept New (Supersede)</span>
                    </button>
                    <button
                      onClick={() => handleResolve(c.id, "COEXIST")}
                      className="flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/15 px-3 py-1.5 text-xs font-medium text-teal-200 hover:bg-teal-500/25"
                    >
                      <GitMerge className="h-3.5 w-3.5" />
                      <span>Coexist</span>
                    </button>
                    <button
                      onClick={() => handleResolve(c.id, "DISMISS")}
                      className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Dismiss</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
