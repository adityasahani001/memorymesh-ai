import React, { useEffect, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { api } from "../api/client";
import type { MemoryItem } from "../api/types";
import { StatusBadge } from "../components/StatusBadge";

export const MemoryExplorerPage: React.FC = () => {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [scopeFilter, setScopeFilter] = useState("all");
  const [selected, setSelected] = useState<MemoryItem | null>(null);
  const [manualText, setManualText] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== "all") params.status = statusFilter;
      if (scopeFilter !== "all") params.scope = scopeFilter;
      setMemories(await api.listMemories(params));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter, scopeFilter]);

  const handleManualIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualText.trim()) return;
    await api.ingestMemory({ content: manualText.trim(), source_type: "manual" });
    setManualText("");
    await load();
  };

  const handleDelete = async (id: string) => {
    await api.deleteMemory(id);
    if (selected?.id === id) setSelected(null);
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Memory Explorer</h1>
          <p className="text-sm text-slate-400">
            Inspect structured facts, contexts, confidence scores, validity intervals, and provenance.
          </p>
        </div>
      </div>

      <form onSubmit={handleManualIngest} className="flex flex-wrap gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <input
          type="text"
          value={manualText}
          onChange={(e) => setManualText(e.target.value)}
          placeholder="Ingest a structured fact directly (e.g. 'Server A uses Python 3.12 in production.')"
          className="flex-1 min-w-[240px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
        />
        <button
          type="submit"
          className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
        >
          <Plus className="h-4 w-4" />
          <span>Ingest Fact</span>
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Search entity, attribute, or value..."
            className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-sm text-white focus:border-sky-500 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200"
        >
          <option value="all">All Statuses</option>
          <option value="current">Current</option>
          <option value="historical">Historical</option>
          <option value="disputed">Disputed</option>
          <option value="archived">Archived</option>
        </select>
        <select
          value={scopeFilter}
          onChange={(e) => setScopeFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200"
        >
          <option value="all">All Scopes</option>
          <option value="entity">Entity</option>
          <option value="user">User</option>
          <option value="conversation">Conversation</option>
        </select>
        <button
          onClick={load}
          className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          Search
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/70">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-slate-400">
              <tr>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Attribute &rarr; Value</th>
                <th className="px-4 py-3">Context</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Conf.</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    Loading memories...
                  </td>
                </tr>
              ) : memories.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    No memories match the current filter.
                  </td>
                </tr>
              ) : (
                memories.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => setSelected(m)}
                    className={`cursor-pointer transition hover:bg-slate-800/40 ${
                      selected?.id === m.id ? "bg-sky-500/10" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-medium text-white">{m.entity_name}</td>
                    <td className="px-4 py-3">
                      <span className="text-slate-400">{m.attribute}:</span>{" "}
                      <span className="font-semibold text-sky-300">{m.value}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {Object.keys(m.context || {}).length
                        ? Object.entries(m.context).map(([k, v]) => `${k}=${v}`).join(", ")
                        : "global"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={m.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-300">{m.confidence.toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={(ev) => { ev.stopPropagation(); handleDelete(m.id); }}
                        className="text-slate-400 hover:text-rose-400"
                        title="Delete memory"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="mb-3 text-sm font-semibold text-white">Memory & Provenance Inspector</h2>
          {selected ? (
            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-400">ID:</span>{" "}
                <span className="font-mono text-slate-300">{selected.id}</span>
              </div>
              <div>
                <span className="text-slate-400">Fact:</span>{" "}
                <span className="font-semibold text-white">
                  {selected.entity_name}.{selected.attribute} = {selected.value}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Validity:</span>{" "}
                <span className="text-slate-300">
                  {selected.valid_from ? new Date(selected.valid_from).toLocaleDateString() : "unspecified"} &rarr;{" "}
                  {selected.valid_to ? new Date(selected.valid_to).toLocaleDateString() : "present"}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Language / Scope:</span>{" "}
                <span className="text-slate-300">{selected.language} / {selected.scope}</span>
              </div>
              {selected.superseded_by && (
                <div>
                  <span className="text-slate-400">Superseded By:</span>{" "}
                  <span className="font-mono text-indigo-300">{selected.superseded_by}</span>
                </div>
              )}
              <div className="border-t border-slate-800 pt-3">
                <div className="mb-2 font-semibold text-slate-200">
                  Supporting Sources ({selected.sources.length})
                </div>
                <div className="space-y-2">
                  {selected.sources.map((s) => (
                    <div key={s.source_id} className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-sky-300">{s.source_type}</span>
                        <span className="text-slate-400">rel: {s.reliability_score.toFixed(2)}</span>
                      </div>
                      <p className="mt-1 text-slate-300">&ldquo;{s.supporting_text}&rdquo;</p>
                      <div className="mt-1 text-[10px] text-slate-500">
                        {s.evidence_type} &bull; {s.extraction_method}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Select a memory row to inspect provenance and temporal validity.</p>
          )}
        </div>
      </div>
    </div>
  );
};
