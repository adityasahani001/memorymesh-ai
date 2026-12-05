import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Clock, Database, Layers, MessageSquare, Play, Sparkles } from "lucide-react";
import { api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";

interface DashboardStats {
  total_memories: number;
  current_memories: number;
  historical_memories: number;
  unresolved_conflicts: number;
  total_sources: number;
  embedding_backend: string;
  groq_configured?: boolean;
  active_llm_provider?: string;
  recent_activity: Array<{
    id: string;
    memory_id: string;
    entity_name: string;
    attribute: string;
    value: string;
    event_type: string;
    reason: string;
    created_at: string;
  }>;
  recent_conversations: Array<{
    id: string;
    title: string;
    updated_at: string;
  }>;
}

export const DashboardPage: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [obs, setObs] = useState<Record<string, unknown> | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [s, o] = await Promise.all([api.dashboardStats(), api.observability()]);
      setStats(s as unknown as DashboardStats);
      setObs(o);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSeedDemo = async () => {
    setSeeding(true);
    setSeedNotice("");
    try {
      const res = await api.seedSyntheticDemo();
      setSeedNotice(
        `${res.label}: executed ${res.steps_executed} ingestion steps through the live conflict engine.`
      );
      await load();
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return <div className="text-sm text-slate-400">Loading MemoryMesh dashboard...</div>;
  }

  const cards = [
    { label: "Total Memories", value: stats?.total_memories ?? 0, icon: Database, color: "text-sky-400" },
    { label: "Current Memories", value: stats?.current_memories ?? 0, icon: Layers, color: "text-emerald-400" },
    { label: "Historical Preserved", value: stats?.historical_memories ?? 0, icon: Clock, color: "text-indigo-400" },
    { label: "Unresolved Conflicts", value: stats?.unresolved_conflicts ?? 0, icon: AlertTriangle, color: "text-amber-400" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Memory Intelligence Overview</h1>
          <p className="text-sm text-slate-400">
            Ingest &rarr; Extract &rarr; Match &rarr; Detect Conflicts &rarr; Resolve &rarr; Explain
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleSeedDemo}
            disabled={seeding}
            className="flex items-center gap-2 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3.5 py-2 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/25 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{seeding ? "Running Demo Pipeline..." : "Run Synthetic Server Demo"}</span>
          </button>
          <Link
            to="/chat"
            className="flex items-center gap-2 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Open Assistant</span>
          </Link>
        </div>
      </div>

      {seedNotice && (
        <div className="rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-3 text-xs text-indigo-200">
          {seedNotice}
        </div>
      )}

      {(stats?.total_memories ?? 0) === 0 && (
        <div className="rounded-xl border border-sky-500/30 bg-gradient-to-r from-sky-950/60 to-indigo-950/50 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-sm font-semibold text-white">
              Welcome to MemoryMesh! Start with the Interactive Walkthrough
            </div>
            <p className="text-xs text-slate-300">
              Your memory space is isolated and empty. Open the <strong>Guide &amp; Query Lab</strong> to see what each tab does, try sample facts &amp; Hinglish queries, or click <strong>Run Synthetic Server Demo</strong> above to populate a full conflict-aware scenario.
            </p>
          </div>
          <Link
            to="/guide"
            className="rounded-lg border border-sky-400/50 bg-sky-500/20 px-4 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/30"
          >
            Open Guide &amp; Query Lab &rarr;
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</span>
              <Icon className={`h-4 w-4 ${color}`} />
            </div>
            <div className="mt-2 text-3xl font-bold text-white">{value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent Memory Lifecycle Activity</h2>
            <Link to="/timeline" className="text-xs text-sky-400 hover:underline">
              View full timeline
            </Link>
          </div>
          {stats?.recent_activity.length ? (
            <div className="space-y-3">
              {stats.recent_activity.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 p-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge value={ev.event_type} />
                      <span className="text-sm font-medium text-white">
                        {ev.entity_name}.{ev.attribute} = {ev.value}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{ev.reason}</p>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {new Date(ev.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              No memory events yet. Start a conversation or run the synthetic demo scenario to observe conflict-aware lifecycle transitions.
            </p>
          )}
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Recent Conversations</h2>
              <Link to="/chat" className="text-xs text-sky-400 hover:underline">
                All rooms
              </Link>
            </div>
            {stats?.recent_conversations.length ? (
              <div className="space-y-2">
                {stats.recent_conversations.map((c) => (
                  <Link
                    key={c.id}
                    to="/chat"
                    className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs hover:border-sky-500/40"
                  >
                    <span className="flex items-center gap-2 truncate text-slate-200">
                      <MessageSquare className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                      <span className="truncate">{c.title}</span>
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">No conversations created yet.</p>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">Engine Telemetry</h2>
            <div className="space-y-2 text-xs text-slate-300">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">LLM Engine</span>
                <span className="font-mono text-emerald-300 text-right">{stats?.active_llm_provider || "fallback"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Embedder</span>
                <span className="font-mono text-sky-300">{stats?.embedding_backend}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Sources</span>
                <span>{stats?.total_sources ?? 0}</span>
              </div>
              {Object.entries((obs?.avg_latency_ms as Record<string, number>) || {}).map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <span className="text-slate-400">Avg {k}</span>
                  <span className="font-mono">{v} ms</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
