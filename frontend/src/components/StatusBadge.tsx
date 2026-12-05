import React from "react";

const STYLE_MAP: Record<string, string> = {
  current: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  historical: "bg-slate-500/15 text-slate-400 border-slate-500/30",
  superseded: "bg-slate-500/15 text-slate-400 border-slate-500/30",
  disputed: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  unresolved: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  resolved: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  dismissed: "bg-slate-500/15 text-slate-400 border-slate-500/30",
  archived: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
  CREATE: "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
  UPDATE: "bg-violet-500/15 text-violet-400 border-violet-500/30",
  COEXIST: "bg-teal-500/15 text-teal-400 border-teal-500/30",
  MERGE: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  REVIEW: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  REJECT: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  CREATED: "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
  UPDATED: "bg-violet-500/15 text-violet-400 border-violet-500/30",
  SUPERSEDED: "bg-slate-500/15 text-slate-400 border-slate-500/30",
  COEXISTED: "bg-teal-500/15 text-teal-400 border-teal-500/30",
  MERGED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  DISPUTED: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  RESOLVED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  processed: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  failed: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  skipped: "bg-slate-500/15 text-slate-400 border-slate-500/30",
};

export const StatusBadge: React.FC<{ value: string }> = ({ value }) => {
  const cls = STYLE_MAP[value] || "bg-slate-500/15 text-slate-400 border-slate-500/30";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}>
      {value}
    </span>
  );
};
