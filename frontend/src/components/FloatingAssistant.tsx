import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Brain, Maximize2, Minimize2, Send, Sparkles, X } from "lucide-react";
import { api } from "../api/client";
import { AudioRecorder } from "./AudioRecorder";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { Tooltip } from "./Tooltip";

interface QuickMsg {
  id: string;
  sender: "user" | "assistant";
  text: string;
  meta?: string;
}

const SUGGESTIONS = [
  "How many unresolved conflicts do I have?",
  "What changed in my recent memories?",
  "Explain how MemoryMesh resolves conflicting facts.",
];

export const FloatingAssistant: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);
  const [unresolvedCount, setUnresolvedCount] = useState(0);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<QuickMsg[]>([
    {
      id: "welcome",
      sender: "assistant",
      text: "Hello! I am your MemoryMesh Assistant. Ask about your stored facts, recent changes, or unresolved conflicts.",
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let mounted = true;
    api
      .dashboardStats()
      .then((s) => {
        if (mounted) setUnresolvedCount(Number(s.unresolved_conflicts || 0));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open]);

  const askAssistant = async (rawText: string) => {
    const q = rawText.trim();
    if (!q || busy) return;
    setInput("");
    const userMsg: QuickMsg = { id: `u-${Date.now()}`, sender: "user", text: q };
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);

    try {
      const lower = q.toLowerCase();
      if (lower.includes("how memorymesh resolves") || lower.includes("resolve conflicting")) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            sender: "assistant",
            text:
              "MemoryMesh never assumes the newest statement is automatically correct. When a fact arrives, the engine matches entity + attribute + context + multilingual embeddings:\n" +
              "- **Different context** (e.g., `production` vs `testing`) → **COEXIST**\n" +
              "- **Verified temporal migration** → **UPDATE** (old value becomes `historical` with `SUPERSEDES`)\n" +
              "- **Duplicate** → **MERGE** corroborating source evidence\n" +
              "- **Low-reliability or ambiguous contradiction** → **REVIEW** in Conflict Center",
            meta: "Architecture grounded",
          },
        ]);
        return;
      }

      if (lower.includes("how many unresolved conflict") || lower.includes("recent memories") || lower.includes("what changed")) {
        const stats = await api.dashboardStats();
        const conflicts = Number(stats.unresolved_conflicts || 0);
        setUnresolvedCount(conflicts);
        if (lower.includes("how many unresolved conflict")) {
          setMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              sender: "assistant",
              text:
                conflicts > 0
                  ? `You currently have **${conflicts}** unresolved conflict(s). Open **Conflict Center** to inspect the evidence and resolve them.`
                  : "You currently have **0** unresolved conflicts in your memory workspace.",
              meta: `Live telemetry • ${conflicts} unresolved`,
            },
          ]);
          return;
        }
        const events = (stats.recent_activity as Array<Record<string, string>>) || [];
        if (events.length > 0) {
          const summary = events
            .slice(0, 4)
            .map((e) => `- **${e.event_type}**: ${e.entity_name}.${e.attribute} = ${e.value}`)
            .join("\n");
          setMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              sender: "assistant",
              text: `Your recent memory lifecycle activity (${events.length} latest events):\n${summary}`,
              meta: `Grounded in ${events.length} MemoryEvent record(s)`,
            },
          ]);
          return;
        }
      }

      const qr = await api.queryMemories({ query: q });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: "assistant",
          text: qr.answer.text,
          meta: `${qr.retrieval_status} • ${qr.memories.length} current • ${qr.historical_memories.length} historical`,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: "assistant",
          text: err instanceof Error ? err.message : "Unable to reach MemoryMesh engine.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <section
          aria-label="Floating MemoryMesh Assistant"
          className="mm-card mm-page-enter flex h-[480px] w-[min(92vw,390px)] flex-col overflow-hidden rounded-2xl shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-[var(--mm-border)] bg-[var(--mm-bg-secondary)] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--mm-cyan)] text-white shadow-sm">
                <Brain className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-[var(--mm-text)]">MemoryMesh Copilot</div>
                <div className="text-[10px] text-[var(--mm-cyan)]">Isolated user memory scope</div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate("/chat");
                }}
                title="Expand to full Assistant Chat"
                aria-label="Expand to full Assistant Chat"
                className="rounded-lg p-1.5 text-[var(--mm-text-muted)] hover:bg-[var(--mm-surface-elevated)] hover:text-[var(--mm-cyan)]"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Minimize assistant"
                className="rounded-lg p-1.5 text-[var(--mm-text-muted)] hover:bg-[var(--mm-surface-elevated)] hover:text-[var(--mm-text)]"
              >
                <Minimize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="rounded-lg p-1.5 text-[var(--mm-text-muted)] hover:bg-[var(--mm-surface-elevated)] hover:text-rose-400"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--mm-bg)] p-3.5">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-xs ${
                    m.sender === "user"
                      ? "bg-[var(--mm-cyan)] text-white"
                      : "border border-[var(--mm-border)] bg-[var(--mm-surface)] text-[var(--mm-text)]"
                  }`}
                >
                  <MarkdownRenderer content={m.text} />
                  {m.meta && (
                    <div className="mt-1.5 text-[10px] text-[var(--mm-text-muted)]">{m.meta}</div>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="text-[11px] text-[var(--mm-cyan)] animate-pulse">
                Querying memory graph &amp; provenance...
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-[var(--mm-border)] bg-[var(--mm-bg-secondary)] px-3 py-2">
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={busy}
                  onClick={() => askAssistant(s)}
                  className="shrink-0 rounded-full border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1 text-[10px] font-medium text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-cyan)]"
                >
                  {s}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                askAssistant(input);
              }}
              className="flex items-center gap-1.5"
            >
              <AudioRecorder
                compact
                disabled={busy}
                onTranscribed={(txt) => setInput((prev) => (prev ? `${prev} ${txt}` : txt))}
              />
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask your memory..."
                className="min-w-0 flex-1 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3 py-2 text-xs text-[var(--mm-text)] focus:border-[var(--mm-cyan)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send query"
                className="mm-btn-primary rounded-xl p-2 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </section>
      )}

      <Tooltip content="Ask MemoryMesh Copilot">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Toggle MemoryMesh Assistant"
          className="mm-fab-breath relative flex h-12 w-12 items-center justify-center rounded-full bg-[var(--mm-cyan)] text-white transition hover:bg-[#36596E] active:scale-95"
        >
          {open ? <X className="h-5 w-5 text-white" /> : <Sparkles className="h-5 w-5 text-white" />}
          {!open && unresolvedCount > 0 && (
            <span
              style={{ backgroundColor: "var(--mm-rose)" }}
              className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[var(--mm-bg)] px-1 text-[10px] font-bold text-white"
            >
              {unresolvedCount}
            </span>
          )}
        </button>
      </Tooltip>
    </div>
  );
};
