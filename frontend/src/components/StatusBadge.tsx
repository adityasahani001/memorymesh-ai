import React from "react";

type BadgeTone = "success" | "warning" | "error" | "accent" | "neutral";

const TONE_MAP: Record<string, BadgeTone> = {
  current: "success",
  resolved: "success",
  MERGE: "success",
  MERGED: "success",
  RESOLVED: "success",
  processed: "success",
  CREATE: "accent",
  CREATED: "accent",
  COEXIST: "accent",
  COEXISTED: "accent",
  UPDATE: "accent",
  UPDATED: "accent",
  unresolved: "warning",
  REVIEW: "warning",
  disputed: "error",
  DISPUTED: "error",
  REJECT: "error",
  failed: "error",
  historical: "neutral",
  superseded: "neutral",
  SUPERSEDED: "neutral",
  dismissed: "neutral",
  archived: "neutral",
  skipped: "neutral",
};

const TONE_STYLES: Record<BadgeTone, React.CSSProperties> = {
  success: {
    color: "var(--mm-emerald)",
    backgroundColor: "color-mix(in srgb, var(--mm-emerald) 11%, transparent)",
    borderColor: "color-mix(in srgb, var(--mm-emerald) 28%, transparent)",
  },
  warning: {
    color: "var(--mm-amber)",
    backgroundColor: "color-mix(in srgb, var(--mm-amber) 12%, transparent)",
    borderColor: "color-mix(in srgb, var(--mm-amber) 30%, transparent)",
  },
  error: {
    color: "var(--mm-rose)",
    backgroundColor: "color-mix(in srgb, var(--mm-rose) 11%, transparent)",
    borderColor: "color-mix(in srgb, var(--mm-rose) 28%, transparent)",
  },
  accent: {
    color: "var(--mm-cyan)",
    backgroundColor: "var(--mm-cyan-soft)",
    borderColor: "color-mix(in srgb, var(--mm-cyan) 28%, transparent)",
  },
  neutral: {
    color: "var(--mm-text-muted)",
    backgroundColor: "var(--mm-surface-muted)",
    borderColor: "var(--mm-border)",
  },
};

export const StatusBadge: React.FC<{ value: string }> = ({ value }) => {
  const tone = TONE_MAP[value] || "neutral";
  return (
    <span
      style={TONE_STYLES[tone]}
      className="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-tight"
    >
      {value}
    </span>
  );
};
