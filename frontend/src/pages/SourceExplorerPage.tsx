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
        <h1 className="text-2xl font-bold text-white">Source &amp; Provenance Explorer</h1>
        <p className="text-sm text-slate-400">
          Inspect raw messages, documents, voice transcripts, reliability weights, and extracted memories.
        </p>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Loading sources...</div>
      ) : sources.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-8 text-center text-sm text-slate-400">
          No sources ingested yet.
        </div>
      ) : (
        <div className="space-y-4">
          {sources.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-sky-500/15 px-2 py-0.5 text-xs font-semibold text-sky-300">
                    {s.source_type}
                  </span>
                  <span className="text-xs text-slate-400">
                    Reliability: <strong className="text-white">{s.reliability_score.toFixed(2)}</strong>
                  </span>
                  <span className="text-xs text-slate-400">
                    Language: <strong className="text-white">{s.original_language}</strong>
                  </span>
                  <StatusBadge value={s.processing_status} />
                </div>
                <div className="flex items-center gap-3">
                  {s.processing_status === "failed" && (
                    <button
                      onClick={() => handleRetry(s.id)}
                      className="flex items-center gap-1 rounded bg-amber-500/20 px-2.5 py-1 text-xs text-amber-200 hover:bg-amber-500/30"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Retry Extraction</span>
                    </button>
                  )}
                  <span className="text-xs text-slate-500">
                    {new Date(s.created_at).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-200 whitespace-pre-wrap">
                {s.original_content}
              </div>

              {s.linked_memories.length > 0 && (
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="text-slate-400">Linked memories:</span>
                  {s.linked_memories.map((m) => (
                    <span
                      key={m.memory_id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-slate-200"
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
