import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Clock,
  Database,
  Layers,
  MessageSquare,
  Play,
  Plus,
  Server,
} from "lucide-react";
import { api } from "../api/client";
import { AnimatedNumber } from "../components/AnimatedNumber";
import { InteractiveCard } from "../components/InteractiveCard";
import { MagneticButton } from "../components/MagneticButton";
import { StatusBadge } from "../components/StatusBadge";
import { Tooltip } from "../components/Tooltip";

interface DashboardStats {
  total_memories: number;
  current_memories: number;
  historical_memories: number;
  unresolved_conflicts: number;
  total_sources: number;
  embedding_backend: string;
  groq_configured?: boolean;
  active_llm_provider?: string;
  active_model?: string;
  memory_status_breakdown?: {
    current: number;
    historical: number;
    disputed: number;
    archived: number;
  };
  lifecycle_event_counts?: Record<string, number>;
  daily_activity?: Array<{
    date: string;
    created: number;
    updates: number;
    conflicts: number;
  }>;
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
    message_count?: number;
    last_message_preview?: string;
  }>;
}

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [obs, setObs] = useState<Record<string, unknown> | null>(null);
  const [backendHealthy, setBackendHealthy] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [s, o] = await Promise.all([api.dashboardStats(), api.observability()]);
      setStats(s as unknown as DashboardStats);
      setObs(o);
      setBackendHealthy(true);
    } catch {
      setBackendHealthy(false);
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
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-2xl bg-[var(--mm-surface)] border border-[var(--mm-border)]" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-[var(--mm-surface)] border border-[var(--mm-border)]" />
          ))}
        </div>
      </div>
    );
  }

  const breakdown = stats?.memory_status_breakdown || {
    current: stats?.current_memories ?? 0,
    historical: stats?.historical_memories ?? 0,
    disputed: 0,
    archived: 0,
  };
  const breakdownTotal = Math.max(
    1,
    breakdown.current + breakdown.historical + breakdown.disputed + breakdown.archived
  );
  const lifecycleCounts = stats?.lifecycle_event_counts || {};
  const daily = stats?.daily_activity || [];
  const maxDaily = Math.max(
    1,
    ...daily.map((d) => d.created + d.updates + d.conflicts)
  );
  const avgApiMs = ((obs?.avg_latency_ms as Record<string, number>) || {}).api_ms;

  const kpis = [
    {
      label: "Total Memories",
      value: stats?.total_memories ?? 0,
      hint: "All structured memory records isolated to your account",
      icon: Database,
      color: "text-[var(--mm-cyan)]",
      bg: "bg-[var(--mm-cyan-soft)]",
      trend: `${stats?.total_sources ?? 0} source(s) linked`,
    },
    {
      label: "Current Memories",
      value: stats?.current_memories ?? 0,
      hint: "Facts currently active and valid right now",
      icon: Layers,
      color: "text-emerald-400",
      bg: "bg-emerald-500/15",
      trend: `${Math.round((breakdown.current / breakdownTotal) * 100)}% of total`,
    },
    {
      label: "Historical Memories",
      value: stats?.historical_memories ?? 0,
      hint: "Superseded versions preserved for temporal queries",
      icon: Clock,
      color: "text-[var(--mm-violet)]",
      bg: "bg-[var(--mm-violet-soft)]",
      trend: `${lifecycleCounts.SUPERSEDED || 0} superseded event(s)`,
    },
    {
      label: "Unresolved Conflicts",
      value: stats?.unresolved_conflicts ?? 0,
      hint: "Contradictions flagged for human review instead of blind overwrite",
      icon: AlertTriangle,
      color: stats?.unresolved_conflicts ? "text-rose-400" : "text-amber-400",
      bg: stats?.unresolved_conflicts ? "bg-rose-500/15" : "bg-amber-500/15",
      trend: stats?.unresolved_conflicts ? "Action required" : "All clear",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--mm-text)] sm:text-3xl">
            Memory Intelligence Overview
          </h1>
          <p className="mt-1 text-sm text-[var(--mm-text-muted)]">
            Understand how your information evolves, connects, and resolves over time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSeedDemo}
            disabled={seeding}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mm-text-secondary)] transition hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-cyan)] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{seeding ? "Seeding Demo..." : "Run Conflict Demo"}</span>
          </button>

          <Link
            to="/memories"
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mm-text-secondary)] transition hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-text)]"
          >
            <Database className="h-3.5 w-3.5" />
            <span>Explore Memories</span>
          </Link>

          <MagneticButton onClick={() => navigate("/chat")} className="px-4 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" />
            <span>New Conversation</span>
          </MagneticButton>
        </div>
      </div>

      {seedNotice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-400">
          {seedNotice}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, hint, icon: Icon, color, bg, trend }) => (
          <InteractiveCard key={label} className="p-5">
            <div className="flex items-center justify-between">
              <Tooltip content={hint}>
                <span className="cursor-help text-xs font-semibold uppercase tracking-wider text-[var(--mm-text-muted)]">
                  {label}
                </span>
              </Tooltip>
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${bg} ${color}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-extrabold tracking-tight text-[var(--mm-text)]">
              <AnimatedNumber value={value} />
            </div>
            <div className="mt-1.5 text-[11px] font-medium text-[var(--mm-text-muted)]">{trend}</div>
          </InteractiveCard>
        ))}
      </div>

      {/* Memory Intelligence Visualization (100% real backend data) */}
      <div className="grid gap-6 lg:grid-cols-3">
        <InteractiveCard className="p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--mm-text)]">
                Memory Lifecycle &amp; Conflict Activity Over Time
              </h2>
              <p className="text-xs text-[var(--mm-text-muted)]">
                Actual MemoryEvent records grouped by date (created, updated/superseded, conflicts)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[var(--mm-text-muted)]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[var(--mm-cyan)]" /> Created
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[var(--mm-violet)]" /> Updated
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-rose-500" /> Conflicts
              </span>
            </div>
          </div>

          {daily.length === 0 ? (
            <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-[var(--mm-border)] text-xs text-[var(--mm-text-muted)]">
              No lifecycle events recorded yet. Ingest facts in Assistant Chat or click Run Conflict Demo.
            </div>
          ) : (
            <div className="flex h-44 items-end gap-3 pt-4">
              {daily.map((d) => {
                const cH = Math.round((d.created / maxDaily) * 100);
                const uH = Math.round((d.updates / maxDaily) * 100);
                const kH = Math.round((d.conflicts / maxDaily) * 100);
                return (
                  <Tooltip
                    key={d.date}
                    content={`${d.date}: ${d.created} created, ${d.updates} updated, ${d.conflicts} conflicts`}
                  >
                    <div className="flex flex-1 flex-col items-center gap-1.5">
                      <div className="flex h-32 w-full max-w-[44px] items-end justify-center gap-1 rounded-lg bg-[var(--mm-surface-muted)] p-1">
                        <div
                          className="w-2.5 rounded-t bg-[var(--mm-cyan)] transition-all"
                          style={{ height: `${Math.max(d.created ? 10 : 0, cH)}%` }}
                        />
                        <div
                          className="w-2.5 rounded-t bg-[var(--mm-violet)] transition-all"
                          style={{ height: `${Math.max(d.updates ? 10 : 0, uH)}%` }}
                        />
                        <div
                          className="w-2.5 rounded-t bg-rose-500 transition-all"
                          style={{ height: `${Math.max(d.conflicts ? 10 : 0, kH)}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-[var(--mm-text-muted)]">
                        {d.date.slice(5)}
                      </span>
                    </div>
                  </Tooltip>
                );
              })}
            </div>
          )}
        </InteractiveCard>

        <InteractiveCard className="p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-[var(--mm-text)]">Memory Distribution</h2>
            <p className="text-xs text-[var(--mm-text-muted)]">Current vs. historical vs. disputed</p>
          </div>

          {/* Stacked distribution bar */}
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--mm-surface-muted)]">
            <div
              className="bg-emerald-500 transition-all"
              style={{ width: `${(breakdown.current / breakdownTotal) * 100}%` }}
              title={`Current: ${breakdown.current}`}
            />
            <div
              className="bg-[var(--mm-violet)] transition-all"
              style={{ width: `${(breakdown.historical / breakdownTotal) * 100}%` }}
              title={`Historical: ${breakdown.historical}`}
            />
            <div
              className="bg-rose-500 transition-all"
              style={{ width: `${(breakdown.disputed / breakdownTotal) * 100}%` }}
              title={`Disputed: ${breakdown.disputed}`}
            />
            <div
              className="bg-slate-500 transition-all"
              style={{ width: `${(breakdown.archived / breakdownTotal) * 100}%` }}
              title={`Archived: ${breakdown.archived}`}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {[
              { label: "Current", count: breakdown.current, dot: "bg-emerald-500" },
              { label: "Historical", count: breakdown.historical, dot: "bg-[var(--mm-violet)]" },
              { label: "Disputed", count: breakdown.disputed, dot: "bg-rose-500" },
              { label: "Archived", count: breakdown.archived, dot: "bg-slate-500" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-3 py-2"
              >
                <span className="flex items-center gap-1.5 text-[var(--mm-text-muted)]">
                  <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                  {item.label}
                </span>
                <span className="font-mono font-semibold text-[var(--mm-text)]">{item.count}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-[var(--mm-border)] pt-3">
            <div className="mb-2 text-xs font-semibold text-[var(--mm-text-secondary)]">
              Lifecycle Decisions Recorded
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Object.keys(lifecycleCounts).length === 0 ? (
                <span className="text-xs text-[var(--mm-text-muted)]">None yet</span>
              ) : (
                Object.entries(lifecycleCounts).map(([evType, cnt]) => (
                  <span
                    key={evType}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-2 py-1 text-[11px]"
                  >
                    <StatusBadge value={evType} />
                    <span className="font-mono font-semibold text-[var(--mm-text)]">{cnt}</span>
                  </span>
                ))
              )}
            </div>
          </div>
        </InteractiveCard>
      </div>

      {/* Bottom 3 sections: Recent Activity + Recent Conversations + Engine Telemetry */}
      <div className="grid gap-6 lg:grid-cols-3">
        <InteractiveCard className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--mm-text)]">Recent Memory Lifecycle Activity</h2>
            <Link to="/timeline" className="text-xs font-semibold text-[var(--mm-cyan)] hover:underline">
              Full timeline &rarr;
            </Link>
          </div>
          {stats?.recent_activity.length ? (
            <div className="space-y-2.5">
              {stats.recent_activity.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge value={ev.event_type} />
                      <span className="text-xs font-semibold text-[var(--mm-text)]">
                        {ev.entity_name}.{ev.attribute} = {ev.value}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--mm-text-muted)]">{ev.reason}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--mm-text-muted)]">
                    {new Date(ev.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--mm-text-muted)]">
              No memory events yet. Start a conversation or click <strong>Run Conflict Demo</strong>.
            </p>
          )}
        </InteractiveCard>

        <div className="space-y-6">
          <InteractiveCard className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--mm-text)]">Recent Conversations</h2>
              <Link to="/chat" className="text-xs font-semibold text-[var(--mm-cyan)] hover:underline">
                All rooms
              </Link>
            </div>
            {stats?.recent_conversations.length ? (
              <div className="space-y-2">
                {stats.recent_conversations.map((c) => (
                  <Link
                    key={c.id}
                    to={`/chat?room=${encodeURIComponent(c.id)}`}
                    className="group block rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] p-3 transition hover:border-[var(--mm-border-strong)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 truncate text-xs font-semibold text-[var(--mm-text)]">
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[var(--mm-cyan)]" />
                        <span className="truncate">{c.title}</span>
                      </span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-[var(--mm-text-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--mm-cyan)]" />
                    </div>
                    {c.last_message_preview && (
                      <p className="mt-1 truncate text-[11px] text-[var(--mm-text-muted)]">
                        {c.last_message_preview}
                      </p>
                    )}
                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-[var(--mm-text-muted)]">
                      <span>{c.message_count ?? 0} message(s)</span>
                      <span>{new Date(c.updated_at).toLocaleDateString()}</span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--mm-text-muted)]">No conversations created yet.</p>
            )}
          </InteractiveCard>

          <InteractiveCard className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--mm-text)]">
                <Server className="h-4 w-4 text-[var(--mm-cyan)]" />
                <span>Engine Telemetry</span>
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  backendHealthy
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-rose-500/15 text-rose-400"
                }`}
              >
                <Activity className="h-2.5 w-2.5" />
                {backendHealthy ? "Connected" : "Offline"}
              </span>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--mm-text-muted)]">LLM Provider</span>
                <span className="font-mono font-medium text-emerald-400">
                  {stats?.groq_configured ? "groq" : "deterministic_fallback"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--mm-text-muted)]">Active Model</span>
                <span className="font-mono text-[var(--mm-cyan)]">
                  {stats?.active_model || "rule-engine-v1"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--mm-text-muted)]">Embedder</span>
                <span className="font-mono text-[var(--mm-violet)]">{stats?.embedding_backend}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--mm-text-muted)]">Total Sources</span>
                <span className="font-mono font-semibold text-[var(--mm-text)]">
                  {stats?.total_sources ?? 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--mm-text-muted)]">Avg API Latency</span>
                <span className="font-mono text-[var(--mm-text)]">
                  {avgApiMs !== undefined ? `${avgApiMs} ms` : "—"}
                </span>
              </div>
            </div>
          </InteractiveCard>
        </div>
      </div>
    </div>
  );
};
