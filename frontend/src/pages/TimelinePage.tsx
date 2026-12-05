import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { api } from "../api/client";
import type { TimelineEntry } from "../api/types";
import { InteractiveCard } from "../components/InteractiveCard";
import { MagneticButton } from "../components/MagneticButton";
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
          <h1 className="text-2xl font-bold text-[var(--mm-text)]">Temporal Memory Timeline</h1>
          <p className="text-sm text-[var(--mm-text-muted)]">
            Audit how facts evolved over time with full validity periods and state transitions.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            placeholder="Filter by entity (e.g. Server A)"
            className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3 py-2 text-xs text-[var(--mm-text)] focus:border-[var(--mm-cyan)] focus:outline-none"
          />
          <MagneticButton onClick={load} className="px-4 py-2 text-xs">
            Filter
          </MagneticButton>
        </div>
      </div>

      {loading ? (
        <div className="text-sm text-[var(--mm-text-muted)]">Loading timeline...</div>
      ) : items.length === 0 ? (
        <InteractiveCard className="p-8 text-center text-sm text-[var(--mm-text-muted)]">
          No memory lifecycle events recorded yet.
        </InteractiveCard>
      ) : (
        <div className="relative space-y-4 pl-6 before:absolute before:bottom-2 before:left-2.5 before:top-2 before:w-px before:bg-[var(--mm-border)]">
          {items.map((ev) => (
            <InteractiveCard key={ev.id} className="relative p-4">
              <div className="absolute -left-[22px] top-5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-[var(--mm-cyan)] bg-[var(--mm-surface)]">
                <Clock className="h-2.5 w-2.5 text-[var(--mm-cyan)]" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge value={ev.event_type} />
                  <StatusBadge value={ev.status} />
                  <span className="text-sm font-bold text-[var(--mm-text)]">
                    {ev.entity_name}.{ev.attribute} = {ev.value}
                  </span>
                </div>
                <span className="font-mono text-xs text-[var(--mm-text-muted)]">
                  {new Date(ev.created_at).toLocaleString()}
                </span>
              </div>
              <p className="mt-2 text-xs text-[var(--mm-text-secondary)]">{ev.reason}</p>
              <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-[var(--mm-text-muted)]">
                <span>Context: {JSON.stringify(ev.context)}</span>
                <span>
                  Valid: {ev.valid_from ? new Date(ev.valid_from).toLocaleDateString() : "open"} &rarr;{" "}
                  {ev.valid_to ? new Date(ev.valid_to).toLocaleDateString() : "present"}
                </span>
              </div>
            </InteractiveCard>
          ))}
        </div>
      )}
    </div>
  );
};
