import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, GitMerge, ShieldAlert, XCircle } from "lucide-react";
import { api } from "../api/client";
import type { ConflictItem } from "../api/types";
import { InteractiveCard } from "../components/InteractiveCard";
import { StatusBadge } from "../components/StatusBadge";

function severityForConflict(c: ConflictItem): { label: string; cls: string } {
  if (c.status === "resolved" || c.status === "dismissed") {
    return { label: "LOW / CLOSED", cls: "bg-[#398064]/10 text-[#398064] border-[#398064]/30" };
  }
  if (c.conflict_type === "source_disagreement" || c.conflict_type === "direct_contradiction") {
    return { label: "HIGH SEVERITY", cls: "bg-[#C05B5B]/10 text-[#C05B5B] border-[#C05B5B]/30" };
  }
  return { label: "MEDIUM SEVERITY", cls: "bg-[#B98235]/10 text-[#B98235] border-[#B98235]/30" };
}

export const ConflictCenterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [conflicts, setConflicts] = useState<ConflictItem[]>([]);
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get("status") || "all");
  const [reasonInput, setReasonInput] = useState<Record<string, string>>({});
  const [resolvingId, setResolvingId] = useState<string | null>(null);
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
    setResolvingId(id);
    try {
      const reason = reasonInput[id]?.trim() || `Resolved via Conflict Center (${action})`;
      await api.resolveConflict(id, { action, reason });
      await load();
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--mm-text)]">Conflict Center</h1>
          <p className="text-sm text-[var(--mm-text-muted)]">
            Compare contradictory claims, inspect source reliability, and resolve conflicts without discarding history.
          </p>
        </div>

        <select
          aria-label="Filter conflicts by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3 py-2 text-xs font-medium text-[var(--mm-text-secondary)]"
        >
          <option value="all">All Conflicts</option>
          <option value="unresolved">Unresolved</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
        </select>
      </div>

      {loading ? (
        <div className="text-sm text-[var(--mm-text-muted)]">Loading conflicts...</div>
      ) : conflicts.length === 0 ? (
        <InteractiveCard className="p-8 text-center text-sm text-[var(--mm-text-muted)]">
          No conflicts found for the selected filter.
        </InteractiveCard>
      ) : (
        <div className="space-y-4">
          {conflicts.map((c) => {
            const existing = c.memories.find((m) => m.role === "existing")?.memory;
            const incoming = c.memories.find((m) => m.role === "incoming")?.memory;
            const sev = severityForConflict(c);
            return (
              <InteractiveCard key={c.id} className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-amber-400" />
                    <span className="text-sm font-bold text-[var(--mm-text)]">{c.conflict_type}</span>
                    <StatusBadge value={c.status} />
                    <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${sev.cls}`}>
                      {sev.label}
                    </span>
                    <span className="text-xs text-[var(--mm-text-muted)]">
                      Suggested: <strong className="text-[var(--mm-cyan)]">{c.suggested_decision}</strong> (conf{" "}
                      {c.confidence.toFixed(2)})
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--mm-text-muted)]">
                    {new Date(c.created_at).toLocaleString()}
                  </span>
                </div>

                <div
                  style={{
                    borderColor: "color-mix(in srgb, var(--mm-amber) 35%, transparent)",
                    backgroundColor: "color-mix(in srgb, var(--mm-amber) 9%, transparent)",
                    color: "var(--mm-text)",
                  }}
                  className="rounded-lg border p-3 text-xs"
                >
                  <strong style={{ color: "var(--mm-amber)" }} className="mr-1.5">
                    Why detected:
                  </strong>
                  {c.reason}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {[
                    { title: "Existing Established Memory", mem: existing },
                    { title: "Incoming Conflicting Claim", mem: incoming },
                  ].map(({ title, mem }) => (
                    <div
                      key={title}
                      className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] p-4 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[var(--mm-text)]">{title}</span>
                        {mem && <StatusBadge value={mem.status} />}
                      </div>
                      {mem ? (
                        <>
                          <div className="text-sm font-bold text-[var(--mm-cyan)]">
                            {mem.entity_name}.{mem.attribute} = {mem.value}
                          </div>
                          <div className="text-[var(--mm-text-muted)]">
                            Context: {JSON.stringify(mem.context)} &bull; Confidence: {mem.confidence.toFixed(2)}
                          </div>
                          {mem.sources.map((s) => (
                            <div
                              key={s.source_id}
                              className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] p-2.5 text-[11px] text-[var(--mm-text-secondary)]"
                            >
                              <span className="font-semibold text-[var(--mm-violet)]">{s.source_type}</span> (rel{" "}
                              {s.reliability_score.toFixed(2)}): &ldquo;{s.supporting_text}&rdquo;
                            </div>
                          ))}
                        </>
                      ) : (
                        <div className="text-[var(--mm-text-muted)]">Memory record unavailable</div>
                      )}
                    </div>
                  ))}
                </div>

                {c.status === "unresolved" && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--mm-border)] pt-3">
                    <input
                      type="text"
                      value={reasonInput[c.id] || ""}
                      onChange={(e) => setReasonInput({ ...reasonInput, [c.id]: e.target.value })}
                      placeholder="Optional resolution explanation..."
                      className="min-w-[200px] flex-1 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-3 py-1.5 text-xs text-[var(--mm-text)]"
                    />
                    <button
                      type="button"
                      disabled={resolvingId === c.id}
                      onClick={() => handleResolve(c.id, "KEEP_EXISTING")}
                      style={{
                        color: "var(--mm-emerald)",
                        borderColor: "color-mix(in srgb, var(--mm-emerald) 35%, transparent)",
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border bg-[var(--mm-surface)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--mm-surface-muted)] disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Keep Existing</span>
                    </button>
                    <button
                      type="button"
                      disabled={resolvingId === c.id}
                      onClick={() => handleResolve(c.id, "ACCEPT_NEW")}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--mm-cyan)] hover:opacity-90 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Accept New (Preserve Old)</span>
                    </button>
                    <button
                      type="button"
                      disabled={resolvingId === c.id}
                      onClick={() => handleResolve(c.id, "COEXIST")}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)] disabled:opacity-50"
                    >
                      <GitMerge className="h-3.5 w-3.5" />
                      <span>Coexist</span>
                    </button>
                    <button
                      type="button"
                      disabled={resolvingId === c.id}
                      onClick={() => handleResolve(c.id, "DISMISS")}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--mm-text-muted)] hover:text-[var(--mm-text)] disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Dismiss</span>
                    </button>
                  </div>
                )}
              </InteractiveCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
