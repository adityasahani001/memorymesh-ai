import React from "react";

const STYLE_MAP: Record<string, string> = {
  current: "bg-emerald-50 text-emerald-700 border-emerald-200",
  historical: "bg-slate-100 text-slate-600 border-slate-200",
  superseded: "bg-slate-100 text-slate-600 border-slate-200",
  disputed: "bg-rose-50 text-rose-700 border-rose-200",
  unresolved: "bg-amber-50 text-amber-700 border-amber-200",
  resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  archived: "bg-zinc-100 text-zinc-600 border-zinc-200",
  CREATE: "bg-sky-50 text-sky-700 border-sky-200",
  UPDATE: "bg-indigo-50 text-indigo-700 border-indigo-200",
  COEXIST: "bg-teal-50 text-teal-700 border-teal-200",
  MERGE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REVIEW: "bg-amber-50 text-amber-700 border-amber-200",
  REJECT: "bg-rose-50 text-rose-700 border-rose-200",
  processed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
  skipped: "bg-slate-100 text-slate-600 border-slate-200",
};

export const StatusBadge: React.FC<{ value: string }> = ({ value }) => {
  const cls = STYLE_MAP[value] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}>
      {value}
    </span>
  );
};
