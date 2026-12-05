import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownUp,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  GitMerge,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
  XCircle,
} from "lucide-react";
import { api } from "../api/client";
import type { ConflictItem, MemoryItem } from "../api/types";
import { StatusBadge } from "./StatusBadge";

export type KpiDrilldownMode = "total" | "current" | "historical" | "conflicts";

interface KpiDetailDrawerProps {
  mode: KpiDrilldownMode | null;
  summaryCount: number;
  onClose: () => void;
  onDataChanged?: () => void;
  initialSearch?: string;
}

const MEMORY_PAGE_SIZE = 8;
const CONFLICT_PAGE_SIZE = 5;

function conflictSeverity(c: ConflictItem): { level: "high" | "medium" | "low"; label: string } {
  if (c.status === "resolved" || c.status === "dismissed") {
    return { level: "low", label: "Resolved" };
  }
  if (c.conflict_type === "source_disagreement" || c.conflict_type === "direct_contradiction") {
    return { level: "high", label: "High severity" };
  }
  return { level: "medium", label: "Medium severity" };
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const KpiDetailDrawer: React.FC<KpiDetailDrawerProps> = ({
  mode,
  summaryCount,
  onClose,
  onDataChanged,
  initialSearch = "",
}) => {
  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [memoryStatusFilter, setMemoryStatusFilter] = useState("all");
  const [scopeFilter, setScopeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("updated_at");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  const [conflictStatusFilter, setConflictStatusFilter] = useState("unresolved");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [conflictSort, setConflictSort] = useState<"newest" | "oldest" | "confidence">("newest");

  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [conflicts, setConflicts] = useState<ConflictItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolveNote, setResolveNote] = useState<Record<string, string>>({});

  // Reset filters appropriately whenever mode or initialSearch changes
  useEffect(() => {
    if (!mode) return;
    setSearch(initialSearch);
    setDebouncedSearch(initialSearch);
    setPage(1);
    setError("");
    setScopeFilter("all");
    setSortBy(mode === "historical" ? "valid_to" : "updated_at");
    setSortDir("desc");
    setMemoryStatusFilter(
      mode === "current" ? "current" : mode === "historical" ? "historical" : "all"
    );
    setConflictStatusFilter("unresolved");
    setSeverityFilter("all");
    setConflictSort("newest");
  }, [mode, initialSearch]);

  // Debounce search input slightly so backend queries don't fire every keystroke
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [search]);

  // Escape closes drawer
  useEffect(() => {
    if (!mode) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, onClose]);

  const fetchData = useCallback(async () => {
    if (!mode) return;
    setLoading(true);
    setError("");
    try {
      if (mode === "conflicts") {
        const rows = await api.listConflicts(conflictStatusFilter);
        setConflicts(rows);
      } else {
        const params: Record<string, string> = {
          sort_by: sortBy === "valid_to" ? "updated_at" : sortBy,
          sort_dir: sortDir,
          limit: "250",
        };
        const targetStatus =
          mode === "current"
            ? "current"
            : mode === "historical"
            ? "historical"
            : memoryStatusFilter;
        if (targetStatus !== "all") params.status = targetStatus;
        if (scopeFilter !== "all") params.scope = scopeFilter;
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
        const rows = await api.listMemories(params);
        setMemories(rows);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load records from server.");
    } finally {
      setLoading(false);
    }
  }, [mode, conflictStatusFilter, memoryStatusFilter, scopeFilter, debouncedSearch, sortBy, sortDir]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const sortedMemories = useMemo(() => {
    if (sortBy !== "valid_to") return memories;
    const copy = [...memories];
    copy.sort((a, b) => {
      const ta = new Date(a.valid_to || a.updated_at).getTime();
      const tb = new Date(b.valid_to || b.updated_at).getTime();
      return sortDir === "desc" ? tb - ta : ta - tb;
    });
    return copy;
  }, [memories, sortBy, sortDir]);

  const filteredConflicts = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const list = conflicts.filter((c) => {
      const sev = conflictSeverity(c);
      if (severityFilter !== "all" && sev.level !== severityFilter) return false;
      if (!q) return true;
      const hay = [
        c.conflict_type,
        c.reason,
        c.suggested_decision,
        ...c.memories.map(
          (cm) =>
            `${cm.memory?.entity_name || ""} ${cm.memory?.attribute || ""} ${cm.memory?.value || ""}`
        ),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
    list.sort((a, b) => {
      if (conflictSort === "confidence") return b.confidence - a.confidence;
      const ta = new Date(a.created_at).getTime();
      const tb = new Date(b.created_at).getTime();
      return conflictSort === "newest" ? tb - ta : ta - tb;
    });
    return list;
  }, [conflicts, debouncedSearch, severityFilter, conflictSort]);

  const handleResolveConflict = async (id: string, action: string) => {
    setResolvingId(id);
    setError("");
    try {
      const reason = resolveNote[id]?.trim() || `Resolved via Dashboard Detail Drawer (${action})`;
      await api.resolveConflict(id, { action, reason });
      await fetchData();
      onDataChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resolve conflict.");
    } finally {
      setResolvingId(null);
    }
  };

  if (!mode) return null;

  const isConflicts = mode === "conflicts";
  const activeList = isConflicts ? filteredConflicts : sortedMemories;
  const pageSize = isConflicts ? CONFLICT_PAGE_SIZE : MEMORY_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(activeList.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const paginatedMemories = sortedMemories.slice(pageStart, pageStart + pageSize);
  const paginatedConflicts = filteredConflicts.slice(pageStart, pageStart + pageSize);

  const meta = {
    total: {
      title: "All Memory Records",
      subtitle: "Structured facts, categories, source references, and confidence levels across your account.",
      fullLink: "/memories",
      fullLabel: "Open Memory Explorer",
    },
    current: {
      title: "Current Active Memories",
      subtitle: "Active facts currently valid and surfaced in primary memory retrieval.",
      fullLink: "/memories?status=current",
      fullLabel: "Open Current Filter",
    },
    historical: {
      title: "Historical Preserved Versions",
      subtitle: "Previous memory versions preserved with replacement lineage, timestamps, and reasons.",
      fullLink: "/memories?status=historical",
      fullLabel: "Open Historical Filter",
    },
    conflicts: {
      title: "Unresolved Conflicts Review",
      subtitle: "Contradictory claims queued for provenance comparison and human resolution.",
      fullLink: "/conflicts?status=unresolved",
      fullLabel: "Open Conflict Center",
    },
  }[mode];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#20242B]/30 transition-opacity"
      />

      {/* Right-side Detail Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="kpi-drawer-title"
        className="mm-drawer-enter relative z-10 flex h-full w-full max-w-3xl flex-col border-l border-[var(--mm-border)] bg-[var(--mm-surface)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--mm-border)] bg-[var(--mm-bg-secondary)] px-5 py-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 id="kpi-drawer-title" className="text-lg font-bold tracking-tight text-[var(--mm-text)]">
                {meta.title}
              </h2>
              <span className="rounded-md border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--mm-cyan)]">
                {summaryCount} metric &middot; {activeList.length} shown
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--mm-text-muted)]">{meta.subtitle}</p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={meta.fullLink}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3 py-1.5 text-xs font-medium text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-cyan)]"
            >
              <span>{meta.fullLabel}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close detail view"
              className="inline-flex items-center justify-center rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] p-1.5 text-[var(--mm-text-muted)] hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-text)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search, Filter & Sort Toolbar */}
        <div className="space-y-3 border-b border-[var(--mm-border)] bg-[var(--mm-surface)] px-5 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--mm-text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  isConflicts
                    ? "Search conflicting entities, values, reasons..."
                    : "Search entity, attribute, or value..."
                }
                aria-label="Search detail records"
                className="w-full rounded-lg border border-[var(--mm-border)] bg-[var(--mm-bg)] py-1.5 pl-8 pr-3 text-xs text-[var(--mm-text)] placeholder:text-[var(--mm-text-muted)] focus:border-[var(--mm-cyan)] focus:outline-none"
              />
            </div>

            {isConflicts ? (
              <>
                <select
                  aria-label="Conflict status filter"
                  value={conflictStatusFilter}
                  onChange={(e) => {
                    setConflictStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs text-[var(--mm-text-secondary)]"
                >
                  <option value="unresolved">Unresolved Only</option>
                  <option value="all">All Conflicts</option>
                  <option value="resolved">Resolved</option>
                  <option value="dismissed">Dismissed</option>
                </select>
                <select
                  aria-label="Conflict severity filter"
                  value={severityFilter}
                  onChange={(e) => {
                    setSeverityFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs text-[var(--mm-text-secondary)]"
                >
                  <option value="all">All Severities</option>
                  <option value="high">High Severity</option>
                  <option value="medium">Medium Severity</option>
                </select>
                <select
                  aria-label="Sort conflicts"
                  value={conflictSort}
                  onChange={(e) => setConflictSort(e.target.value as "newest" | "oldest" | "confidence")}
                  className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs text-[var(--mm-text-secondary)]"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="confidence">Highest confidence</option>
                </select>
              </>
            ) : (
              <>
                {mode === "total" && (
                  <select
                    aria-label="Filter memory status"
                    value={memoryStatusFilter}
                    onChange={(e) => {
                      setMemoryStatusFilter(e.target.value);
                      setPage(1);
                    }}
                    className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs text-[var(--mm-text-secondary)]"
                  >
                    <option value="all">All Statuses</option>
                    <option value="current">Current</option>
                    <option value="historical">Historical</option>
                    <option value="disputed">Disputed</option>
                    <option value="archived">Archived</option>
                  </select>
                )}
                <select
                  aria-label="Sort memories by"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs text-[var(--mm-text-secondary)]"
                >
                  <option value="updated_at">Last updated</option>
                  <option value="created_at">Created date</option>
                  {mode === "historical" && <option value="valid_to">Change timestamp</option>}
                  <option value="confidence">Confidence</option>
                  <option value="entity_name">Entity name</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
                  title={`Order: ${sortDir === "desc" ? "Descending" : "Ascending"}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)]"
                >
                  <ArrowDownUp className="h-3.5 w-3.5" />
                  <span className="uppercase">{sortDir}</span>
                </button>
              </>
            )}
          </div>

          {!isConflicts && (
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: "all", label: "All Categories" },
                { id: "entity", label: "Entity" },
                { id: "user", label: "User" },
                { id: "conversation", label: "Conversation" },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setScopeFilter(cat.id);
                    setPage(1);
                  }}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                    scopeFilter === cat.id
                      ? "border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] text-[var(--mm-cyan)]"
                      : "border-[var(--mm-border)] bg-[var(--mm-bg)] text-[var(--mm-text-muted)] hover:text-[var(--mm-text)]"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--mm-bg)] p-5 sm:p-6">
          {error && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--mm-rose)]/35 bg-[var(--mm-surface)] p-4 text-xs">
              <span style={{ color: "var(--mm-rose)" }} className="font-medium">
                {error}
              </span>
              <button
                type="button"
                onClick={fetchData}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--mm-border)] px-2.5 py-1 font-semibold text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 rounded-[10px] border border-[var(--mm-border)] bg-[var(--mm-surface)] p-4"
                >
                  <div className="h-4 w-44 rounded bg-[var(--mm-bg-secondary)]" />
                  <div className="mt-3 h-3 w-3/4 rounded bg-[var(--mm-bg-secondary)]" />
                  <div className="mt-2 h-3 w-1/2 rounded bg-[var(--mm-bg-secondary)]" />
                </div>
              ))}
            </div>
          ) : activeList.length === 0 ? (
            <div className="rounded-[10px] border border-dashed border-[var(--mm-border)] bg-[var(--mm-surface)] p-8 text-center">
              <div className="text-sm font-semibold text-[var(--mm-text)]">No matching records found</div>
              <p className="mt-1 text-xs text-[var(--mm-text-muted)]">
                {debouncedSearch.trim()
                  ? "Try clearing or broadening your search and filter criteria."
                  : isConflicts
                  ? "No conflicts match this status filter in your isolated memory workspace."
                  : "No structured memory records match this view yet. Ingest facts via Assistant Chat or Run Conflict Demo."}
              </p>
            </div>
          ) : isConflicts ? (
            <div className="space-y-3">
              {paginatedConflicts.map((c) => {
                const existing = c.memories.find((m) => m.role === "existing")?.memory;
                const incoming = c.memories.find((m) => m.role === "incoming")?.memory;
                const sev = conflictSeverity(c);
                const sevColor =
                  sev.level === "high"
                    ? "var(--mm-rose)"
                    : sev.level === "medium"
                    ? "var(--mm-amber)"
                    : "var(--mm-emerald)";

                return (
                  <div
                    key={c.id}
                    className="rounded-[10px] border border-[var(--mm-border)] bg-[var(--mm-surface)] p-4 shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <ShieldAlert className="h-4 w-4 shrink-0" style={{ color: sevColor }} />
                        <span className="text-xs font-bold text-[var(--mm-text)]">{c.conflict_type}</span>
                        <StatusBadge value={c.status} />
                        <span
                          style={{
                            color: sevColor,
                            borderColor: `color-mix(in srgb, ${sevColor} 35%, transparent)`,
                            backgroundColor: `color-mix(in srgb, ${sevColor} 10%, transparent)`,
                          }}
                          className="rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                        >
                          {sev.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-[var(--mm-text-muted)]">
                        <span>
                          Suggested: <strong className="font-mono text-[var(--mm-cyan)]">{c.suggested_decision}</strong>
                        </span>
                        <span className="font-mono">({c.confidence.toFixed(2)})</span>
                      </div>
                    </div>

                    <div className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-bg)] px-3 py-2 text-xs text-[var(--mm-text-secondary)]">
                      <span className="font-semibold text-[var(--mm-text)]">Detection reason: </span>
                      {c.reason}
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      {[
                        { label: "Existing Established Claim", mem: existing },
                        { label: "Incoming Competing Claim", mem: incoming },
                      ].map(({ label, mem }) => (
                        <div
                          key={label}
                          className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] p-3 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--mm-text-muted)]">
                              {label}
                            </span>
                            {mem && <StatusBadge value={mem.status} />}
                          </div>
                          {mem ? (
                            <>
                              <div className="font-semibold text-[var(--mm-text)]">
                                {mem.entity_name}.{mem.attribute} ={" "}
                                <span className="text-[var(--mm-cyan)]">{mem.value}</span>
                              </div>
                              <div className="text-[11px] text-[var(--mm-text-muted)]">
                                Confidence: <span className="font-mono">{mem.confidence.toFixed(2)}</span> &bull;{" "}
                                Updated {formatDateTime(mem.updated_at)}
                              </div>
                              {mem.sources.slice(0, 2).map((s) => (
                                <div
                                  key={s.source_id}
                                  className="rounded border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-[11px] text-[var(--mm-text-secondary)]"
                                >
                                  <span className="font-semibold text-[var(--mm-cyan)]">{s.source_type}</span>{" "}
                                  <span className="font-mono text-[var(--mm-text-muted)]">
                                    (rel {s.reliability_score.toFixed(2)})
                                  </span>
                                  : &ldquo;{s.supporting_text}&rdquo;
                                </div>
                              ))}
                            </>
                          ) : (
                            <div className="text-[var(--mm-text-muted)]">Record unavailable</div>
                          )}
                        </div>
                      ))}
                    </div>

                    {c.status === "unresolved" && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--mm-border)] pt-3">
                        <input
                          type="text"
                          value={resolveNote[c.id] || ""}
                          onChange={(e) => setResolveNote((prev) => ({ ...prev, [c.id]: e.target.value }))}
                          placeholder="Optional resolution note..."
                          className="min-w-[180px] flex-1 rounded-lg border border-[var(--mm-border)] bg-[var(--mm-bg)] px-2.5 py-1.5 text-xs text-[var(--mm-text)]"
                        />
                        <button
                          type="button"
                          disabled={resolvingId === c.id}
                          onClick={() => handleResolveConflict(c.id, "KEEP_EXISTING")}
                          style={{ color: "var(--mm-emerald)", borderColor: "color-mix(in srgb, var(--mm-emerald) 35%, transparent)" }}
                          className="inline-flex items-center gap-1 rounded-lg border bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs font-semibold hover:bg-[var(--mm-surface-elevated)] disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Keep Existing</span>
                        </button>
                        <button
                          type="button"
                          disabled={resolvingId === c.id}
                          onClick={() => handleResolveConflict(c.id, "ACCEPT_NEW")}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--mm-cyan)] hover:opacity-90 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Accept New</span>
                        </button>
                        <button
                          type="button"
                          disabled={resolvingId === c.id}
                          onClick={() => handleResolveConflict(c.id, "COEXIST")}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)] disabled:opacity-50"
                        >
                          <GitMerge className="h-3.5 w-3.5" />
                          <span>Coexist</span>
                        </button>
                        <button
                          type="button"
                          disabled={resolvingId === c.id}
                          onClick={() => handleResolveConflict(c.id, "DISMISS")}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--mm-text-muted)] hover:text-[var(--mm-text)] disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Dismiss</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              {paginatedMemories.map((m) => (
                <div
                  key={m.id}
                  className="rounded-[10px] border border-[var(--mm-border)] bg-[var(--mm-surface)] p-4 shadow-sm space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[var(--mm-text)]">{m.entity_name}</span>
                        <span className="rounded border border-[var(--mm-border)] bg-[var(--mm-bg)] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--mm-text-muted)]">
                          {m.scope}
                        </span>
                        <StatusBadge value={m.status} />
                      </div>
                      <div className="mt-1 text-xs text-[var(--mm-text-secondary)]">
                        <span className="text-[var(--mm-text-muted)]">{m.attribute}: </span>
                        {mode === "historical" ? (
                          <span className="font-semibold text-[var(--mm-text)]">{m.value}</span>
                        ) : (
                          <span className="font-semibold text-[var(--mm-cyan)]">{m.value}</span>
                        )}
                      </div>
                    </div>

                    <div className="text-right text-[11px] text-[var(--mm-text-muted)]">
                      <div>
                        Confidence:{" "}
                        <span className="font-mono font-semibold text-[var(--mm-text)]">
                          {m.confidence.toFixed(2)}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[10px]">
                        {mode === "current"
                          ? `Updated ${formatDateTime(m.updated_at)}`
                          : mode === "historical"
                          ? `Changed ${formatDateTime(m.valid_to || m.updated_at)}`
                          : `Created ${formatDateTime(m.created_at)}`}
                      </div>
                    </div>
                  </div>

                  {/* Historical lineage diff block */}
                  {mode === "historical" && (
                    <div className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-bg)] p-3 text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[var(--mm-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--mm-text-muted)] line-through">
                          Original: {m.value}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-[var(--mm-cyan)]" />
                        <span className="rounded bg-[var(--mm-cyan-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--mm-cyan)]">
                          Updated: {m.superseded_by_value || (m.superseded_by ? `Record ${m.superseded_by.slice(0, 8)}` : "Preserved version")}
                        </span>
                      </div>
                      {m.preservation_reason && (
                        <div className="text-[11px] text-[var(--mm-text-secondary)]">
                          <span className="font-semibold text-[var(--mm-text)]">Why preserved: </span>
                          {m.preservation_reason}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-[var(--mm-text-muted)]">
                        <Clock className="h-3 w-3" />
                        <span>
                          Valid window: {formatDateTime(m.valid_from || m.created_at)} &rarr;{" "}
                          {formatDateTime(m.valid_to || m.updated_at)}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Context + Source References */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--mm-text-muted)]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>Context:</span>
                      <span className="font-mono text-[var(--mm-text-secondary)]">
                        {Object.keys(m.context || {}).length
                          ? Object.entries(m.context)
                              .map(([k, v]) => `${k}=${v}`)
                              .join(", ")
                          : "global"}
                      </span>
                    </div>
                    <span>Language: {m.language}</span>
                  </div>

                  {m.sources.length > 0 && (
                    <div className="space-y-1.5 border-t border-[var(--mm-border)] pt-2">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--mm-text-muted)]">
                        Source Provenance ({m.sources.length})
                      </div>
                      {m.sources.map((s) => (
                        <div
                          key={s.source_id}
                          className="rounded-md border border-[var(--mm-border)] bg-[var(--mm-bg)] px-2.5 py-1.5 text-[11px] text-[var(--mm-text-secondary)]"
                        >
                          <span className="font-semibold text-[var(--mm-cyan)]">{s.source_type}</span>{" "}
                          <span className="font-mono text-[10px] text-[var(--mm-text-muted)]">
                            (rel {s.reliability_score.toFixed(2)})
                          </span>
                          : &ldquo;{s.supporting_text}&rdquo;
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--mm-border)] bg-[var(--mm-surface)] px-5 py-3 text-xs sm:px-6">
          <div className="text-[var(--mm-text-muted)]">
            {activeList.length > 0 ? (
              <>
                Showing{" "}
                <span className="font-mono font-semibold text-[var(--mm-text)]">
                  {pageStart + 1}–{Math.min(pageStart + pageSize, activeList.length)}
                </span>{" "}
                of <span className="font-mono font-semibold text-[var(--mm-text)]">{activeList.length}</span> record(s)
              </>
            ) : (
              <span>0 records</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--mm-border)] bg-[var(--mm-bg)] px-2.5 py-1 font-medium text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
            <span className="px-2 font-mono text-[11px] text-[var(--mm-text-muted)]">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--mm-border)] bg-[var(--mm-bg)] px-2.5 py-1 font-medium text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)] disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
