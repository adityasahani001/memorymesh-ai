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
      "Multi-room chat in English, Hindi, or Hinglish with PDF/DOCX/TXT upload and voice recording. Greetings stay in chat; durable facts enter the memory lifecycle.",
  },
  {
    to: "/memories",
    title: "2. Memory Explorer",
    icon: Database,
    summary:
      "Search, filter, and inspect structured facts (entity, attribute, value, context, validity interval) and view supporting source provenance.",
  },
  {
    to: "/conflicts",
    title: "3. Conflict Center",
    icon: AlertTriangle,
    summary:
      "Review contradictory or low-reliability claims side-by-side against established memories and resolve via Keep Existing, Accept New, Coexist, or Dismiss.",
  },
  {
    to: "/graph",
    title: "4. Memory Graph",
    icon: GitFork,
    summary:
      "Interactive React Flow graph of entities, current vs. historical memories, SUPERSEDES chains, COEXISTS_WITH links, conflicts, and sources.",
  },
  {
    to: "/timeline",
    title: "5. Timeline",
    icon: Clock,
    summary:
      "Chronological audit trail of CREATED, SUPERSEDED, COEXISTED, MERGED, DISPUTED, and RESOLVED transitions.",
  },
  {
    to: "/sources",
    title: "6. Source Explorer",
    icon: FileSearch,
    summary:
      "Inspect every raw message, document, and transcript with reliability scores and one-click retry for failed extractions.",
  },
  {
    to: "/evaluation",
    title: "7. Eval & RAG Bench",
    icon: FlaskConical,
    summary:
      "Execute the live 12-scenario synthetic benchmark and compare MemoryMesh directly against a Basic RAG vector baseline.",
  },
  {
    to: "/settings",
    title: "8. Settings & Privacy",
    icon: Settings,
    summary:
      "Configure preferred response language, auto-extraction, audio retention policy, or delete your account and all data.",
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
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <BookOpen className="h-3.5 w-3.5" />
          <span>Interactive Walkthrough &amp; Query Playground</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">How MemoryMesh Works &amp; What You Can Ask</h1>
        <p className="mt-1 text-sm text-slate-600">
          Explore every module, feed realistic conflicting facts, and inspect the versioned JSON response returned by{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-indigo-700">/api/v1/query</code>.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">Active Reasoning &amp; Embedding Engine</h2>
          </div>
          <StatusBadge value={providerInfo.groq_configured ? "current" : "historical"} />
        </div>
        <p className="text-xs text-slate-600">
          LLM Engine:{" "}
          <code className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-indigo-700">
            {providerInfo.active_llm_provider || "loading..."}
          </code>{" "}
          &bull; Embedder:{" "}
          <code className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-sky-700">
            {providerInfo.embedding_backend || "loading..."}
          </code>
        </p>
        <div className="grid gap-3 md:grid-cols-2 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-slate-600">
            <div className="font-bold text-slate-900 mb-1">1. Grounded Retrieval (Zero Hallucination)</div>
            Queries filter strictly by your <code className="text-indigo-700">user_id</code>, separate{" "}
            <code className="text-emerald-700">current</code> vs. <code className="text-slate-700">historical</code>{" "}
            records, enforce context isolation (<em>production</em> vs. <em>testing</em>), and surface unresolved conflicts.
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-slate-600">
            <div className="font-bold text-slate-900 mb-1">2. Groq LLM + Deterministic Fallback</div>
            With <code className="text-indigo-700">GROQ_API_KEY</code> set, MemoryMesh uses{" "}
            <code className="text-indigo-700">openai/gpt-oss-120b</code> and Whisper{" "}
            <code className="text-indigo-700">whisper-large-v3</code>. Without a key, the built-in multilingual rule
            engine handles structured facts and English/Hindi/Hinglish queries seamlessly.
          </div>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-bold text-slate-900">Navigation: What Each Tab Does</h2>
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {TAB_GUIDE.map(({ to, title, icon: Icon, summary }) => (
            <Link
              key={to}
              to={to}
              className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Icon className="h-4 w-4 text-indigo-600" />
                  {title}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
              </div>
              <p className="mt-2 text-xs text-slate-500 leading-relaxed">{summary}</p>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Step A: Feed Sample Facts (Live Ingestion)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click these in order to run CREATE &rarr; UPDATE &rarr; COEXIST &rarr; REVIEW on your account.
            </p>
          </div>
          <div className="space-y-2">
            {SAMPLE_INGESTIONS.map((item) => (
              <button
                key={item.label}
                disabled={busy}
                onClick={() => runSampleIngest(item.content, item.source_type)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs transition hover:border-indigo-300 hover:bg-indigo-50/40 disabled:opacity-50"
              >
                <div>
                  <div className="font-bold text-indigo-700">{item.label}</div>
                  <div className="text-slate-600 mt-0.5">
                    &ldquo;{item.content}&rdquo; ({item.source_type})
                  </div>
                </div>
                <Play className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </button>
            ))}
          </div>
          {ingestLog && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
              {ingestLog}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Step B: Test Queries &amp; Inspect Exact JSON</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any sample question or enter your own to inspect the full <code className="text-indigo-700">/api/v1/query</code> response.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_QUERIES.map((sq) => (
              <button
                key={sq.label}
                disabled={busy}
                onClick={() => runQuery(sq.query)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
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
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              placeholder="Ask anything about your stored memories..."
            />
            <button
              type="submit"
              disabled={busy}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Query</span>
            </button>
          </form>

          {queryResult && (
            <div className="space-y-2.5 text-xs">
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <span className="font-bold text-slate-900">Answer ({queryResult.answer.language})</span>
                  <span className="text-[11px] text-indigo-700">
                    status: <strong>{queryResult.retrieval_status}</strong> &bull; scope:{" "}
                    <strong>{queryResult.temporal_scope}</strong> &bull; conf: {queryResult.answer.confidence}
                  </span>
                </div>
                <p className="text-slate-800">{queryResult.answer.text}</p>
              </div>
              <pre className="max-h-60 overflow-auto rounded-xl border border-slate-200 bg-slate-900 p-3 text-[11px] text-slate-100">
                {JSON.stringify(queryResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
