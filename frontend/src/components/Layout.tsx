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
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const WORKSPACE_NAV = [
  { to: "/", label: "Dashboard", icon: Activity, end: true },
  { to: "/guide", label: "Workflow & Guide", icon: BookOpen },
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
  "/": "Workspace Overview",
  "/guide": "Interactive Workflow & Query Lab",
  "/chat": "Personal Memory Assistant",
  "/memories": "Memory Explorer",
  "/conflicts": "Conflict Resolution Center",
  "/graph": "Visual Memory Graph",
  "/timeline": "Temporal Evolution Timeline",
  "/sources": "Source & Provenance Explorer",
  "/evaluation": "Evaluation & Basic RAG Benchmark",
  "/settings": "Account & Privacy Settings",
};

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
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
        `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
          isActive
            ? "bg-gradient-to-r from-indigo-600 to-sky-500 text-white shadow-sm shadow-indigo-500/20"
            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        }`
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </NavLink>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-slate-200 bg-white p-4">
      <div className="space-y-6">
        <div className="flex items-center gap-2.5 px-2 pt-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 shadow-md shadow-indigo-500/25">
            <Brain className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-slate-900">MemoryMesh</div>
            <div className="text-[11px] font-medium text-indigo-600">Conflict-Aware AI Memory</div>
          </div>
        </div>

        <div className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </div>
          {WORKSPACE_NAV.map(renderLink)}
        </div>

        <div className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Memory Intelligence
          </div>
          {ENGINE_NAV.map(renderLink)}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
        <div className="mb-2.5 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
            {(user?.name || "U").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-slate-900">{user?.name}</div>
            <div className="truncate text-[11px] text-slate-500">{user?.email}</div>
          </div>
        </div>
        <button
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shadow-xl">{sidebarContent}</div>
          <div className="flex-1 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">{currentTitle}</h2>
              <p className="hidden text-[11px] text-slate-500 sm:block">
                Ingest &rarr; Extract &rarr; Match &rarr; Detect Conflicts &rarr; Resolve &rarr; Explain
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/guide"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Workflow Guide</span>
            </Link>
            <Link
              to="/chat"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Ask MemoryMesh</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
