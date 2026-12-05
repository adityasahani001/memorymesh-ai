import React, { useEffect, useRef, useState } from "react";
import { Edit3, Paperclip, Plus, Send, Trash2 } from "lucide-react";
import { api } from "../api/client";
import type { Conversation, Message } from "../api/types";
import { AudioRecorder } from "../components/AudioRecorder";
import { StatusBadge } from "../components/StatusBadge";

export const ChatPage: React.FC = () => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sourceType, setSourceType] = useState("chat");
  const [sending, setSending] = useState(false);
  const [statusNote, setStatusNote] = useState("");
  const [lastDecisions, setLastDecisions] = useState<Array<Record<string, unknown>>>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadConversations = async (selectFirst = false) => {
    const list = await api.listConversations();
    setConversations(list);
    if (selectFirst && list.length > 0 && !activeId) {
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
    api.listMessages(activeId).then(setMessages);
  }, [activeId]);

  const handleNewChat = async () => {
    const created = await api.createConversation("New Conversation");
    setConversations((prev) => [created, ...prev]);
    setActiveId(created.id);
    setMessages([]);
    setLastDecisions([]);
  };

  const handleRename = async (conv: Conversation) => {
    const next = window.prompt("Rename conversation:", conv.title);
    if (!next || !next.trim()) return;
    const updated = await api.renameConversation(conv.id, next.trim());
    setConversations((prev) => prev.map((c) => (c.id === conv.id ? updated : c)));
  };

  const handleDelete = async (id: string) => {
    await api.deleteConversation(id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) {
      setActiveId(null);
      setMessages([]);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setSending(true);
    setStatusNote("");
    try {
      let targetConvId = activeId;
      if (!targetConvId) {
        const created = await api.createConversation("New Conversation");
        setConversations((prev) => [created, ...prev]);
        setActiveId(created.id);
        targetConvId = created.id;
      }

      const res = await api.sendMessage(targetConvId, {
        content: input.trim(),
        source_type: sourceType,
        extract_memories: true,
      });
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
      setLastDecisions(res.extracted_decisions || []);
      setInput("");
      await loadConversations(false);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSending(true);
    setStatusNote(`Uploading and extracting ${file.name}...`);
    try {
      const res = await api.uploadFile(file, "document", activeId || undefined);
      const decs = ((res.ingest_result as Record<string, unknown>)?.decisions as Array<Record<string, unknown>>) || [];
      setLastDecisions(decs);
      setStatusNote(`Processed ${file.name}: ${decs.length} memory lifecycle decision(s).`);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : "File upload failed.");
    } finally {
      setSending(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleVoiceRecorded = async (file: File) => {
    setSending(true);
    setStatusNote("Transcribing voice message via Groq Whisper...");
    try {
      const res = await api.transcribeAudio(file, activeId || undefined);
      setStatusNote(`Transcribed (${res.language}): "${res.transcript}"`);
      const decs = ((res.ingest_result as Record<string, unknown>)?.decisions as Array<Record<string, unknown>>) || [];
      setLastDecisions(decs);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : "Voice transcription failed.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-5rem)] flex-col gap-4 lg:flex-row">
      {/* Chat rooms sidebar */}
      <div className="w-full shrink-0 rounded-xl border border-slate-800 bg-slate-900/70 p-3 lg:w-72 flex flex-col">
        <button
          onClick={handleNewChat}
          className="mb-3 flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
        >
          <Plus className="h-4 w-4" />
          <span>New Chat Room</span>
        </button>

        <div className="flex-1 space-y-1.5 overflow-y-auto">
          {conversations.map((conv) => (
            <div
              key={conv.id}
              onClick={() => setActiveId(conv.id)}
              className={`group flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs transition ${
                activeId === conv.id
                  ? "border-sky-500/40 bg-sky-500/10 text-white"
                  : "border-transparent bg-slate-950/50 text-slate-300 hover:border-slate-700"
              }`}
            >
              <div className="min-w-0 flex-1 pr-2">
                <div className="truncate font-medium">{conv.title}</div>
                <div className="text-[10px] text-slate-500">{conv.message_count} messages</div>
              </div>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
                <button
                  type="button"
                  onClick={(ev) => { ev.stopPropagation(); handleRename(conv); }}
                  className="p-1 text-slate-400 hover:text-sky-300"
                  title="Rename"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(ev) => { ev.stopPropagation(); handleDelete(conv.id); }}
                  className="p-1 text-slate-400 hover:text-rose-400"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main chat pane */}
      <div className="flex flex-1 flex-col rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              {conversations.find((c) => c.id === activeId)?.title || "Personal Memory Assistant"}
            </h2>
            <p className="text-[11px] text-slate-400">
              Multilingual (English, Hindi, Hinglish) &bull; Chat history separated from long-term memory
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-[11px] text-slate-400">Source reliability:</label>
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200"
            >
              <option value="chat">Standard Chat (0.75)</option>
              <option value="official_report">Official Report (0.95)</option>
              <option value="unverified_message">Unverified Message (0.40)</option>
            </select>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="mx-auto max-w-xl rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center space-y-3">
              <h3 className="text-sm font-semibold text-white">Try MemoryMesh Conflict-Aware Dialogue</h3>
              <p className="text-xs text-slate-400">
                Click any prompt below to populate the chat box, or type your own in English, Hindi, or Hinglish:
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
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-sky-300 hover:border-sky-500/50 hover:bg-slate-800"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${
                    m.sender === "user"
                      ? "bg-sky-500/20 border border-sky-500/30 text-slate-100"
                      : "bg-slate-950/90 border border-slate-800 text-slate-200"
                  }`}
                >
                  <div className="whitespace-pre-wrap">{m.content}</div>
                  <div className="mt-1.5 flex items-center gap-2 text-[10px] text-slate-500">
                    <span>{m.language}</span>
                    <span>&bull;</span>
                    <span>{new Date(m.created_at).toLocaleTimeString()}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {lastDecisions.length > 0 && (
          <div className="border-t border-slate-800 bg-slate-950/80 px-4 py-2 text-xs">
            <span className="mr-2 font-medium text-slate-400">Latest Memory Decisions:</span>
            <span className="inline-flex flex-wrap gap-2">
              {lastDecisions.map((d, idx) => (
                <span key={idx} className="inline-flex items-center gap-1.5">
                  <StatusBadge value={String(d.decision)} />
                  <span className="text-slate-300">
                    {String(d.entity)}.{String(d.attribute)}={String(d.value)}
                  </span>
                </span>
              ))}
            </span>
          </div>
        )}

        {statusNote && (
          <div className="border-t border-slate-800 bg-sky-950/30 px-4 py-2 text-xs text-sky-300">
            {statusNote}
          </div>
        )}

        <form onSubmit={handleSend} className="border-t border-slate-800 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,.json"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={sending}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs text-slate-300 hover:border-sky-500/50 hover:text-white"
            >
              <Paperclip className="h-3.5 w-3.5" />
              <span>Doc</span>
            </button>

            <AudioRecorder onRecorded={handleVoiceRecorded} disabled={sending} />

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Send a message, fact, or question in English, Hindi, or Hinglish..."
              className="min-w-[200px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>{sending ? "..." : "Send"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
