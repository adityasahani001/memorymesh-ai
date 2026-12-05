import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Check,
  Copy,
  Edit3,
  Loader2,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../api/client";
import type { Conversation, Message, QueryResponse } from "../api/types";
import { AudioRecorder } from "../components/AudioRecorder";
import { MagneticButton } from "../components/MagneticButton";
import { MarkdownRenderer } from "../components/MarkdownRenderer";
import { StatusBadge } from "../components/StatusBadge";

interface TurnIntelligence {
  decisions: Array<Record<string, unknown>>;
  queryResponse: QueryResponse;
}

export const ChatPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [convSearch, setConvSearch] = useState("");
  const [activeId, setActiveId] = useState<string | null>(searchParams.get("room"));
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [input, setInput] = useState("");
  const [sourceType, setSourceType] = useState("chat");
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState("");
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [pendingAttachment, setPendingAttachment] = useState<File | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [streamedText, setStreamedText] = useState("");

  // Collapsible right intelligence panel (persisted per message id in localStorage)
  const [showContextPanel, setShowContextPanel] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1280 : true
  );
  const [turnIntelMap, setTurnIntelMap] = useState<Record<string, TurnIntelligence>>(() => {
    try {
      const saved = localStorage.getItem("memorymesh_chat_intel");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [selectedIntelMsgId, setSelectedIntelMsgId] = useState<string | null>(null);
  const [loadingIntel, setLoadingIntel] = useState(false);

  useEffect(() => {
    try {
      const entries = Object.entries(turnIntelMap).slice(-40);
      localStorage.setItem("memorymesh_chat_intel", JSON.stringify(Object.fromEntries(entries)));
    } catch {
      // ignore quota errors
    }
  }, [turnIntelMap]);

  useEffect(() => {
    if (messages.length === 0) return;
    setSelectedIntelMsgId((prev) => {
      if (prev && messages.some((m) => m.id === prev)) return prev;
      for (let i = messages.length - 1; i >= 0; i--) {
        if (messages[i].sender === "assistant" && turnIntelMap[messages[i].id]) {
          return messages[i].id;
        }
      }
      return null;
    });
  }, [messages, turnIntelMap]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const loadConversations = async (selectFirst = false) => {
    const list = await api.listConversations();
    setConversations(list);
    const paramRoom = searchParams.get("room");
    if (paramRoom && list.some((c) => c.id === paramRoom)) {
      setActiveId(paramRoom);
    } else if (selectFirst && list.length > 0 && !activeId) {
      setActiveId(list[0].id);
    }
  };

  useEffect(() => {
    loadConversations(true);
  }, []);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    setSearchParams({ room: activeId }, { replace: true });
    let cancelled = false;
    setLoadingMsgs(true);
    api
      .listMessages(activeId)
      .then((rows) => {
        if (!cancelled) setMessages(rows);
      })
      .catch((err) => {
        if (!cancelled) setErrorBanner(err instanceof Error ? err.message : "Failed to load messages.");
      })
      .finally(() => {
        if (!cancelled) setLoadingMsgs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamedText]);

  // Subtle progressive reveal for freshly received assistant message
  useEffect(() => {
    if (!streamingMsgId) return;
    const msg = messages.find((m) => m.id === streamingMsgId);
    if (!msg) return;
    const full = msg.content;
    let idx = 0;
    const step = Math.max(4, Math.ceil(full.length / 26));
    const timer = window.setInterval(() => {
      idx = Math.min(full.length, idx + step);
      setStreamedText(full.slice(0, idx));
      if (idx >= full.length) {
        window.clearInterval(timer);
        setStreamingMsgId(null);
      }
    }, 18);
    return () => window.clearInterval(timer);
  }, [streamingMsgId, messages]);

  const filteredConversations = useMemo(() => {
    const q = convSearch.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.last_message_preview || "").toLowerCase().includes(q)
    );
  }, [conversations, convSearch]);

  const activeIntel = selectedIntelMsgId ? turnIntelMap[selectedIntelMsgId] : null;

  const handleNewChat = async () => {
    const created = await api.createConversation("New Conversation");
    setConversations((prev) => [created, ...prev]);
    setActiveId(created.id);
    setMessages([]);
    setSelectedIntelMsgId(null);
    setErrorBanner("");
  };

  const handleRename = async (conv: Conversation) => {
    const next = window.prompt("Rename conversation:", conv.title);
    if (!next || !next.trim()) return;
    const updated = await api.renameConversation(conv.id, next.trim());
    setConversations((prev) => prev.map((c) => (c.id === conv.id ? updated : c)));
  };

  const confirmDelete = async () => {
    if (!deleteConfirmId) return;
    const id = deleteConfirmId;
    setDeleteConfirmId(null);
    await api.deleteConversation(id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) {
      setActiveId(null);
      setMessages([]);
    }
  };

  const submitPrompt = async (promptText: string, extractMemories = true) => {
    const trimmed = promptText.trim();
    if (!trimmed && !pendingAttachment) return;
    setSending(true);
    setErrorBanner("");
    setLastFailedPrompt(null);

    try {
      let targetConvId = activeId;
      if (!targetConvId) {
        const created = await api.createConversation("New Conversation");
        setConversations((prev) => [created, ...prev]);
        setActiveId(created.id);
        targetConvId = created.id;
      }

      if (pendingAttachment) {
        const uploadRes = await api.uploadFile(pendingAttachment, "document", targetConvId);
        const decs =
          ((uploadRes.ingest_result as Record<string, unknown>)?.decisions as Array<Record<string, unknown>>) ||
          [];
        setPendingAttachment(null);
        if (!trimmed) {
          setMessages((prev) => [
            ...prev,
            {
              id: `doc-${Date.now()}`,
              conversation_id: targetConvId!,
              sender: "assistant",
              content: `Processed attachment **${uploadRes.file_name}**: ${decs.length} memory lifecycle decision(s) executed.`,
              language: "en",
              message_type: "text",
              source_id: null,
              attachment_id: String(uploadRes.attachment_id || ""),
              processing_status: "completed",
              created_at: new Date().toISOString(),
            },
          ]);
          setSending(false);
          return;
        }
      }

      const res = await api.sendMessage(targetConvId, {
        content: trimmed,
        source_type: sourceType,
        extract_memories: extractMemories,
      });

      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
      setStreamedText("");
      setStreamingMsgId(res.assistant_message.id);
      setTurnIntelMap((prev) => ({
        ...prev,
        [res.assistant_message.id]: {
          decisions: res.extracted_decisions || [],
          queryResponse: res.query_response,
        },
      }));
      setSelectedIntelMsgId(res.assistant_message.id);
      setInput("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      await loadConversations(false);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to send message.");
      setLastFailedPrompt(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleRegenerate = async (assistantIndex: number) => {
    // Find nearest preceding user message
    for (let i = assistantIndex - 1; i >= 0; i--) {
      if (messages[i].sender === "user") {
        await submitPrompt(messages[i].content, false);
        break;
      }
    }
  };

  const handleEditAndResend = (text: string) => {
    setInput(text);
    textareaRef.current?.focus();
  };

  return (
    <div className="relative flex h-[calc(100vh-7rem)] flex-col gap-4 lg:flex-row">
      {/* LEFT: Conversation Sidebar */}
      <aside
        aria-label="Conversation rooms"
        className="mm-card flex w-full shrink-0 flex-col rounded-2xl p-3.5 lg:w-72"
      >
        <MagneticButton onClick={handleNewChat} className="mb-3 w-full py-2.5 text-xs">
          <Plus className="h-4 w-4" />
          <span>New Chat Room</span>
        </MagneticButton>

        <div className="relative mb-3">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--mm-text-muted)]" />
          <input
            type="text"
            value={convSearch}
            onChange={(e) => setConvSearch(e.target.value)}
            placeholder="Search rooms..."
            aria-label="Search conversations"
            className="w-full rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] py-1.5 pl-8 pr-3 text-xs text-[var(--mm-text)] focus:border-[var(--mm-cyan)] focus:outline-none"
          />
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto pr-0.5">
          {filteredConversations.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--mm-text-muted)]">
              No matching chat rooms.
            </p>
          ) : (
            filteredConversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => setActiveId(conv.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && setActiveId(conv.id)}
                className={`group flex cursor-pointer items-start justify-between rounded-xl border px-3 py-2.5 text-xs transition ${
                  activeId === conv.id
                    ? "border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] text-[var(--mm-text)]"
                    : "border-transparent bg-[var(--mm-surface-muted)] text-[var(--mm-text-secondary)] hover:border-[var(--mm-border)]"
                }`}
              >
                <div className="min-w-0 flex-1 pr-2">
                  <div className="truncate font-semibold">{conv.title}</div>
                  {conv.last_message_preview && (
                    <div className="mt-0.5 truncate text-[11px] text-[var(--mm-text-muted)]">
                      {conv.last_message_preview}
                    </div>
                  )}
                  <div className="mt-1 text-[10px] text-[var(--mm-text-muted)]">
                    {conv.message_count} msg &bull; {new Date(conv.updated_at).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={(ev) => { ev.stopPropagation(); handleRename(conv); }}
                    className="rounded p-1 text-[var(--mm-text-muted)] hover:text-[var(--mm-cyan)]"
                    aria-label={`Rename ${conv.title}`}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(ev) => { ev.stopPropagation(); setDeleteConfirmId(conv.id); }}
                    className="rounded p-1 text-[var(--mm-text-muted)] hover:text-rose-400"
                    aria-label={`Delete ${conv.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* CENTER: Main Conversation Interface */}
      <section className="mm-card flex flex-1 flex-col overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--mm-border)] bg-[var(--mm-bg-secondary)] px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-[var(--mm-text)]">
              {conversations.find((c) => c.id === activeId)?.title || "Personal Memory Assistant"}
            </h2>
            <p className="text-[11px] text-[var(--mm-text-muted)]">
              Chat history is isolated from long-term extracted memory
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Source reliability level"
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value)}
              className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--mm-text-secondary)]"
            >
              <option value="chat">Standard Chat (0.75)</option>
              <option value="official_report">Official Report (0.95)</option>
              <option value="unverified_message">Unverified Message (0.40)</option>
            </select>

            <button
              type="button"
              onClick={() => setShowContextPanel((v) => !v)}
              aria-label="Toggle intelligence panel"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-cyan)]"
            >
              {showContextPanel ? (
                <PanelRightClose className="h-3.5 w-3.5" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5" />
              )}
              <span>Evidence</span>
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto bg-[var(--mm-bg)] p-4 sm:p-5">
          {loadingMsgs ? (
            <div className="space-y-3 animate-pulse">
              <div className="ml-auto h-12 w-1/2 rounded-2xl bg-[var(--mm-surface)]" />
              <div className="h-20 w-2/3 rounded-2xl bg-[var(--mm-surface)]" />
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-[var(--mm-border)] bg-[var(--mm-surface)] p-6 text-center space-y-3">
              <h3 className="text-sm font-bold text-[var(--mm-text)]">
                Start a Conflict-Aware Conversation
              </h3>
              <p className="text-xs text-[var(--mm-text-muted)]">
                Try feeding updates, context variants, or Hinglish questions — click any starter below:
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {[
                  "Server A uses Python 3.10 in production.",
                  "On 2026-12-03, Server A was migrated to Python 3.12 in production.",
                  "Server A testing environment uses Python 3.10.",
                  "Abhi production mein kaunsa Python version hai?",
                  "Which version did Server A use previously?",
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setInput(sample)}
                    className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--mm-cyan)] hover:border-[var(--mm-border-strong)]"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, idx) => {
              const isUser = m.sender === "user";
              const displayContent =
                m.id === streamingMsgId ? streamedText : m.content;
              const intel = turnIntelMap[m.id];

              return (
                <div
                  key={m.id}
                  className={`group flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      isUser
                        ? "bg-gradient-to-br from-cyan-500/90 to-violet-600/90 text-white shadow-sm"
                        : "border border-[var(--mm-border)] bg-[var(--mm-surface)] text-[var(--mm-text)]"
                    }`}
                  >
                    {isUser ? (
                      <div className="whitespace-pre-wrap text-sm">{displayContent}</div>
                    ) : (
                      <MarkdownRenderer content={displayContent} />
                    )}

                    <div
                      className={`mt-2 flex flex-wrap items-center justify-between gap-3 text-[10px] ${
                        isUser ? "text-white/80" : "text-[var(--mm-text-muted)]"
                      }`}
                    >
                      <span>
                        {m.language} &bull; {new Date(m.created_at).toLocaleTimeString()}
                      </span>

                      <div className="flex items-center gap-1.5 opacity-80 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => handleCopy(m.id, m.content)}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-black/15"
                          title="Copy message"
                        >
                          {copiedId === m.id ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>

                        {isUser ? (
                          <button
                            type="button"
                            onClick={() => handleEditAndResend(m.content)}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-black/15"
                            title="Edit & resend"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRegenerate(idx)}
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-black/15"
                              title="Regenerate response"
                            >
                              <RotateCcw className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setShowContextPanel(true);
                                setSelectedIntelMsgId(m.id);
                                if (!intel) {
                                  const prevUser = messages.slice(0, idx).reverse().find((pm) => pm.sender === "user");
                                  if (prevUser) {
                                    setLoadingIntel(true);
                                    try {
                                      const qr = await api.queryMemories({ query: prevUser.content });
                                      setTurnIntelMap((prev) => ({
                                        ...prev,
                                        [m.id]: { decisions: [], queryResponse: qr },
                                      }));
                                    } finally {
                                      setLoadingIntel(false);
                                    }
                                  }
                                }
                              }}
                              className="rounded-md border border-[var(--mm-border)] bg-[var(--mm-cyan-soft)] px-1.5 py-0.5 font-semibold text-[var(--mm-cyan)]"
                            >
                              {intel ? "Inspect Evidence" : "Fetch Evidence"}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-4 py-2.5 text-xs text-[var(--mm-cyan)] w-fit">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Processing through MemoryMesh ingestion &amp; conflict engine...</span>
            </div>
          )}

          {errorBanner && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-400">
              <span>{errorBanner}</span>
              {lastFailedPrompt && (
                <button
                  type="button"
                  onClick={() => submitPrompt(lastFailedPrompt)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-2.5 py-1 font-semibold hover:bg-rose-500/20"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitPrompt(input);
          }}
          className="border-t border-[var(--mm-border)] bg-[var(--mm-bg-secondary)] p-3.5 space-y-2"
        >
          {pendingAttachment && (
            <div className="flex items-center justify-between rounded-xl border border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] px-3 py-1.5 text-xs text-[var(--mm-cyan)]">
              <span className="truncate font-medium">
                Attachment ready: {pendingAttachment.name} (
                {Math.round(pendingAttachment.size / 1024)} KB)
              </span>
              <button
                type="button"
                onClick={() => setPendingAttachment(null)}
                aria-label="Remove attachment"
                className="ml-2 rounded p-0.5 hover:bg-black/15"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,.json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setPendingAttachment(file);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={sending}
              title="Attach PDF, DOCX, TXT, or JSON"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-cyan)]"
            >
              <Paperclip className="h-3.5 w-3.5" />
              <span>Doc</span>
            </button>

            <AudioRecorder
              conversationId={activeId || undefined}
              disabled={sending}
              onTranscribed={(transcript) => {
                setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
                textareaRef.current?.focus();
              }}
            />

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = `${Math.min(140, e.target.scrollHeight)}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submitPrompt(input);
                }
              }}
              placeholder="Message MemoryMesh (Enter to send, Shift+Enter for newline)..."
              className="min-w-[200px] flex-1 resize-none rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3.5 py-2 text-sm text-[var(--mm-text)] focus:border-[var(--mm-cyan)] focus:outline-none"
            />

            <MagneticButton
              type="submit"
              disabled={sending || (!input.trim() && !pendingAttachment)}
              className="px-4 py-2 text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{sending ? "..." : "Send"}</span>
            </MagneticButton>
          </div>
        </form>
      </section>

      {/* RIGHT: Collapsible Response Intelligence Panel */}
      {showContextPanel && (
        <aside
          aria-label="Response evidence and memory intelligence"
          className="mm-card fixed inset-y-4 right-4 z-40 flex w-[min(92vw,340px)] shrink-0 flex-col overflow-hidden rounded-2xl shadow-2xl xl:static xl:z-auto xl:w-80 xl:shadow-none"
        >
          <div className="flex items-center justify-between border-b border-[var(--mm-border)] bg-[var(--mm-bg-secondary)] px-4 py-3">
            <span className="text-xs font-bold text-[var(--mm-text)]">Response Intelligence</span>
            <button
              type="button"
              onClick={() => setShowContextPanel(false)}
              aria-label="Close evidence panel"
              className="text-[var(--mm-text-muted)] hover:text-[var(--mm-text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
            {loadingIntel ? (
              <div className="flex items-center gap-2 text-[var(--mm-cyan)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Retrieving memory provenance...</span>
              </div>
            ) : !activeIntel ? (
              <p className="text-[var(--mm-text-muted)]">
                Send a message or click <strong>Inspect Evidence</strong> on an assistant turn to view referenced memories, historical context, conflicts, and sources.
              </p>
            ) : (
              <>
                <div className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] p-3 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[var(--mm-text-muted)]">Retrieval Status</span>
                    <strong className="text-[var(--mm-cyan)]">
                      {activeIntel.queryResponse.retrieval_status}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--mm-text-muted)]">Temporal Scope</span>
                    <span className="font-mono text-[var(--mm-text)]">
                      {activeIntel.queryResponse.temporal_scope}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--mm-text-muted)]">Confidence</span>
                    <span className="font-mono text-[var(--mm-text)]">
                      {activeIntel.queryResponse.answer.confidence.toFixed(2)}
                    </span>
                  </div>
                </div>

                {activeIntel.decisions.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="font-bold text-[var(--mm-text)]">Lifecycle Decisions</div>
                    {activeIntel.decisions.map((d, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] p-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <StatusBadge value={String(d.decision)} />
                          <span className="font-semibold text-[var(--mm-text)]">
                            {String(d.entity)}.{String(d.attribute)}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-[var(--mm-text-muted)]">
                          Value: {String(d.value)} &bull; {String(d.reason)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="font-bold text-[var(--mm-text)]">
                    Current Memories ({activeIntel.queryResponse.memories.length})
                  </div>
                  {activeIntel.queryResponse.memories.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] p-2.5"
                    >
                      <div className="font-semibold text-[var(--mm-cyan)]">
                        {m.entity_name}.{m.attribute} = {m.value}
                      </div>
                      <div className="mt-0.5 text-[10px] text-[var(--mm-text-muted)]">
                        scope: {m.scope} &bull; context: {JSON.stringify(m.context)}
                      </div>
                    </div>
                  ))}
                </div>

                {activeIntel.queryResponse.historical_memories.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="font-bold text-[var(--mm-text)]">
                      Historical Preserved ({activeIntel.queryResponse.historical_memories.length})
                    </div>
                    {activeIntel.queryResponse.historical_memories.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] p-2.5"
                      >
                        <div className="font-semibold text-[var(--mm-text-secondary)]">
                          {m.entity_name}.{m.attribute} = {m.value}
                        </div>
                        <div className="mt-0.5 text-[10px] text-[var(--mm-text-muted)]">
                          status: {m.status}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeIntel.queryResponse.conflicts.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="font-bold text-rose-400">
                      Detected Conflicts ({activeIntel.queryResponse.conflicts.length})
                    </div>
                    {activeIntel.queryResponse.conflicts.map((c, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-[11px] text-rose-300"
                      >
                        {String(c.conflict_type)}: {String(c.reason)}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <div className="mm-card mm-page-enter w-full max-w-sm rounded-2xl p-6">
            <h3 className="text-base font-bold text-[var(--mm-text)]">Delete Conversation?</h3>
            <p className="mt-2 text-xs text-[var(--mm-text-muted)]">
              This permanently removes this chat room&apos;s message history. Extracted long-term memories remain safely preserved in Memory Explorer.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="rounded-xl border border-[var(--mm-border)] px-3.5 py-2 text-xs font-medium text-[var(--mm-text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Delete Room
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
