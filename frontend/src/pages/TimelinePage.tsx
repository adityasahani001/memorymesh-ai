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
          <h1 className="text-2xl font-bold text-slate-900">Temporal Memory Timeline</h1>
          <p className="text-sm text-slate-500">
            Audit how facts evolved over time with full validity periods and state transitions.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            placeholder="Filter by entity (e.g. Server A)"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-xs"
          />
          <button
            onClick={load}
            className="rounded-xl bg-gradient-to-r from-indigo-600 to-sky-500 px-4 py-2 text-xs font-semibold text-white shadow-sm"
          >
            Filter
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-sm text-slate-500">Loading timeline...</div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
          No memory lifecycle events recorded yet.
        </div>
      ) : (
        <div className="relative space-y-4 pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
          {items.map((ev) => (
            <div key={ev.id} className="relative rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="absolute -left-[22px] top-5 flex h-4 w-4 items-center justify-center rounded-full bg-white border-2 border-indigo-500">
                <Clock className="h-2.5 w-2.5 text-indigo-600" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge value={ev.event_type} />
                  <StatusBadge value={ev.status} />
                  <span className="text-sm font-bold text-slate-900">
                    {ev.entity_name}.{ev.attribute} = {ev.value}
                  </span>
                </div>
                <span className="text-xs text-slate-400">{new Date(ev.created_at).toLocaleString()}</span>
              </div>
              <p className="mt-2 text-xs text-slate-600">{ev.reason}</p>
              <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-slate-500">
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
