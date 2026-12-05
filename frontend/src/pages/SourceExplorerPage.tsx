import React, { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { api } from "../api/client";
import type { SourceItem } from "../api/types";
import { InteractiveCard } from "../components/InteractiveCard";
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
        <h1 className="text-2xl font-bold text-[var(--mm-text)]">Source &amp; Provenance Explorer</h1>
        <p className="text-sm text-[var(--mm-text-muted)]">
          Inspect raw messages, documents, voice transcripts, reliability weights, and extracted memories.
        </p>
      </div>

      {loading ? (
        <div className="text-sm text-[var(--mm-text-muted)]">Loading sources...</div>
      ) : sources.length === 0 ? (
        <InteractiveCard className="p-8 text-center text-sm text-[var(--mm-text-muted)]">
          No sources ingested yet.
        </InteractiveCard>
      ) : (
        <div className="space-y-4">
          {sources.map((s) => (
            <InteractiveCard key={s.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[var(--mm-cyan-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--mm-cyan)]">
                    {s.source_type}
                  </span>
                  <span className="text-xs text-[var(--mm-text-muted)]">
                    Reliability: <strong className="text-[var(--mm-text)]">{s.reliability_score.toFixed(2)}</strong>
                  </span>
                  <span className="text-xs text-[var(--mm-text-muted)]">
                    Language: <strong className="text-[var(--mm-text)]">{s.original_language}</strong>
                  </span>
                  <StatusBadge value={s.processing_status} />
                </div>
                <div className="flex items-center gap-3">
                  {s.processing_status === "failed" && (
                    <button
                      type="button"
                      onClick={() => handleRetry(s.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-400 hover:bg-amber-500/25"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Retry Extraction</span>
                    </button>
                  )}
                  <span className="font-mono text-xs text-[var(--mm-text-muted)]">
                    {new Date(s.created_at).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="whitespace-pre-wrap rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] p-3 text-xs text-[var(--mm-text-secondary)]">
                {s.original_content}
              </div>

              {s.linked_memories.length > 0 && (
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="font-medium text-[var(--mm-text-muted)]">Linked memories:</span>
                  {s.linked_memories.map((m) => (
                    <span
                      key={m.memory_id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-2 py-0.5 text-[var(--mm-text)]"
                    >
                      <StatusBadge value={m.status} />
                      <span>
                        {m.entity_name}.{m.attribute} = {m.value}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </InteractiveCard>
          ))}
        </div>
      )}
    </div>
  );
};
