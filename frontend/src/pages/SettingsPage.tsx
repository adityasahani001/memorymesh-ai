import React, { useEffect, useState } from "react";
import { Save, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

export const SettingsPage: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [language, setLanguage] = useState(user?.preferred_language || "en");
  const [autoExtract, setAutoExtract] = useState(true);
  const [retainAudio, setRetainAudio] = useState(false);
  const [retainHistorical, setRetainHistorical] = useState(true);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    api.getSettings().then((s) => {
      setLanguage(s.preferred_language);
      setAutoExtract(Boolean(s.memory_settings?.auto_extract ?? true));
      setRetainAudio(Boolean(s.retention_settings?.retain_audio_files ?? false));
      setRetainHistorical(Boolean(s.retention_settings?.retain_historical_memories ?? true));
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg("");
    await api.updateSettings({
      name,
      preferred_language: language,
      memory_settings: { auto_extract: autoExtract },
      retention_settings: {
        retain_audio_files: retainAudio,
        retain_historical_memories: retainHistorical,
      },
    });
    await refreshUser();
    setSavedMsg("Settings saved.");
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm("Permanently delete your account, conversations, sources, and memories?")) {
      return;
    }
    await api.deleteAccount();
    await logout();
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Settings &amp; Privacy</h1>
        <p className="text-sm text-slate-400">
          Configure language preference, memory extraction permissions, retention policy, and account deletion.
        </p>
      </div>

      {savedMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">
          {savedMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5 rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">Display Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">Preferred Response Language</label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="en">English (en)</option>
            <option value="hi">Hindi (hi)</option>
            <option value="hinglish">Hinglish (hinglish)</option>
            <option value="es">Spanish (es)</option>
            <option value="pt">Portuguese (pt)</option>
          </select>
        </div>

        <div className="space-y-2.5 border-t border-slate-800 pt-4 text-xs text-slate-300">
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={autoExtract}
              onChange={(e) => setAutoExtract(e.target.checked)}
            />
            <span>Automatically extract structured memories from chat messages</span>
          </label>
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={retainHistorical}
              onChange={(e) => setRetainHistorical(e.target.checked)}
            />
            <span>Preserve superseded historical memories for temporal queries</span>
          </label>
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={retainAudio}
              onChange={(e) => setRetainAudio(e.target.checked)}
            />
            <span>Retain raw audio recordings after Whisper transcription (off by default for privacy)</span>
          </label>
        </div>

        <button
          type="submit"
          className="flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Preferences</span>
        </button>
      </form>

      <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-6">
        <h2 className="text-sm font-semibold text-rose-300">Danger Zone</h2>
        <p className="mt-1 text-xs text-slate-400">
          Deleting your account permanently removes all conversations, memories, sources, and attachments.
        </p>
        <button
          onClick={handleDeleteAccount}
          className="mt-4 flex items-center gap-2 rounded-lg border border-rose-500/50 bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete Account &amp; All Memories</span>
        </button>
      </div>
    </div>
  );
};
