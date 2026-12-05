import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Database,
  GitFork,
  Layers,
  MessageSquare,
  Play,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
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

const WORKFLOW_STEPS = [
  {
    step: "1",
    title: "Feed Knowledge",
    desc: "Chat, upload PDF/DOCX/TXT docs, or record voice.",
    to: "/chat",
    icon: MessageSquare,
    accent: "bg-sky-50 text-sky-600",
  },
  {
    step: "2",
    title: "Resolve Conflicts",
    desc: "Inspect contradictory or low-reliability claims.",
    to: "/conflicts",
    icon: ShieldAlert,
    accent: "bg-amber-50 text-amber-600",
  },
  {
    step: "3",
    title: "Explore Memory Graph",
    desc: "Trace SUPERSEDES, COEXISTS_WITH & sources.",
    to: "/graph",
    icon: GitFork,
    accent: "bg-indigo-50 text-indigo-600",
  },
  {
    step: "4",
    title: "Query & Verify JSON",
    desc: "Ask in English/Hinglish and inspect evidence.",
    to: "/guide",
    icon: Sparkles,
    accent: "bg-emerald-50 text-emerald-600",
  },
];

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
        `${res.label}: executed ${res.steps_executed} lifecycle steps (CREATE -> UPDATE -> COEXIST -> REVIEW).`
      );
      await load();
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return <div className="text-sm text-slate-500">Loading MemoryMesh workspace...</div>;
  }

  const cards = [
    { label: "Total Memories", value: stats?.total_memories ?? 0, icon: Database, pill: "bg-sky-50 text-sky-600" },
    { label: "Current Active", value: stats?.current_memories ?? 0, icon: Layers, pill: "bg-emerald-50 text-emerald-600" },
    { label: "Historical Preserved", value: stats?.historical_memories ?? 0, icon: Clock, pill: "bg-indigo-50 text-indigo-600" },
    { label: "Unresolved Conflicts", value: stats?.unresolved_conflicts ?? 0, icon: AlertTriangle, pill: "bg-amber-50 text-amber-600" },
  ];

  return (
    <div className="space-y-6">
      {/* SaaS Hero Banner */}
      <div className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-600 via-indigo-600 to-sky-500 p-6 text-white shadow-lg shadow-indigo-500/15">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold">
              <Sparkles className="h-3 w-3" />
              <span>Conflict-Aware Long-Term AI Memory</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              Manage Knowledge Lifecycles, Not Just Chat Chunks
            </h1>
            <p className="text-xs text-indigo-100 leading-relaxed">
              Every message, document, and voice note is extracted into structured facts, checked against existing memories,
              and tracked with temporal validity and full source provenance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleSeedDemo}
              disabled={seeding}
              className="flex items-center gap-2 rounded-xl bg-white/15 backdrop-blur px-4 py-2.5 text-xs font-semibold text-white border border-white/25 transition hover:bg-white/25 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{seeding ? "Running Demo..." : "Run Synthetic Server Demo"}</span>
            </button>
            <Link
              to="/guide"
              className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"
            >
              <span>Open Workflow &amp; Guide</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {seedNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {seedNotice}
        </div>
      )}

      {/* 4-Step Interactive Workflow */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {WORKFLOW_STEPS.map(({ step, title, desc, to, icon: Icon, accent }) => (
          <Link
            key={step}
            to={to}
            className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${accent}`}>
                <Icon className="h-4 w-4" />
              </div>
              <span className="text-xs font-bold text-slate-300 group-hover:text-indigo-500">STEP {step}</span>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
            </div>
            <p className="mt-1 text-xs text-slate-500">{desc}</p>
          </Link>
        ))}
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, pill }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</span>
              <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${pill}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-extrabold text-slate-900">{value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Recent Memory Lifecycle Activity</h2>
            <Link to="/timeline" className="text-xs font-semibold text-indigo-600 hover:underline">
              View full timeline
            </Link>
          </div>
          {stats?.recent_activity.length ? (
            <div className="space-y-3">
              {stats.recent_activity.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3.5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge value={ev.event_type} />
                      <span className="text-sm font-semibold text-slate-900">
                        {ev.entity_name}.{ev.attribute} = {ev.value}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{ev.reason}</p>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {new Date(ev.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
              <p className="text-sm font-medium text-slate-700">No memory events yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Click <strong>Run Synthetic Server Demo</strong> above or open <strong>Workflow &amp; Guide</strong> to test live fact extraction and conflict detection.
              </p>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Recent Conversations</h2>
              <Link to="/chat" className="text-xs font-semibold text-indigo-600 hover:underline">
                Open chat
              </Link>
            </div>
            {stats?.recent_conversations.length ? (
              <div className="space-y-2">
                {stats.recent_conversations.map((c) => (
                  <Link
                    key={c.id}
                    to="/chat"
                    className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50/50"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                    <span className="truncate">{c.title}</span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No conversations created yet.</p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-slate-900">Engine Telemetry</h2>
            <div className="space-y-2.5 text-xs text-slate-600">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">LLM Engine</span>
                <span className="font-mono font-medium text-emerald-700 text-right">
                  {stats?.active_llm_provider || "fallback"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Embedder</span>
                <span className="font-mono font-medium text-indigo-700">{stats?.embedding_backend}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Sources</span>
                <span className="font-semibold text-slate-900">{stats?.total_sources ?? 0}</span>
              </div>
              {Object.entries((obs?.avg_latency_ms as Record<string, number>) || {}).map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <span className="text-slate-500">Avg {k}</span>
                  <span className="font-mono text-slate-800">{v} ms</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
