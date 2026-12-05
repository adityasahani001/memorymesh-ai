import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Database,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  Server,
} from "lucide-react";
import { api } from "../api/client";
import { AnimatedNumber } from "../components/AnimatedNumber";
import { InteractiveCard } from "../components/InteractiveCard";
import { KpiDetailDrawer, type KpiDrilldownMode } from "../components/KpiDetailDrawer";
import { MagneticButton } from "../components/MagneticButton";
import { StatusBadge } from "../components/StatusBadge";
import { Tooltip } from "../components/Tooltip";

interface DashboardStats {
  total_memories: number;
  memories_added_7d?: number;
  current_memories: number;
  historical_memories: number;
  unresolved_conflicts: number;
  conflict_severity_breakdown?: {
    high: number;
    medium: number;
    total: number;
  };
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
    status?: string;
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
  const [healthLabel, setHealthLabel] = useState("Checking...");
  const [seeding, setSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);

  const [detailMode, setDetailMode] = useState<KpiDrilldownMode | null>(null);
  const [detailSearch, setDetailSearch] = useState("");

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const [s, o, h] = await Promise.all([
        api.dashboardStats(),
        api.observability(),
        api.health().catch(() => null),
      ]);
      setStats(s as unknown as DashboardStats);
      setObs(o);
      if (h && h.status === "ok") {
        setBackendHealthy(true);
        setHealthLabel("Healthy");
      } else {
        setBackendHealthy(true);
        setHealthLabel("Connected");
      }
    } catch (err) {
      setBackendHealthy(false);
      setHealthLabel("Offline");
      setLoadError(err instanceof Error ? err.message : "Failed to load dashboard telemetry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = (mode: KpiDrilldownMode, searchHint = "") => {
    setDetailSearch(searchHint);
    setDetailMode(mode);
  };

  const handleCardKeyDown = (
    ev: React.KeyboardEvent<HTMLDivElement>,
    mode: KpiDrilldownMode
  ) => {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      openDetail(mode);
    }
  };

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

  const handleSeedGeneralDataset = async () => {
    setSeeding(true);
    setSeedNotice("");
    try {
      const res = await api.seedGeneralDataset();
      setSeedNotice(
        `${res.label}: ingested ${res.steps_executed} multi-domain statements through the live MemoryMesh engine.`
      );
      await load();
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-16 rounded-[10px] border border-[var(--mm-border)] bg-[var(--mm-surface)]" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-40 rounded-[10px] border border-[var(--mm-border)] bg-[var(--mm-surface)]"
            />
          ))}
        </div>
      </div>
    );
  }

  const totalMemories = stats?.total_memories ?? 0;
  const currentMemories = stats?.current_memories ?? 0;
  const historicalMemories = stats?.historical_memories ?? 0;
  const unresolvedConflicts = stats?.unresolved_conflicts ?? 0;
  const added7d = stats?.memories_added_7d ?? 0;

  const breakdown = stats?.memory_status_breakdown || {
    current: currentMemories,
    historical: historicalMemories,
    disputed: 0,
    archived: 0,
  };
  const breakdownTotal = Math.max(
    1,
    breakdown.current + breakdown.historical + breakdown.disputed + breakdown.archived
  );
  const currentPct = totalMemories > 0 ? Math.round((currentMemories / totalMemories) * 100) : 0;

  const conflictSev = stats?.conflict_severity_breakdown || {
    high: unresolvedConflicts,
    medium: 0,
    total: unresolvedConflicts,
  };

  const lifecycleCounts = stats?.lifecycle_event_counts || {};
  const supersededCount = lifecycleCounts.SUPERSEDED || 0;
  const latestSuperseded = stats?.recent_activity.find(
    (ev) => ev.event_type === "SUPERSEDED" || ev.event_type === "UPDATED"
  );

  const daily = stats?.daily_activity || [];
  const sparkSlice = daily.slice(-10);
  const maxSpark = Math.max(1, ...sparkSlice.map((d) => d.created + d.updates + d.conflicts));
  const maxDaily = Math.max(1, ...daily.map((d) => d.created + d.updates + d.conflicts));

  const avgLatency = (obs?.avg_latency_ms as Record<string, number>) || {};
  const avgApiMs = avgLatency.api_ms;
  const avgRetrievalMs = avgLatency.retrieval_ms;
  const avgIngestionMs = avgLatency.ingestion_ms;

  const detailCountMap: Record<KpiDrilldownMode, number> = {
    total: totalMemories,
    current: currentMemories,
    historical: historicalMemories,
    conflicts: unresolvedConflicts,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--mm-border)] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--mm-text)] sm:text-[26px]">
            Memory Intelligence Overview
          </h1>
          <p className="mt-1 text-sm text-[var(--mm-text-muted)]">
            Track active facts, preserved history, conflict resolution, and source provenance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSeedGeneralDataset}
            disabled={seeding}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mm-text-secondary)] transition hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-cyan)] disabled:opacity-50"
          >
            <Database className="h-3.5 w-3.5" />
            <span>{seeding ? "Loading Dataset..." : "Load General Dataset"}</span>
          </button>

          <button
            type="button"
            onClick={handleSeedDemo}
            disabled={seeding}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mm-text-secondary)] transition hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-cyan)] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{seeding ? "Seeding..." : "Run 4-Step Demo"}</span>
          </button>

          <Link
            to="/memories"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mm-text-secondary)] transition hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-text)]"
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

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--mm-rose)]/35 bg-[var(--mm-surface)] px-4 py-3 text-xs">
          <span style={{ color: "var(--mm-rose)" }} className="font-medium">
            {loadError}
          </span>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--mm-border)] px-2.5 py-1 font-semibold text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)]"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {seedNotice && (
        <div
          style={{
            color: "var(--mm-emerald)",
            borderColor: "color-mix(in srgb, var(--mm-emerald) 30%, transparent)",
            backgroundColor: "color-mix(in srgb, var(--mm-emerald) 8%, transparent)",
          }}
          className="rounded-[10px] border px-4 py-2.5 text-xs font-medium"
        >
          {seedNotice}
        </div>
      )}

      {/* 4 Visually Distinct Interactive KPI Cards (Double-click / Enter / Space / View details) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* CARD 1: TOTAL MEMORIES — Horizontal Metric + Growth Delta + Micro Activity Bars */}
        <InteractiveCard
          role="button"
          tabIndex={0}
          aria-label={`Total Memories: ${totalMemories}. Double-click or press Enter to inspect all memory records.`}
          onDoubleClick={() => openDetail("total")}
          onKeyDown={(e) => handleCardKeyDown(e, "total")}
          className="group flex cursor-pointer select-none flex-col justify-between p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <Tooltip content="All structured facts isolated to your account across scopes and statuses">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--mm-text-muted)]">
                Total Memories
              </span>
            </Tooltip>
            <span className="rounded-md bg-[var(--mm-cyan-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--mm-cyan)]">
              {added7d > 0 ? `+${added7d} / 7d` : `${stats?.total_sources ?? 0} sources`}
            </span>
          </div>

          <div className="my-3.5 flex items-end justify-between gap-3">
            <div>
              <div className="text-3xl font-bold tracking-tight text-[var(--mm-text)] tabular-nums">
                <AnimatedNumber value={totalMemories} />
              </div>
              <div className="mt-0.5 text-xs text-[var(--mm-text-muted)]">
                Structured memory records
              </div>
            </div>

            {/* Inline micro activity visualization */}
            <div
              aria-hidden="true"
              className="flex h-10 items-end gap-1 rounded-md border border-[var(--mm-border)] bg-[var(--mm-bg)] px-2 py-1.5"
            >
              {sparkSlice.length > 0 ? (
                sparkSlice.map((d) => {
                  const total = d.created + d.updates + d.conflicts;
                  const pct = Math.max(18, Math.round((total / maxSpark) * 100));
                  return (
                    <span
                      key={d.date}
                      style={{ height: `${pct}%`, backgroundColor: "var(--mm-cyan)" }}
                      className="w-1.5 rounded-t-[2px] opacity-85"
                    />
                  );
                })
              ) : (
                [25, 45, 30, 60, 40, 20].map((h, i) => (
                  <span
                    key={i}
                    style={{ height: `${h}%` }}
                    className="w-1.5 rounded-t-[2px] bg-[var(--mm-border)]"
                  />
                ))
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--mm-border)] pt-2.5 text-[11px]">
            <span className="text-[var(--mm-text-muted)] opacity-75 transition-opacity group-hover:opacity-100">
              Double-click to explore
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openDetail("total");
              }}
              className="inline-flex items-center gap-1 font-semibold text-[var(--mm-cyan)] hover:underline"
            >
              <span>View details</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </InteractiveCard>

        {/* CARD 2: CURRENT MEMORIES — Asymmetric Header + Segmented Distribution Progress */}
        <InteractiveCard
          role="button"
          tabIndex={0}
          aria-label={`Current Memories: ${currentMemories}, ${currentPct}% active. Double-click or press Enter to explore active memories.`}
          onDoubleClick={() => openDetail("current")}
          onKeyDown={(e) => handleCardKeyDown(e, "current")}
          className="group flex cursor-pointer select-none flex-col justify-between p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <Tooltip content="Facts currently valid and prioritized by primary retrieval">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--mm-text-muted)]">
                Current Memories
              </span>
            </Tooltip>
            <span
              style={{
                color: "var(--mm-emerald)",
                backgroundColor: "color-mix(in srgb, var(--mm-emerald) 11%, transparent)",
              }}
              className="rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold"
            >
              {currentPct}% of total
            </span>
          </div>

          <div className="my-3.5 space-y-2.5">
            <div className="flex items-baseline gap-2.5">
              <span className="text-3xl font-bold tracking-tight text-[var(--mm-text)] tabular-nums">
                <AnimatedNumber value={currentMemories} />
              </span>
              <span className="text-xs text-[var(--mm-text-muted)]">active facts</span>
            </div>

            {/* Compact segmented progress bar */}
            <div className="space-y-1">
              <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-sm bg-[var(--mm-bg)]">
                {breakdown.current > 0 && (
                  <div
                    style={{
                      width: `${(breakdown.current / breakdownTotal) * 100}%`,
                      backgroundColor: "var(--mm-emerald)",
                    }}
                    title={`Current: ${breakdown.current}`}
                  />
                )}
                {breakdown.historical > 0 && (
                  <div
                    style={{
                      width: `${(breakdown.historical / breakdownTotal) * 100}%`,
                      backgroundColor: "var(--mm-cyan)",
                    }}
                    title={`Historical: ${breakdown.historical}`}
                  />
                )}
                {breakdown.disputed > 0 && (
                  <div
                    style={{
                      width: `${(breakdown.disputed / breakdownTotal) * 100}%`,
                      backgroundColor: "var(--mm-rose)",
                    }}
                    title={`Disputed: ${breakdown.disputed}`}
                  />
                )}
              </div>
              <div className="flex items-center justify-between font-mono text-[10px] text-[var(--mm-text-muted)]">
                <span>{breakdown.current} cur</span>
                <span>{breakdown.historical} hist</span>
                <span>{breakdown.disputed} disp</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--mm-border)] pt-2.5 text-[11px]">
            <span className="text-[var(--mm-text-muted)] opacity-75 transition-opacity group-hover:opacity-100">
              Double-click to explore
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openDetail("current");
              }}
              className="inline-flex items-center gap-1 font-semibold text-[var(--mm-cyan)] hover:underline"
            >
              <span>View details</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </InteractiveCard>

        {/* CARD 3: HISTORICAL PRESERVED — Layered Timeline Motif + Superseded Version Count */}
        <InteractiveCard
          role="button"
          tabIndex={0}
          aria-label={`Historical Preserved: ${historicalMemories}. Double-click or press Enter to view preserved versions.`}
          onDoubleClick={() => openDetail("historical")}
          onKeyDown={(e) => handleCardKeyDown(e, "historical")}
          className="group flex cursor-pointer select-none flex-col justify-between p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <Tooltip content="Superseded records preserved with timestamps and change lineage instead of being overwritten">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--mm-text-muted)]">
                Historical Preserved
              </span>
            </Tooltip>
            <span className="rounded-md border border-[var(--mm-border)] bg-[var(--mm-bg)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--mm-text-secondary)]">
              {supersededCount} superseded
            </span>
          </div>

          <div className="my-3.5 flex items-center gap-3.5">
            {/* Compact vertical timeline visual */}
            <div aria-hidden="true" className="flex flex-col items-center py-0.5">
              <span className="h-2 w-2 rounded-full border-2 border-[var(--mm-cyan)] bg-[var(--mm-surface)]" />
              <span className="my-0.5 h-6 w-px bg-[var(--mm-border-strong)]" />
              <span className="h-2 w-2 rounded-full bg-[var(--mm-cyan)]" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight text-[var(--mm-text)] tabular-nums">
                  <AnimatedNumber value={historicalMemories} />
                </span>
                <span className="text-xs text-[var(--mm-text-muted)]">prior version(s)</span>
              </div>
              <div className="mt-1 truncate text-[11px] text-[var(--mm-text-muted)]">
                {latestSuperseded
                  ? `Latest: ${latestSuperseded.entity_name}.${latestSuperseded.attribute}`
                  : "Temporal version lineage preserved"}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--mm-border)] pt-2.5 text-[11px]">
            <span className="text-[var(--mm-text-muted)] opacity-75 transition-opacity group-hover:opacity-100">
              Double-click to explore
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openDetail("historical");
              }}
              className="inline-flex items-center gap-1 font-semibold text-[var(--mm-cyan)] hover:underline"
            >
              <span>View details</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </InteractiveCard>

        {/* CARD 4: UNRESOLVED CONFLICTS — Status-Oriented Rail + Severity Breakdown */}
        <InteractiveCard
          role="button"
          tabIndex={0}
          aria-label={`Unresolved Conflicts: ${unresolvedConflicts}. Double-click or press Enter to review conflicts.`}
          onDoubleClick={() => openDetail("conflicts")}
          onKeyDown={(e) => handleCardKeyDown(e, "conflicts")}
          style={{
            borderLeftWidth: "3px",
            borderLeftColor:
              unresolvedConflicts > 0
                ? conflictSev.high > 0
                  ? "var(--mm-rose)"
                  : "var(--mm-amber)"
                : "var(--mm-emerald)",
          }}
          className="group flex cursor-pointer select-none flex-col justify-between p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <Tooltip content="Detected contradictions queued for provenance comparison instead of blind overwrite">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--mm-text-muted)]">
                Unresolved Conflicts
              </span>
            </Tooltip>
            <span
              style={{
                color: unresolvedConflicts > 0 ? "var(--mm-amber)" : "var(--mm-emerald)",
                backgroundColor:
                  unresolvedConflicts > 0
                    ? "color-mix(in srgb, var(--mm-amber) 12%, transparent)"
                    : "color-mix(in srgb, var(--mm-emerald) 11%, transparent)",
              }}
              className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
            >
              {unresolvedConflicts > 0 ? "Review needed" : "All clear"}
            </span>
          </div>

          <div className="my-3.5 flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span
                style={{
                  color: unresolvedConflicts > 0 ? "var(--mm-rose)" : "var(--mm-text)",
                }}
                className="text-3xl font-bold tracking-tight tabular-nums"
              >
                <AnimatedNumber value={unresolvedConflicts} />
              </span>
              <span className="text-xs text-[var(--mm-text-muted)]">open</span>
            </div>

            <div className="flex flex-col items-end gap-1 text-[10px] font-semibold">
              <span
                style={{
                  color: "var(--mm-rose)",
                  backgroundColor: "color-mix(in srgb, var(--mm-rose) 10%, transparent)",
                }}
                className="rounded px-1.5 py-0.5 font-mono"
              >
                High: {conflictSev.high}
              </span>
              <span
                style={{
                  color: "var(--mm-amber)",
                  backgroundColor: "color-mix(in srgb, var(--mm-amber) 11%, transparent)",
                }}
                className="rounded px-1.5 py-0.5 font-mono"
              >
                Medium: {conflictSev.medium}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--mm-border)] pt-2.5 text-[11px]">
            <span className="text-[var(--mm-text-muted)] opacity-75 transition-opacity group-hover:opacity-100">
              Double-click to explore
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openDetail("conflicts");
              }}
              className="inline-flex items-center gap-1 font-semibold text-[var(--mm-cyan)] hover:underline"
            >
              <span>View details</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </InteractiveCard>
      </div>

      {/* Real-Data Visualization Section */}
      <div className="grid gap-6 lg:grid-cols-3">
        <InteractiveCard interactive={false} className="p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--mm-text)]">
                Memory Lifecycle &amp; Conflict Activity Over Time
              </h2>
              <p className="text-xs text-[var(--mm-text-muted)]">
                Recorded MemoryEvent transitions grouped by day
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[var(--mm-text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--mm-cyan)" }} />
                Created
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--mm-emerald)" }} />
                Updated
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--mm-rose)" }} />
                Conflicts
              </span>
            </div>
          </div>

          {daily.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--mm-border)] bg-[var(--mm-bg)] px-4 py-6 text-center text-xs text-[var(--mm-text-muted)]">
              No lifecycle events recorded yet. Ingest facts in Assistant Chat or run the conflict demo above.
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
                      <div className="flex h-32 w-full max-w-[44px] items-end justify-center gap-1 rounded-md border border-[var(--mm-border)] bg-[var(--mm-bg)] p-1">
                        <div
                          className="w-2 rounded-t-[2px] transition-all"
                          style={{
                            height: `${Math.max(d.created ? 10 : 0, cH)}%`,
                            backgroundColor: "var(--mm-cyan)",
                          }}
                        />
                        <div
                          className="w-2 rounded-t-[2px] transition-all"
                          style={{
                            height: `${Math.max(d.updates ? 10 : 0, uH)}%`,
                            backgroundColor: "var(--mm-emerald)",
                          }}
                        />
                        <div
                          className="w-2 rounded-t-[2px] transition-all"
                          style={{
                            height: `${Math.max(d.conflicts ? 10 : 0, kH)}%`,
                            backgroundColor: "var(--mm-rose)",
                          }}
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

        <InteractiveCard interactive={false} className="space-y-4 p-5">
          <div>
            <h2 className="text-sm font-bold text-[var(--mm-text)]">Memory Distribution</h2>
            <p className="text-xs text-[var(--mm-text-muted)]">
              Status breakdown across isolated records
            </p>
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-sm bg-[var(--mm-bg)]">
            <div
              style={{
                width: `${(breakdown.current / breakdownTotal) * 100}%`,
                backgroundColor: "var(--mm-emerald)",
              }}
              title={`Current: ${breakdown.current}`}
            />
            <div
              style={{
                width: `${(breakdown.historical / breakdownTotal) * 100}%`,
                backgroundColor: "var(--mm-cyan)",
              }}
              title={`Historical: ${breakdown.historical}`}
            />
            <div
              style={{
                width: `${(breakdown.disputed / breakdownTotal) * 100}%`,
                backgroundColor: "var(--mm-rose)",
              }}
              title={`Disputed: ${breakdown.disputed}`}
            />
            <div
              style={{
                width: `${(breakdown.archived / breakdownTotal) * 100}%`,
                backgroundColor: "var(--mm-text-muted)",
              }}
              title={`Archived: ${breakdown.archived}`}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {[
              { label: "Current", count: breakdown.current, color: "var(--mm-emerald)" },
              { label: "Historical", count: breakdown.historical, color: "var(--mm-cyan)" },
              { label: "Disputed", count: breakdown.disputed, color: "var(--mm-rose)" },
              { label: "Archived", count: breakdown.archived, color: "var(--mm-text-muted)" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-lg border border-[var(--mm-border)] bg-[var(--mm-bg)] px-3 py-2"
              >
                <span className="flex items-center gap-1.5 text-[var(--mm-text-muted)]">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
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
                <span className="text-xs text-[var(--mm-text-muted)]">None recorded yet</span>
              ) : (
                Object.entries(lifecycleCounts).map(([evType, cnt]) => (
                  <span
                    key={evType}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--mm-border)] bg-[var(--mm-bg)] px-2 py-0.5 text-[11px]"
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

      {/* Bottom Dashboard Sections (Section 7): Lifecycle Feed + Recent Conversations + Engine Telemetry */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Memory Lifecycle Activity */}
        <InteractiveCard interactive={false} className="p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--mm-text)]">
              Recent Memory Lifecycle Activity
            </h2>
            <Link to="/timeline" className="text-xs font-semibold text-[var(--mm-cyan)] hover:underline">
              Full timeline &rarr;
            </Link>
          </div>

          {stats?.recent_activity.length ? (
            <div className="divide-y divide-[var(--mm-border)]">
              {stats.recent_activity.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge value={ev.event_type} />
                      {ev.status && <StatusBadge value={ev.status} />}
                      <span className="text-xs font-semibold text-[var(--mm-text)]">
                        {ev.entity_name}.{ev.attribute} = {ev.value}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--mm-text-muted)]">{ev.reason}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[10px] text-[var(--mm-text-muted)]">
                      {new Date(ev.created_at).toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => openDetail("total", ev.entity_name)}
                      className="rounded-md border border-[var(--mm-border)] bg-[var(--mm-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--mm-cyan)] transition hover:border-[var(--mm-border-strong)]"
                    >
                      View details
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-[var(--mm-border)] bg-[var(--mm-bg)] px-4 py-5 text-xs text-[var(--mm-text-muted)]">
              No memory events yet. Start a conversation or click <strong>Run Conflict Demo</strong>.
            </div>
          )}
        </InteractiveCard>

        {/* Right Column: Recent Conversations & Compact Engine Telemetry */}
        <div className="space-y-6">
          <InteractiveCard interactive={false} className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--mm-text)]">Recent Conversations</h2>
              <Link to="/chat" className="text-xs font-semibold text-[var(--mm-cyan)] hover:underline">
                All rooms
              </Link>
            </div>

            {stats?.recent_conversations.length ? (
              <div className="divide-y divide-[var(--mm-border)]">
                {stats.recent_conversations.map((c) => (
                  <div key={c.id} className="flex items-start justify-between gap-2.5 py-2.5 first:pt-1 last:pb-1">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[var(--mm-cyan)]" />
                        <span className="truncate text-xs font-semibold text-[var(--mm-text)]">
                          {c.title}
                        </span>
                      </div>
                      {c.last_message_preview && (
                        <p className="mt-0.5 truncate text-[11px] text-[var(--mm-text-muted)]">
                          {c.last_message_preview}
                        </p>
                      )}
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-[var(--mm-text-muted)]">
                        <span>{c.message_count ?? 0} message(s)</span>
                        <span>&bull;</span>
                        <span>{new Date(c.updated_at).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <Link
                      to={`/chat?room=${encodeURIComponent(c.id)}`}
                      className="shrink-0 rounded-md border border-[var(--mm-border)] bg-[var(--mm-bg)] px-2 py-1 text-[11px] font-semibold text-[var(--mm-cyan)] hover:border-[var(--mm-border-strong)]"
                    >
                      Open
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--mm-text-muted)]">No conversations created yet.</p>
            )}
          </InteractiveCard>

          {/* Compact Engine Telemetry (monospace for technical values only) */}
          <InteractiveCard interactive={false} className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--mm-text)]">
                <Server className="h-4 w-4 text-[var(--mm-cyan)]" />
                <span>Engine Telemetry</span>
              </h2>
              <span
                style={{
                  color: backendHealthy ? "var(--mm-emerald)" : "var(--mm-rose)",
                  backgroundColor: backendHealthy
                    ? "color-mix(in srgb, var(--mm-emerald) 11%, transparent)"
                    : "color-mix(in srgb, var(--mm-rose) 11%, transparent)",
                }}
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
              >
                <Activity className="h-3 w-3" />
                <span>{healthLabel}</span>
              </span>
            </div>

            <div className="divide-y divide-[var(--mm-border)] text-xs">
              <div className="flex items-center justify-between gap-2 py-2">
                <span className="text-[var(--mm-text-muted)]">Provider</span>
                <span className="font-mono font-medium text-[var(--mm-text)]">
                  {stats?.groq_configured ? "groq" : "deterministic_fallback"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <span className="text-[var(--mm-text-muted)]">Active Model</span>
                <span className="font-mono text-[var(--mm-cyan)]">
                  {stats?.active_model || "rule-engine-v1"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <span className="text-[var(--mm-text-muted)]">Embedding Provider</span>
                <span className="truncate font-mono text-[var(--mm-text-secondary)]">
                  {stats?.embedding_backend}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <span className="text-[var(--mm-text-muted)]">API Latency</span>
                <span className="font-mono text-[var(--mm-text)]">
                  {avgApiMs !== undefined ? `${avgApiMs} ms` : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <span className="text-[var(--mm-text-muted)]">Retrieval Latency</span>
                <span className="font-mono text-[var(--mm-text)]">
                  {avgRetrievalMs !== undefined ? `${avgRetrievalMs} ms` : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <span className="text-[var(--mm-text-muted)]">Ingestion Latency</span>
                <span className="font-mono text-[var(--mm-text)]">
                  {avgIngestionMs !== undefined ? `${avgIngestionMs} ms` : "—"}
                </span>
              </div>
            </div>
          </InteractiveCard>
        </div>
      </div>

      <KpiDetailDrawer
        mode={detailMode}
        summaryCount={detailMode ? detailCountMap[detailMode] : 0}
        onClose={() => setDetailMode(null)}
        onDataChanged={load}
        initialSearch={detailSearch}
      />
    </div>
  );
};
