import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowUpRight, GitBranch, Plus, Search, Trash2 } from "lucide-react";
import { api } from "../api/client";
import type { MemoryItem } from "../api/types";
import { InteractiveCard } from "../components/InteractiveCard";
import { MagneticButton } from "../components/MagneticButton";
import { StatusBadge } from "../components/StatusBadge";

export const MemoryExplorerPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get("status") || "all");
  const [scopeFilter, setScopeFilter] = useState(() => searchParams.get("scope") || "all");
  const [selected, setSelected] = useState<MemoryItem | null>(null);
  const [manualText, setManualText] = useState("");
  const [ingesting, setIngesting] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== "all") params.status = statusFilter;
      if (scopeFilter !== "all") params.scope = scopeFilter;
      const rows = await api.listMemories(params);
      setMemories(rows);
      if (selected) {
        const refreshed = rows.find((r) => r.id === selected.id) || null;
        setSelected(refreshed);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter, scopeFilter]);

  const relatedMemories = useMemo(() => {
    if (!selected) return [];
    return memories.filter(
      (m) =>
        m.id !== selected.id &&
        (m.entity_name.toLowerCase() === selected.entity_name.toLowerCase() ||
          m.id === selected.superseded_by ||
          m.superseded_by === selected.id)
    );
  }, [selected, memories]);

  const handleManualIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualText.trim() || ingesting) return;
    setIngesting(true);
    try {
      await api.ingestMemory({ content: manualText.trim(), source_type: "manual" });
      setManualText("");
      await load();
    } finally {
      setIngesting(false);
    }
  };

  const handleDelete = async (id: string) => {
    await api.deleteMemory(id);
    if (selected?.id === id) setSelected(null);
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--mm-text)]">Memory Explorer</h1>
        <p className="text-sm text-[var(--mm-text-muted)]">
          Inspect structured facts, temporal validity windows, confidence levels, related memories, and source provenance.
        </p>
      </div>

      <InteractiveCard className="p-4">
        <form onSubmit={handleManualIngest} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="Ingest one or more structured facts (e.g. 'Server A uses Python 3.12 in production.')"
            className="min-w-[240px] flex-1 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-3.5 py-2 text-sm text-[var(--mm-text)] focus:border-[var(--mm-cyan)] focus:outline-none"
          />
          <MagneticButton type="submit" disabled={ingesting || !manualText.trim()} className="px-4 py-2 text-xs">
            <Plus className="h-4 w-4" />
            <span>{ingesting ? "Ingesting..." : "Ingest Fact"}</span>
          </MagneticButton>
        </form>
      </InteractiveCard>

      {/* Filters & Category Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: "All Scopes" },
            { id: "entity", label: "Entity" },
            { id: "user", label: "User" },
            { id: "conversation", label: "Conversation" },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setScopeFilter(cat.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                scopeFilter === cat.id
                  ? "border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] text-[var(--mm-cyan)]"
                  : "border-[var(--mm-border)] bg-[var(--mm-surface)] text-[var(--mm-text-muted)] hover:text-[var(--mm-text)]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px]">
            <Search className="absolute left-3.5 top-2.5 h-3.5 w-3.5 text-[var(--mm-text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && load()}
              placeholder="Search entity, attribute, value..."
              className="w-full rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] py-2 pl-9 pr-3 text-xs text-[var(--mm-text)] focus:border-[var(--mm-cyan)] focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3 py-2 text-xs text-[var(--mm-text-secondary)]"
          >
            <option value="all">All Statuses</option>
            <option value="current">Current</option>
            <option value="historical">Historical</option>
            <option value="disputed">Disputed</option>
            <option value="archived">Archived</option>
          </select>
          <button
            type="button"
            onClick={load}
            className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)]"
          >
            Search
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <InteractiveCard interactive={false} className="overflow-x-auto lg:col-span-2">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--mm-border)] bg-[var(--mm-surface-muted)] text-[var(--mm-text-muted)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Entity</th>
                <th className="px-4 py-3 font-semibold">Fact</th>
                <th className="px-4 py-3 font-semibold">Context</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Confidence</th>
                <th className="px-4 py-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--mm-border)]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--mm-text-muted)]">
                    Loading memories...
                  </td>
                </tr>
              ) : memories.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--mm-text-muted)]">
                    No memories match the current filter.
                  </td>
                </tr>
              ) : (
                memories.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => setSelected(m)}
                    className={`cursor-pointer transition hover:bg-[var(--mm-surface-elevated)] ${
                      selected?.id === m.id ? "bg-[var(--mm-cyan-soft)]" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-semibold text-[var(--mm-text)]">{m.entity_name}</td>
                    <td className="px-4 py-3">
                      <span className="text-[var(--mm-text-muted)]">{m.attribute}:</span>{" "}
                      <span className="font-semibold text-[var(--mm-cyan)]">{m.value}</span>
                    </td>
                    <td className="px-4 py-3 text-[var(--mm-text-secondary)]">
                      {Object.keys(m.context || {}).length
                        ? Object.entries(m.context).map(([k, v]) => `${k}=${v}`).join(", ")
                        : "global"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={m.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-12 overflow-hidden rounded-full bg-[var(--mm-surface-muted)]">
                          <div
                            className="h-full bg-[var(--mm-cyan)]"
                            style={{ width: `${Math.round(m.confidence * 100)}%` }}
                          />
                        </div>
                        <span className="font-mono text-[11px] text-[var(--mm-text-secondary)]">
                          {m.confidence.toFixed(2)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={(ev) => { ev.stopPropagation(); handleDelete(m.id); }}
                        aria-label={`Delete ${m.entity_name} ${m.attribute}`}
                        className="text-[var(--mm-text-muted)] hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </InteractiveCard>

        <InteractiveCard className="p-5 space-y-4">
          <h2 className="text-sm font-bold text-[var(--mm-text)]">Memory &amp; Provenance Panel</h2>
          {selected ? (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--mm-text)]">{selected.entity_name}</span>
                  <StatusBadge value={selected.status} />
                </div>
                <div className="text-sm font-semibold text-[var(--mm-cyan)]">
                  {selected.attribute} = {selected.value}
                </div>
                <div className="text-[11px] text-[var(--mm-text-muted)]">
                  Valid:{" "}
                  {selected.valid_from ? new Date(selected.valid_from).toLocaleDateString() : "open"}{" "}
                  &rarr;{" "}
                  {selected.valid_to ? new Date(selected.valid_to).toLocaleDateString() : "present"}
                </div>
                <div className="text-[11px] text-[var(--mm-text-muted)]">
                  Scope: {selected.scope} &bull; Language: {selected.language}
                </div>
              </div>

              {relatedMemories.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-[var(--mm-text)]">
                    <GitBranch className="h-3.5 w-3.5 text-[var(--mm-violet)]" />
                    <span>Related &amp; Versioned Memories ({relatedMemories.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {relatedMemories.map((rm) => (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() => setSelected(rm)}
                        className="flex w-full items-center justify-between rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-3 py-2 text-left hover:border-[var(--mm-border-strong)]"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="truncate font-semibold text-[var(--mm-text)]">
                            {rm.attribute}: {rm.value}
                          </div>
                          <div className="text-[10px] text-[var(--mm-text-muted)]">
                            {rm.status} &bull; {JSON.stringify(rm.context)}
                          </div>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--mm-cyan)]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="border-t border-[var(--mm-border)] pt-3">
                <div className="mb-2 font-bold text-[var(--mm-text)]">
                  Supporting Sources ({selected.sources.length})
                </div>
                <div className="space-y-2">
                  {selected.sources.map((s) => (
                    <div
                      key={s.source_id}
                      className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--mm-cyan)]">{s.source_type}</span>
                        <span className="font-mono text-[11px] text-[var(--mm-text-muted)]">
                          rel: {s.reliability_score.toFixed(2)}
                        </span>
                      </div>
                      <p className="mt-1 text-[var(--mm-text-secondary)]">&ldquo;{s.supporting_text}&rdquo;</p>
                      <div className="mt-1 text-[10px] text-[var(--mm-text-muted)]">
                        {s.evidence_type} &bull; {s.extraction_method}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--mm-text-muted)]">
              Select a memory row to inspect provenance, temporal validity, and related version chains.
            </p>
          )}
        </InteractiveCard>
      </div>
    </div>
  );
};
