import React, { useState } from "react";
import { Brain, Eye, EyeOff, Lock, Mail, Moon, ShieldCheck, Sparkles, Sun, User } from "lucide-react";
import { InteractiveCard } from "../components/InteractiveCard";
import { MagneticButton } from "../components/MagneticButton";
import { NeuralCanvas } from "../components/NeuralCanvas";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

export const AuthPage: React.FC = () => {
  const { login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [language, setLanguage] = useState("en");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    if (mode === "forgot") {
      setInfo(
        "Password reset emails require an SMTP integration in your deployment. To test immediately, create a new isolated workspace account."
      );
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(email, password, name, language);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-[var(--mm-bg)] text-[var(--mm-text)] lg:flex-row">
      <div className="mm-global-spotlight" />

      {/* Top-right theme switcher */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle theme"
        className="fixed right-4 top-4 z-40 inline-flex items-center gap-1.5 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3 py-1.5 text-xs font-medium text-[var(--mm-text-secondary)] shadow-sm hover:border-[var(--mm-border-strong)]"
      >
        {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        <span>{theme === "dark" ? "Light" : "Dark"}</span>
      </button>

      {/* LEFT SECTION: Neural Intelligence Experience */}
      <section className="relative flex flex-1 flex-col justify-between overflow-hidden border-b border-[var(--mm-border)] bg-[#060a14] p-8 text-slate-100 lg:border-b-0 lg:border-r lg:p-12">
        <div className="pointer-events-none absolute inset-0">
          <NeuralCanvas density={34} />
          <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl" />
          <div className="absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-violet-600/15 blur-3xl" />
        </div>

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 shadow-lg shadow-cyan-500/20">
            <Brain className="h-5 w-5 text-slate-950" />
          </div>
          <div>
            <div className="text-lg font-bold tracking-tight text-white">MemoryMesh</div>
            <div className="text-[11px] font-medium text-cyan-300">
              Conflict-Aware AI Memory Infrastructure
            </div>
          </div>
        </div>

        <div className="relative z-10 my-10 max-w-xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Temporal Validity &bull; Provenance &bull; Conflict Resolution</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl leading-tight">
            Your knowledge.{" "}
            <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-violet-400 bg-clip-text text-transparent">
              Connected. Remembered. Understood.
            </span>
          </h1>

          <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
            Unlike passive vector stores, MemoryMesh tracks how facts change over time, separates
            parallel contexts, detects contradictions from unreliable sources, and preserves
            complete provenance across every conversation and document.
          </p>

          {/* Procedural memory graph preview */}
          <div className="grid gap-3 pt-2 sm:grid-cols-3">
            {[
              { label: "Python 3.12", tag: "CURRENT", border: "border-emerald-500/35", color: "text-emerald-300" },
              { label: "SUPERSEDES -> 3.10", tag: "HISTORICAL", border: "border-violet-500/35", color: "text-violet-300" },
              { label: "Testing Env: 3.10", tag: "COEXISTS", border: "border-cyan-500/35", color: "text-cyan-300" },
            ].map((node) => (
              <div
                key={node.label}
                className={`rounded-xl border ${node.border} bg-slate-900/75 p-3 backdrop-blur-sm`}
              >
                <div className={`text-[10px] font-bold tracking-wider ${node.color}`}>{node.tag}</div>
                <div className="mt-1 text-xs font-semibold text-white">{node.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap gap-5 text-xs text-slate-400">
          <span>Groq LLM + Whisper Audio</span>
          <span>&bull;</span>
          <span>PostgreSQL + pgvector</span>
          <span>&bull;</span>
          <span>Strict Per-User Isolation</span>
        </div>
      </section>

      {/* RIGHT SECTION: Authentication Panel */}
      <section className="relative z-10 flex flex-1 items-center justify-center p-6 sm:p-10 lg:max-w-xl">
        <InteractiveCard className="w-full max-w-md rounded-3xl p-7 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-[var(--mm-text)]">
              {mode === "login"
                ? "Sign in to your workspace"
                : mode === "register"
                ? "Create your memory workspace"
                : "Account recovery"}
            </h2>
            <p className="mt-1 text-xs text-[var(--mm-text-muted)]">
              Every workspace has strictly isolated conversations, sources, and memories.
            </p>
          </div>

          <div className="mb-6 grid grid-cols-2 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] p-1">
            <button
              type="button"
              onClick={() => { setMode("login"); setError(""); setInfo(""); }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === "login"
                  ? "bg-[var(--mm-surface)] text-[var(--mm-cyan)] shadow-sm"
                  : "text-[var(--mm-text-muted)] hover:text-[var(--mm-text)]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode("register"); setError(""); setInfo(""); }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === "register"
                  ? "bg-[var(--mm-surface)] text-[var(--mm-cyan)] shadow-sm"
                  : "text-[var(--mm-text-muted)] hover:text-[var(--mm-text)]"
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div role="alert" className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-400">
              {error}
            </div>
          )}
          {info && (
            <div role="status" className="mb-4 rounded-xl border border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--mm-cyan)]">
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label htmlFor="auth-name" className="mb-1.5 block text-xs font-semibold text-[var(--mm-text-secondary)]">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-2.5 h-4 w-4 text-[var(--mm-text-muted)]" />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Mercer"
                    className="w-full rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] py-2.5 pl-10 pr-3 text-sm text-[var(--mm-text)] focus:border-[var(--mm-cyan)] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-xs font-semibold text-[var(--mm-text-secondary)]">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-2.5 h-4 w-4 text-[var(--mm-text-muted)]" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@organization.com"
                  className="w-full rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] py-2.5 pl-10 pr-3 text-sm text-[var(--mm-text)] focus:border-[var(--mm-cyan)] focus:outline-none"
                />
              </div>
            </div>

            {mode !== "forgot" && (
              <div>
                <label htmlFor="auth-password" className="mb-1.5 block text-xs font-semibold text-[var(--mm-text-secondary)]">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-[var(--mm-text-muted)]" />
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] py-2.5 pl-10 pr-10 text-sm text-[var(--mm-text)] focus:border-[var(--mm-cyan)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-2.5 text-[var(--mm-text-muted)] hover:text-[var(--mm-cyan)]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === "register" && (
              <div>
                <label htmlFor="auth-lang" className="mb-1.5 block text-xs font-semibold text-[var(--mm-text-secondary)]">
                  Preferred Language
                </label>
                <select
                  id="auth-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-3.5 py-2.5 text-sm text-[var(--mm-text)] focus:border-[var(--mm-cyan)] focus:outline-none"
                >
                  <option value="en">English (en)</option>
                  <option value="hi">Hindi (hi)</option>
                  <option value="hinglish">Hinglish (hinglish)</option>
                  <option value="es">Spanish (es)</option>
                  <option value="pt">Portuguese (pt)</option>
                </select>
              </div>
            )}

            <MagneticButton type="submit" disabled={submitting} className="w-full py-3 text-sm">
              <Sparkles className="h-4 w-4" />
              <span>
                {submitting
                  ? "Authenticating..."
                  : mode === "login"
                  ? "Sign In"
                  : mode === "register"
                  ? "Create Isolated Workspace"
                  : "View Recovery Instructions"}
              </span>
            </MagneticButton>
          </form>

          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={() => setMode(mode === "forgot" ? "login" : "forgot")}
              className="text-xs font-medium text-[var(--mm-text-muted)] hover:text-[var(--mm-cyan)]"
            >
              {mode === "forgot" ? "Back to sign in" : "Forgot password?"}
            </button>
          </div>
        </InteractiveCard>
      </section>
    </div>
  );
};
