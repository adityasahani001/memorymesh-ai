import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { api } from "../api/client";
import type { TimelineEntry } from "../api/types";
import { StatusBadge } from "../components/StatusBadge";

export const TimelinePage: React.FC = () => {
  const [items, setItems] = useState<TimelineEntry[]>([]);
  const [entityFilter, setEntityFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getTimeline(entityFilter.trim());
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Temporal Memory Timeline</h1>
          <p className="text-sm text-slate-400">
            Audit how facts evolved over time with full validity periods and state transitions.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            placeholder="Filter by entity (e.g. Server A)"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
          />
          <button
            onClick={load}
            className="rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
          >
            Filter
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Loading timeline...</div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-8 text-center text-sm text-slate-400">
          No memory lifecycle events recorded yet.
        </div>
      ) : (
        <div className="relative space-y-4 pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-slate-800">
          {items.map((ev) => (
            <div key={ev.id} className="relative rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="absolute -left-[22px] top-5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900 border border-sky-500">
                <Clock className="h-2.5 w-2.5 text-sky-400" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge value={ev.event_type} />
                  <StatusBadge value={ev.status} />
                  <span className="text-sm font-semibold text-white">
                    {ev.entity_name}.{ev.attribute} = {ev.value}
                  </span>
                </div>
                <span className="text-xs text-slate-500">
                  {new Date(ev.created_at).toLocaleString()}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-300">{ev.reason}</p>
              <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-slate-400">
                <span>Context: {JSON.stringify(ev.context)}</span>
                <span>
                  Valid: {ev.valid_from ? new Date(ev.valid_from).toLocaleDateString() : "open"} &rarr;{" "}
                  {ev.valid_to ? new Date(ev.valid_to).toLocaleDateString() : "present"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
