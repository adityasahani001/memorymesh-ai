import React, { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Brain,
  Clock,
  Database,
  FileSearch,
  FlaskConical,
  GitFork,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Settings,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { FloatingAssistant } from "./FloatingAssistant";
import { NeuralCanvas } from "./NeuralCanvas";
import { Tooltip } from "./Tooltip";

const WORKSPACE_NAV = [
  { to: "/", label: "Dashboard", icon: Activity, end: true },
  { to: "/guide", label: "Guide & Query Lab", icon: BookOpen },
  { to: "/chat", label: "Assistant Chat", icon: MessageSquare },
];

const ENGINE_NAV = [
  { to: "/memories", label: "Memory Explorer", icon: Database },
  { to: "/conflicts", label: "Conflict Center", icon: AlertTriangle },
  { to: "/graph", label: "Memory Graph", icon: GitFork },
  { to: "/timeline", label: "Timeline", icon: Clock },
  { to: "/sources", label: "Source Explorer", icon: FileSearch },
  { to: "/evaluation", label: "Eval & RAG Bench", icon: FlaskConical },
  { to: "/settings", label: "Settings", icon: Settings },
];

const PAGE_TITLES: Record<string, string> = {
  "/": "Memory Intelligence Overview",
  "/guide": "Interactive Guide & Query Lab",
  "/chat": "Assistant Chatroom",
  "/memories": "Memory Explorer",
  "/conflicts": "Conflict Resolution Center",
  "/graph": "Visual Memory Graph",
  "/timeline": "Temporal Memory Timeline",
  "/sources": "Source & Provenance Explorer",
  "/evaluation": "Evaluation & Basic RAG Benchmark",
  "/settings": "Account & Privacy Settings",
};

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const currentTitle = PAGE_TITLES[location.pathname] || "MemoryMesh";

  const renderLink = ({
    to,
    label,
    icon: Icon,
    end,
  }: {
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    end?: boolean;
  }) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      onClick={() => setMobileOpen(false)}
      className={({ isActive }) =>
        `group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150 ${
          isActive
            ? "bg-[var(--mm-cyan-soft)] text-[var(--mm-cyan)] border border-[var(--mm-border-strong)]"
            : "text-[var(--mm-text-muted)] border border-transparent hover:bg-[var(--mm-surface-elevated)] hover:text-[var(--mm-text)]"
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span
              aria-hidden="true"
              className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[var(--mm-cyan)]"
            />
          )}
          <Icon className="h-4 w-4 shrink-0 transition-transform group-hover:scale-105" />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-[var(--mm-border)] bg-[var(--mm-bg-secondary)] p-4">
      <div className="space-y-6">
        <Link to="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 px-2 pt-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 shadow-md shadow-cyan-500/20">
            <Brain className="h-5 w-5 text-slate-950" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-[var(--mm-text)]">MemoryMesh</div>
            <div className="text-[11px] font-medium text-[var(--mm-cyan)]">Conflict-Aware AI Memory</div>
          </div>
        </Link>

        <nav aria-label="Workspace navigation" className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--mm-text-muted)]">
            Workspace
          </div>
          {WORKSPACE_NAV.map(renderLink)}
        </nav>

        <nav aria-label="Intelligence engine navigation" className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--mm-text-muted)]">
            Memory Intelligence
          </div>
          {ENGINE_NAV.map(renderLink)}
        </nav>
      </div>

      <div className="rounded-2xl border border-[var(--mm-border)] bg-[var(--mm-surface)] p-3">
        <div className="mb-2.5 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--mm-cyan-soft)] text-xs font-bold text-[var(--mm-cyan)]">
            {(user?.name || "U").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-[var(--mm-text)]">{user?.name}</div>
            <div className="truncate text-[11px] text-[var(--mm-text-muted)]">{user?.email}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--mm-text-secondary)] transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen bg-[var(--mm-bg)] text-[var(--mm-text)]">
      {/* Subtle ambient neural backdrop + cursor spotlight */}
      <div className="pointer-events-none fixed inset-0 z-0 opacity-25">
        <NeuralCanvas density={20} />
      </div>
      <div className="mm-global-spotlight" />

      <aside className="relative z-10 hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shadow-2xl">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      <div className="relative z-10 flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--mm-border)] bg-[var(--mm-bg-secondary)]/85 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation menu"
              className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] p-1.5 text-[var(--mm-text-secondary)] lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div>
              <h2 className="text-sm font-semibold text-[var(--mm-text)]">{currentTitle}</h2>
              <p className="hidden text-[11px] text-[var(--mm-text-muted)] sm:block">
                Ingest &rarr; Extract &rarr; Match &rarr; Detect Conflicts &rarr; Resolve &rarr; Explain
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Tooltip content={`Switch to ${theme === "dark" ? "Light" : "Midnight Navy"} theme`}>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--mm-text-secondary)] transition hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-cyan)]"
              >
                {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{theme === "dark" ? "Light" : "Dark"}</span>
              </button>
            </Tooltip>

            <Link
              to="/guide"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--mm-text-secondary)] hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-cyan)]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Guide</span>
            </Link>
            <Link
              to="/chat"
              className="mm-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Open Chat</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div key={location.pathname} className="mm-page-enter mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>

      <FloatingAssistant />
    </div>
  );
};
