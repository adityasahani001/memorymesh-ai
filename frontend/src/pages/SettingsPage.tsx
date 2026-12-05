import React, { useEffect, useState } from "react";
import { Moon, Save, Sun, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { InteractiveCard } from "../components/InteractiveCard";
import { MagneticButton } from "../components/MagneticButton";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

export const SettingsPage: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const { theme, setTheme } = useTheme();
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
        <h1 className="text-2xl font-bold text-[var(--mm-text)]">Settings &amp; Privacy</h1>
        <p className="text-sm text-[var(--mm-text-muted)]">
          Configure appearance theme, language preference, memory extraction, retention policy, and account deletion.
        </p>
      </div>

      {savedMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-400">
          {savedMsg}
        </div>
      )}

      <InteractiveCard className="p-6 space-y-4">
        <h2 className="text-sm font-bold text-[var(--mm-text)]">Appearance Theme</h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`flex items-center justify-center gap-2 rounded-[10px] border py-2.5 text-xs font-semibold transition ${
              theme === "light"
                ? "border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] text-[var(--mm-cyan)]"
                : "border-[var(--mm-border)] bg-[var(--mm-surface-muted)] text-[var(--mm-text-muted)]"
            }`}
          >
            <Sun className="h-4 w-4" />
            <span>Warm Minimal (Light)</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`flex items-center justify-center gap-2 rounded-[10px] border py-2.5 text-xs font-semibold transition ${
              theme === "dark"
                ? "border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] text-[var(--mm-cyan)]"
                : "border-[var(--mm-border)] bg-[var(--mm-surface-muted)] text-[var(--mm-text-muted)]"
            }`}
          >
            <Moon className="h-4 w-4" />
            <span>Warm Slate (Dark)</span>
          </button>
        </div>
      </InteractiveCard>

      <InteractiveCard className="p-6">
        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--mm-text-secondary)]">
              Display Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-3.5 py-2 text-sm text-[var(--mm-text)]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--mm-text-secondary)]">
              Preferred Response Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-3.5 py-2 text-sm text-[var(--mm-text)]"
            >
              <option value="en">English (en)</option>
              <option value="hi">Hindi (hi)</option>
              <option value="hinglish">Hinglish (hinglish)</option>
              <option value="es">Spanish (es)</option>
              <option value="pt">Portuguese (pt)</option>
            </select>
          </div>

          <div className="space-y-2.5 border-t border-[var(--mm-border)] pt-4 text-xs text-[var(--mm-text-secondary)]">
            <label className="flex items-center gap-2.5">
              <input type="checkbox" checked={autoExtract} onChange={(e) => setAutoExtract(e.target.checked)} />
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
              <input type="checkbox" checked={retainAudio} onChange={(e) => setRetainAudio(e.target.checked)} />
              <span>Retain raw audio recordings after Whisper transcription (off by default for privacy)</span>
            </label>
          </div>

          <MagneticButton type="submit" className="px-4 py-2.5 text-xs">
            <Save className="h-3.5 w-3.5" />
            <span>Save Preferences</span>
          </MagneticButton>
        </form>
      </InteractiveCard>

      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6">
        <h2 className="text-sm font-bold text-rose-400">Danger Zone</h2>
        <p className="mt-1 text-xs text-[var(--mm-text-muted)]">
          Deleting your account permanently removes all conversations, memories, sources, and attachments.
        </p>
        <button
          type="button"
          onClick={handleDeleteAccount}
          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-[var(--mm-surface)] px-4 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/20"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete Account &amp; All Memories</span>
        </button>
      </div>
    </div>
  );
};
