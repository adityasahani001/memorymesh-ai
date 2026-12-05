import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Clock,
  Cpu,
  Database,
  FileSearch,
  FlaskConical,
  GitFork,
  MessageSquare,
  Play,
  Send,
  Settings,
} from "lucide-react";
import { api } from "../api/client";
import type { QueryResponse } from "../api/types";
import { InteractiveCard } from "../components/InteractiveCard";
import { MagneticButton } from "../components/MagneticButton";
import { StatusBadge } from "../components/StatusBadge";

const TAB_GUIDE = [
  {
    to: "/chat",
    title: "1. Assistant Chat",
    icon: MessageSquare,
    summary:
      "Multi-room chat in English, Hindi, or Hinglish with PDF/DOCX/TXT upload and real-time voice transcription.",
  },
  {
    to: "/memories",
    title: "2. Memory Explorer",
    icon: Database,
    summary:
      "Search, filter, and inspect structured facts, temporal validity windows, and version chains.",
  },
  {
    to: "/conflicts",
    title: "3. Conflict Center",
    icon: AlertTriangle,
    summary:
      "Review contradictory or unverified claims side-by-side and resolve without losing history.",
  },
  {
    to: "/graph",
    title: "4. Memory Graph",
    icon: GitFork,
    summary:
      "Interactive React Flow graph showing entities, memories, SUPERSEDES chains, conflicts, and sources.",
  },
  {
    to: "/timeline",
    title: "5. Timeline",
    icon: Clock,
    summary: "Chronological audit trail of CREATED, SUPERSEDED, COEXISTED, MERGED, and RESOLVED events.",
  },
  {
    to: "/sources",
    title: "6. Source Explorer",
    icon: FileSearch,
    summary: "Inspect original messages, uploaded documents, voice transcripts, and reliability scores.",
  },
  {
    to: "/evaluation",
    title: "7. Eval & RAG Bench",
    icon: FlaskConical,
    summary: "Run the 12-scenario synthetic benchmark and compare MemoryMesh against Basic RAG.",
  },
  {
    to: "/settings",
    title: "8. Settings & Privacy",
    icon: Settings,
    summary: "Configure language, audio retention privacy, and account deletion.",
  },
];

const SAMPLE_INGESTIONS = [
  {
    label: "Step 1: Initial Production Fact (CREATE)",
    content: "Server A uses Python 3.10 in production.",
    source_type: "official_report",
  },
  {
    label: "Step 2: Verified Migration (UPDATE -> 3.10 becomes historical)",
    content: "On 2026-12-03, Server A was migrated to Python 3.12 in production.",
    source_type: "official_report",
  },
  {
    label: "Step 3: Context Variant (COEXIST)",
    content: "Server A testing environment uses Python 3.10.",
    source_type: "official_report",
  },
  {
    label: "Step 4: Unreliable Rumor (REVIEW -> Conflict Center)",
    content: "Server A uses Python 3.10 in production.",
    source_type: "unverified_message",
  },
];

const SAMPLE_QUERIES = [
  { label: "Current Production State", query: "What Python version is currently running in production on Server A?" },
  { label: "Historical State", query: "Which Python version did Server A use previously in production?" },
  { label: "Context Separation", query: "What Python version is Server A using in testing?" },
  { label: "Cross-Language (Hinglish)", query: "Abhi production mein kaunsa Python version hai?" },
  { label: "Unresolved Conflicts", query: "What conflicts are unresolved?" },
  { label: "All Known Facts", query: "What do you currently know about me?" },
];

export const GuidePage: React.FC = () => {
  const [providerInfo, setProviderInfo] = useState<{
    groq_configured?: boolean;
    active_llm_provider?: string;
    embedding_backend?: string;
  }>({});
  const [queryText, setQueryText] = useState(SAMPLE_QUERIES[0].query);
  const [queryResult, setQueryResult] = useState<QueryResponse | null>(null);
  const [ingestLog, setIngestLog] = useState<string>("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.dashboardStats().then((s) => setProviderInfo(s as Record<string, unknown>));
  }, []);

  const runSampleIngest = async (content: string, source_type: string) => {
    setBusy(true);
    setIngestLog("");
    try {
      const res = await api.ingestMemory({ content, source_type });
      const decs = (res.decisions as Array<Record<string, unknown>>) || [];
      setIngestLog(
        decs.length
          ? decs.map((d) => `${d.decision}: ${d.entity}.${d.attribute} = ${d.value} (${d.reason})`).join(" | ")
          : `Processed (${res.processing_status})`
      );
    } finally {
      setBusy(false);
    }
  };

  const runQuery = async (q: string) => {
    setBusy(true);
    setQueryText(q);
    try {
      const res = await api.queryMemories({ query: q });
      setQueryResult(res);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] px-3 py-1 text-xs font-semibold text-[var(--mm-cyan)]">
          <BookOpen className="h-3.5 w-3.5" />
          <span>Interactive Guide &amp; Query Lab</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-[var(--mm-text)]">
          How MemoryMesh Works &amp; What You Can Ask
        </h1>
        <p className="mt-1 text-sm text-[var(--mm-text-muted)]">
          Explore every capability, step through conflict-aware ingestion, and inspect the live{" "}
          <code className="rounded bg-[var(--mm-surface-muted)] px-1.5 py-0.5 text-xs text-[var(--mm-cyan)]">
            /api/v1/query
          </code>{" "}
          JSON contract.
        </p>
      </div>

      <InteractiveCard className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[var(--mm-cyan)]" />
            <h2 className="text-sm font-bold text-[var(--mm-text)]">Active Reasoning &amp; Embedding Engine</h2>
          </div>
          <StatusBadge value={providerInfo.groq_configured ? "current" : "historical"} />
        </div>
        <p className="text-xs text-[var(--mm-text-secondary)]">
          LLM Engine:{" "}
          <code className="rounded bg-[var(--mm-surface-muted)] px-2 py-0.5 font-semibold text-[var(--mm-cyan)]">
            {providerInfo.active_llm_provider || "loading..."}
          </code>{" "}
          &bull; Embedder:{" "}
          <code className="rounded bg-[var(--mm-surface-muted)] px-2 py-0.5 font-semibold text-[var(--mm-violet)]">
            {providerInfo.embedding_backend || "loading..."}
          </code>
        </p>
      </InteractiveCard>

      <div>
        <h2 className="mb-3 text-sm font-bold text-[var(--mm-text)]">Platform Modules</h2>
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {TAB_GUIDE.map(({ to, title, icon: Icon, summary }) => (
            <Link key={to} to={to} className="block">
              <InteractiveCard className="group h-full p-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-bold text-[var(--mm-text)]">
                    <Icon className="h-4 w-4 text-[var(--mm-cyan)]" />
                    {title}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--mm-text-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--mm-cyan)]" />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--mm-text-muted)]">{summary}</p>
              </InteractiveCard>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <InteractiveCard className="p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-[var(--mm-text)]">Step A: Feed Sample Facts (Live Ingestion)</h2>
            <p className="mt-0.5 text-xs text-[var(--mm-text-muted)]">
              Click these in order to trigger CREATE &rarr; UPDATE &rarr; COEXIST &rarr; REVIEW.
            </p>
          </div>
          <div className="space-y-2">
            {SAMPLE_INGESTIONS.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={busy}
                onClick={() => runSampleIngest(item.content, item.source_type)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-3.5 py-2.5 text-left text-xs transition hover:border-[var(--mm-border-strong)] disabled:opacity-50"
              >
                <div>
                  <div className="font-bold text-[var(--mm-cyan)]">{item.label}</div>
                  <div className="mt-0.5 text-[var(--mm-text-secondary)]">
                    &ldquo;{item.content}&rdquo; ({item.source_type})
                  </div>
                </div>
                <Play className="h-3.5 w-3.5 shrink-0 text-[var(--mm-text-muted)]" />
              </button>
            ))}
          </div>
          {ingestLog && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-400">
              {ingestLog}
            </div>
          )}
        </InteractiveCard>

        <InteractiveCard className="p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-[var(--mm-text)]">Step B: Query Lab &amp; JSON Inspector</h2>
            <p className="mt-0.5 text-xs text-[var(--mm-text-muted)]">
              Test English or Hinglish queries and inspect the full standardized response.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_QUERIES.map((sq) => (
              <button
                key={sq.label}
                type="button"
                disabled={busy}
                onClick={() => runQuery(sq.query)}
                className="rounded-full border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-3 py-1 text-[11px] font-medium text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-cyan)]"
              >
                {sq.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (queryText.trim()) runQuery(queryText.trim());
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              className="flex-1 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-3 py-2 text-xs text-[var(--mm-text)] focus:border-[var(--mm-cyan)] focus:outline-none"
              placeholder="Ask anything about your stored memories..."
            />
            <MagneticButton type="submit" disabled={busy} className="px-3.5 py-2 text-xs">
              <Send className="h-3.5 w-3.5" />
              <span>Query</span>
            </MagneticButton>
          </form>

          {queryResult && (
            <div className="space-y-2.5 text-xs">
              <div className="rounded-xl border border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] p-3.5">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[var(--mm-text)]">
                    Answer ({queryResult.answer.language})
                  </span>
                  <span className="text-[11px] text-[var(--mm-cyan)]">
                    status: <strong>{queryResult.retrieval_status}</strong> &bull; scope:{" "}
                    <strong>{queryResult.temporal_scope}</strong> &bull; conf:{" "}
                    {queryResult.answer.confidence}
                  </span>
                </div>
                <p className="text-[var(--mm-text)]">{queryResult.answer.text}</p>
              </div>
              <pre className="max-h-60 overflow-auto rounded-xl border border-[var(--mm-border)] bg-[var(--mm-bg)] p-3 text-[11px] text-[var(--mm-text-secondary)]">
                {JSON.stringify(queryResult, null, 2)}
              </pre>
            </div>
          )}
        </InteractiveCard>
      </div>
    </div>
  );
};
