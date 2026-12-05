import React, { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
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
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: Activity, end: true },
  { to: "/guide", label: "Guide & Query Lab", icon: BookOpen },
  { to: "/chat", label: "Assistant Chat", icon: MessageSquare },
  { to: "/memories", label: "Memory Explorer", icon: Database },
  { to: "/conflicts", label: "Conflict Center", icon: AlertTriangle },
  { to: "/graph", label: "Memory Graph", icon: GitFork },
  { to: "/timeline", label: "Timeline", icon: Clock },
  { to: "/sources", label: "Source Explorer", icon: FileSearch },
  { to: "/evaluation", label: "Eval & RAG Bench", icon: FlaskConical },
  { to: "/settings", label: "Settings", icon: Settings },
];

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900/95 border-r border-slate-800 p-4">
      <div>
        <div className="flex items-center gap-2.5 px-2 pb-6 pt-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-sky-500/20">
            <Brain className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-white">MemoryMesh</div>
            <div className="text-[11px] text-slate-400">Conflict-Aware AI Memory</div>
          </div>
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-slate-800 pt-4">
        <div className="mb-3 px-2">
          <div className="truncate text-sm font-medium text-slate-200">{user?.name}</div>
          <div className="truncate text-xs text-slate-400">{user?.email}</div>
        </div>
        <button
          onClick={logout}
          className="flex w-full items-center gap-2.5 rounded-lg border border-slate-700/80 bg-slate-800/60 px-3 py-2 text-sm text-slate-300 transition hover:border-rose-500/40 hover:text-rose-300"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#090d16] text-slate-100">
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64">{sidebarContent}</div>
          <div className="flex-1 bg-black/60" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900/60 px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-sky-400" />
            <span className="font-semibold text-white">MemoryMesh</span>
          </div>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg border border-slate-700 p-1.5 text-slate-300"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
