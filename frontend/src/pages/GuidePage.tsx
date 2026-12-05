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
import { StatusBadge } from "../components/StatusBadge";

const TAB_GUIDE = [
  {
    to: "/chat",
    title: "1. Assistant Chat",
    icon: MessageSquare,
    summary:
      "Have multi-room conversations in English, Hindi, or Hinglish, upload PDF/DOCX/TXT docs, or record voice. Greetings stay in chat history; durable facts enter the memory lifecycle engine.",
  },
  {
    to: "/memories",
    title: "2. Memory Explorer",
    icon: Database,
    summary:
      "Search, filter, and inspect structured memories (entity, attribute, value, context, validity dates) and click any row to inspect supporting sources.",
  },
  {
    to: "/conflicts",
    title: "3. Conflict Center",
    icon: AlertTriangle,
    summary:
      "Review contradictory or unverified claims side-by-side against established memories and resolve them via Keep Existing, Accept New (Supersede), Coexist, or Dismiss.",
  },
  {
    to: "/graph",
    title: "4. Memory Graph",
    icon: GitFork,
    summary:
      "Explore an interactive React Flow graph showing entities, current vs. historical facts, SUPERSEDES chains, COEXISTS_WITH links, conflicts, and source nodes.",
  },
  {
    to: "/timeline",
    title: "5. Timeline",
    icon: Clock,
    summary:
      "Audit chronological memory events (CREATED, SUPERSEDED, COEXISTED, MERGED, DISPUTED, RESOLVED) with previous and new state snapshots.",
  },
  {
    to: "/sources",
    title: "6. Source Explorer",
    icon: FileSearch,
    summary:
      "Inspect every original chat message, uploaded file, or audio transcript along with its reliability weight and retry failed extractions.",
  },
  {
    to: "/evaluation",
    title: "7. Eval & RAG Bench",
    icon: FlaskConical,
    summary:
      "Run the live 12-scenario synthetic benchmark and compare MemoryMesh directly against a Basic RAG vector baseline.",
  },
  {
    to: "/settings",
    title: "8. Settings & Privacy",
    icon: Settings,
    summary:
      "Configure preferred response language, auto-extraction, audio retention policy, or delete your account and all isolated memories.",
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
  const [providerInfo, setProviderInfo] = useState<{ groq_configured?: boolean; active_llm_provider?: string; embedding_backend?: string }>({});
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
        <div className="flex items-center gap-2 text-sky-400 text-xs font-semibold uppercase tracking-wider">
          <BookOpen className="h-4 w-4" />
          <span>New User Walkthrough &amp; Query Playground</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold text-white">How MemoryMesh Works &amp; What You Can Ask</h1>
        <p className="mt-1 text-sm text-slate-400">
          Follow this guide to see how every tab works, how answers are generated, and what structured responses MemoryMesh returns.
        </p>
      </div>

      {/* How Answers Are Generated */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-white">How MemoryMesh Answers Your Questions</h2>
          </div>
          <StatusBadge value={providerInfo.groq_configured ? "current" : "historical"} />
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          Active LLM Engine:{" "}
          <code className="rounded bg-slate-950 px-1.5 py-0.5 text-sky-300">
            {providerInfo.active_llm_provider || "loading..."}
          </code>{" "}
          &bull; Embedder:{" "}
          <code className="rounded bg-slate-950 px-1.5 py-0.5 text-indigo-300">
            {providerInfo.embedding_backend || "loading..."}
          </code>
        </p>
        <div className="grid gap-3 md:grid-cols-2 text-xs">
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 text-slate-300">
            <div className="font-semibold text-white mb-1">1. Grounded Retrieval (Never Invents Facts)</div>
            When you ask a question, MemoryMesh filters strictly by your authenticated <code className="text-sky-300">user_id</code>,
            separates <code className="text-emerald-300">current</code> vs. <code className="text-slate-400">historical</code> memories,
            enforces context isolation (e.g. <em>production</em> vs. <em>testing</em>), and checks for unresolved conflicts before answering.
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 text-slate-300">
            <div className="font-semibold text-white mb-1">2. Groq LLM vs. Deterministic Fallback</div>
            Without <code className="text-amber-300">GROQ_API_KEY</code> in <code className="text-slate-200">.env</code>, MemoryMesh uses its built-in multilingual rule engine (works out of the box for server/tech stacks, learning progress, preferences, Hindi/Hinglish). Adding <code className="text-amber-300">GROQ_API_KEY</code> enables full open-domain extraction via <code className="text-sky-300">openai/gpt-oss-120b</code> and voice transcription via <code className="text-sky-300">whisper-large-v3</code>.
          </div>
        </div>
      </div>

      {/* Tab-by-Tab Navigation */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-white">Navigation: What Each Tab Does</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {TAB_GUIDE.map(({ to, title, icon: Icon, summary }) => (
            <Link
              key={to}
              to={to}
              className="group rounded-xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-sky-500/40"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Icon className="h-4 w-4 text-sky-400" />
                  {title}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-sky-400" />
              </div>
              <p className="mt-2 text-xs text-slate-400 leading-relaxed">{summary}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* Interactive Try-It Playground */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Step A: Feed Sample Facts (Live Ingestion)</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Click these in order to watch CREATE &rarr; UPDATE &rarr; COEXIST &rarr; REVIEW happen in your own account.
            </p>
          </div>
          <div className="space-y-2">
            {SAMPLE_INGESTIONS.map((item) => (
              <button
                key={item.label}
                disabled={busy}
                onClick={() => runSampleIngest(item.content, item.source_type)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-left text-xs transition hover:border-sky-500/40 disabled:opacity-50"
              >
                <div>
                  <div className="font-semibold text-sky-300">{item.label}</div>
                  <div className="text-slate-300 mt-0.5">&ldquo;{item.content}&rdquo; ({item.source_type})</div>
                </div>
                <Play className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </button>
            ))}
          </div>
          {ingestLog && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              {ingestLog}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Step B: Test Queries &amp; Inspect Exact JSON Response</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Click any sample question or type your own to inspect the standardized <code className="text-sky-300">/api/v1/query</code> response.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_QUERIES.map((sq) => (
              <button
                key={sq.label}
                disabled={busy}
                onClick={() => runQuery(sq.query)}
                className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-[11px] text-slate-200 hover:border-sky-500/50 hover:text-sky-300"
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
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              placeholder="Ask anything about your stored memories..."
            />
            <button
              type="submit"
              disabled={busy}
              className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Query</span>
            </button>
          </form>

          {queryResult && (
            <div className="space-y-2.5 text-xs">
              <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <span className="font-semibold text-white">Answer ({queryResult.answer.language})</span>
                  <span className="text-[11px] text-sky-300">
                    status: <strong>{queryResult.retrieval_status}</strong> &bull; scope: <strong>{queryResult.temporal_scope}</strong> &bull; conf: {queryResult.answer.confidence}
                  </span>
                </div>
                <p className="text-slate-100">{queryResult.answer.text}</p>
              </div>
              <pre className="max-h-60 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 text-[11px] text-slate-300">
                {JSON.stringify(queryResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
