import React, { useState } from "react";
import {
  Brain,
  CheckCircle2,
  GitFork,
  Lock,
  Mail,
  ShieldAlert,
  Sparkles,
  User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const WORKFLOW_HIGHLIGHTS = [
  {
    step: "01",
    title: "Multilingual & Multimodal Ingestion",
    desc: "Feed chat, PDF/DOCX reports, voice recordings, and API events in English, Hindi, or Hinglish.",
    icon: Sparkles,
  },
  {
    step: "02",
    title: "Conflict & Context Engine",
    desc: "Separates outdated migrations (UPDATE), parallel environments (COEXIST), duplicates (MERGE), and unreliable rumors (REVIEW).",
    icon: ShieldAlert,
  },
  {
    step: "03",
    title: "Interactive Graph & Provenance",
    desc: "Every fact stays linked to its original sources, validity interval, and SUPERSEDES history.",
    icon: GitFork,
  },
];

export const AuthPage: React.FC = () => {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
        "Password reset emails require an SMTP provider in deployment. For testing, register a new isolated workspace account."
      );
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-sky-50/60 px-4 py-10 lg:px-10">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-12">
        <div className="space-y-7 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>SNH-AI-03 &bull; Conflict-Aware Long-Term AI Memory</span>
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl leading-tight">
              AI Memory That Knows{" "}
              <span className="bg-gradient-to-r from-indigo-600 to-sky-500 bg-clip-text text-transparent">
                What Changed &amp; Why
              </span>
            </h1>
            <p className="max-w-xl text-base text-slate-600 leading-relaxed">
              MemoryMesh replaces naive &ldquo;Store &rarr; Retrieve&rdquo; RAG with an active lifecycle engine:
              tracking temporal validity, resolving contradictions, isolating contexts, and preserving source provenance.
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-3">
            {WORKFLOW_HIGHLIGHTS.map(({ step, title, desc, icon: Icon }) => (
              <div
                key={step}
                className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-300">{step}</span>
                </div>
                <h3 className="mt-3 text-xs font-bold text-slate-900">{title}</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{desc}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            {[
              "Per-User Data Isolation",
              "PostgreSQL + pgvector",
              "React Flow Memory Graph",
              "12-Scenario Eval Suite",
            ].map((pill) => (
              <span key={pill} className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                {pill}
              </span>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-indigo-950/5 sm:p-8">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 shadow-md shadow-indigo-500/25">
                <Brain className="h-6 w-6 text-white" />
              </div>
              <div>
                <div className="text-lg font-bold text-slate-900">MemoryMesh Workspace</div>
                <div className="text-xs text-slate-500">Sign in or create an isolated memory space</div>
              </div>
            </div>

            <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => { setMode("login"); setError(""); setInfo(""); }}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  mode === "login"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode("register"); setError(""); setInfo(""); }}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  mode === "register"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}
            {info && (
              <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-medium text-sky-700">
                {info}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@organization.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {mode !== "forgot" && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {mode === "register" && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Preferred Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  >
                    <option value="en">English (en)</option>
                    <option value="hi">Hindi (hi)</option>
                    <option value="hinglish">Hinglish (hinglish)</option>
                    <option value="es">Spanish (es)</option>
                    <option value="pt">Portuguese (pt)</option>
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-500 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:opacity-95 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {submitting
                    ? "Please wait..."
                    : mode === "login"
                    ? "Enter Workspace"
                    : mode === "register"
                    ? "Create Free Memory Workspace"
                    : "Show Reset Guidance"}
                </span>
              </button>
            </form>

            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setMode(mode === "forgot" ? "login" : "forgot")}
                className="text-xs font-medium text-slate-500 hover:text-indigo-600"
              >
                {mode === "forgot" ? "Back to sign in" : "Forgot password?"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
