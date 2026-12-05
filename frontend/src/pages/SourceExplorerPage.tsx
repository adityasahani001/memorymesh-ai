import React, { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { api } from "../api/client";
import type { SourceItem } from "../api/types";
import { StatusBadge } from "../components/StatusBadge";

export const SourceExplorerPage: React.FC = () => {
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setSources(await api.listSources());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRetry = async (id: string) => {
    await api.retrySource(id);
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Source &amp; Provenance Explorer</h1>
        <p className="text-sm text-slate-500">
          Inspect raw messages, documents, voice transcripts, reliability weights, and extracted memories.
        </p>
      </div>

      {loading ? (
        <div className="text-sm text-slate-500">Loading sources...</div>
      ) : sources.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
          No sources ingested yet.
        </div>
      ) : (
        <div className="space-y-4">
          {sources.map((s) => (
            <div key={s.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {s.source_type}
                  </span>
                  <span className="text-xs text-slate-500">
                    Reliability: <strong className="text-slate-900">{s.reliability_score.toFixed(2)}</strong>
                  </span>
                  <span className="text-xs text-slate-500">
                    Language: <strong className="text-slate-900">{s.original_language}</strong>
                  </span>
                  <StatusBadge value={s.processing_status} />
                </div>
                <div className="flex items-center gap-3">
                  {s.processing_status === "failed" && (
                    <button
                      onClick={() => handleRetry(s.id)}
                      className="flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Retry Extraction</span>
                    </button>
                  )}
                  <span className="text-xs text-slate-400">{new Date(s.created_at).toLocaleString()}</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 whitespace-pre-wrap">
                {s.original_content}
              </div>

              {s.linked_memories.length > 0 && (
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="font-medium text-slate-500">Linked memories:</span>
                  {s.linked_memories.map((m) => (
                    <span
                      key={m.memory_id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700"
                    >
                      <StatusBadge value={m.status} />
                      <span>
                        {m.entity_name}.{m.attribute} = {m.value}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
