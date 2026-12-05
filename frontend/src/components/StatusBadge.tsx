import React from "react";

const STYLE_MAP: Record<string, string> = {
  current: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  historical: "bg-slate-700/40 text-slate-300 border-slate-600/40",
  superseded: "bg-slate-700/40 text-slate-300 border-slate-600/40",
  disputed: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  unresolved: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  resolved: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  archived: "bg-zinc-800 text-zinc-400 border-zinc-700",
  CREATE: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  UPDATE: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  COEXIST: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  MERGE: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  REVIEW: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  REJECT: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

export const StatusBadge: React.FC<{ value: string }> = ({ value }) => {
  const cls = STYLE_MAP[value] || "bg-slate-800 text-slate-300 border-slate-700";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {value}
    </span>
  );
};
