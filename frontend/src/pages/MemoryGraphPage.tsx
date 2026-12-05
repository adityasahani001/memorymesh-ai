import React, { useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { api } from "../api/client";
import type { GraphNodeData, MemoryGraphResponse } from "../api/types";
import { InteractiveCard } from "../components/InteractiveCard";
import { useTheme } from "../context/ThemeContext";

const DARK_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  entity: { bg: "#1e1b4b", border: "#8b5cf6", text: "#ede9fe" },
  memory_current: { bg: "#064e3b", border: "#10b981", text: "#d1fae5" },
  memory_historical: { bg: "#1e293b", border: "#64748b", text: "#cbd5e1" },
  memory_disputed: { bg: "#4c0519", border: "#ef4444", text: "#ffe4e6" },
  source: { bg: "#083344", border: "#22d3ee", text: "#cffafe" },
  conflict: { bg: "#451a03", border: "#f59e0b", text: "#fef3c7" },
};

const LIGHT_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  entity: { bg: "#eef2ff", border: "#7c3aed", text: "#312e81" },
  memory_current: { bg: "#ecfdf5", border: "#059669", text: "#064e3b" },
  memory_historical: { bg: "#f1f5f9", border: "#94a3b8", text: "#334155" },
  memory_disputed: { bg: "#fff1f2", border: "#dc2626", text: "#881337" },
  source: { bg: "#ecfeff", border: "#0891b2", text: "#164e63" },
  conflict: { bg: "#fffbeb", border: "#d97706", text: "#78350f" },
};

export const MemoryGraphPage: React.FC = () => {
  const { theme } = useTheme();
  const [graphData, setGraphData] = useState<MemoryGraphResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [includeSources, setIncludeSources] = useState(true);
  const [selectedNode, setSelectedNode] = useState<GraphNodeData | null>(null);

  useEffect(() => {
    api.getGraph(statusFilter, includeSources).then(setGraphData);
  }, [statusFilter, includeSources]);

  const { nodes, edges } = useMemo(() => {
    if (!graphData) return { nodes: [] as Node[], edges: [] as Edge[] };
    const paletteMap = theme === "dark" ? DARK_COLORS : LIGHT_COLORS;

    const groups: Record<string, GraphNodeData[]> = {
      entity: [],
      memory: [],
      source: [],
      conflict: [],
    };
    graphData.nodes.forEach((n) => {
      (groups[n.node_type] ||= []).push(n);
    });

    const rowY: Record<string, number> = {
      entity: 40,
      memory: 220,
      conflict: 420,
      source: 560,
    };

    const rfNodes: Node[] = [];
    Object.entries(groups).forEach(([ntype, list]) => {
      list.forEach((n, idx) => {
        const key = ntype === "memory" ? `memory_${n.status || "current"}` : ntype;
        const palette = paletteMap[key] || paletteMap.memory_historical;
        rfNodes.push({
          id: n.id,
          position: { x: 60 + idx * 250, y: rowY[ntype] ?? 200 },
          data: { label: n.label, raw: n },
          style: {
            background: palette.bg,
            color: palette.text,
            border: `1.5px solid ${palette.border}`,
            borderRadius: "12px",
            padding: "8px 12px",
            fontSize: "12px",
            fontWeight: 600,
            width: 220,
          },
        });
      });
    });

    const rfEdges: Edge[] = graphData.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: e.label,
      animated: e.relationship_type === "SUPERSEDES" || e.relationship_type === "CONTRADICTS",
      style: {
        stroke:
          e.relationship_type === "CONTRADICTS"
            ? "#ef4444"
            : e.relationship_type === "SUPERSEDES"
            ? "#8b5cf6"
            : e.relationship_type === "COEXISTS_WITH"
            ? "#10b981"
            : "#64748b",
        strokeWidth: 1.8,
      },
      labelStyle: { fill: theme === "dark" ? "#cbd5e1" : "#475569", fontSize: 10, fontWeight: 600 },
    }));

    return { nodes: rfNodes, edges: rfEdges };
  }, [graphData, theme]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--mm-text)]">Interactive Memory Graph</h1>
          <p className="text-sm text-[var(--mm-text-muted)]">
            Visualize entities, current &amp; historical facts, SUPERSEDES chains, conflicts, and sources.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter graph nodes by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3 py-2 text-xs font-medium text-[var(--mm-text-secondary)]"
          >
            <option value="all">All Statuses</option>
            <option value="current">Current Only</option>
            <option value="historical">Historical Only</option>
            <option value="disputed">Disputed Only</option>
          </select>

          <label className="flex items-center gap-2 text-xs font-medium text-[var(--mm-text-secondary)]">
            <input
              type="checkbox"
              checked={includeSources}
              onChange={(e) => setIncludeSources(e.target.checked)}
            />
            <span>Show Sources</span>
          </label>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <InteractiveCard interactive={false} className="h-[560px] overflow-hidden lg:col-span-3">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            fitView
            onNodeClick={(_ev, node) => {
              const raw = (node.data as { raw?: GraphNodeData })?.raw;
              if (raw) setSelectedNode(raw);
            }}
          >
            <Background color={theme === "dark" ? "#1e293b" : "#cbd5e1"} gap={20} />
            <Controls />
            <MiniMap
              nodeColor="#22d3ee"
              maskColor={theme === "dark" ? "rgba(6, 10, 20, 0.72)" : "rgba(241, 245, 249, 0.72)"}
            />
          </ReactFlow>
        </InteractiveCard>

        <InteractiveCard className="p-4 space-y-4 text-xs">
          <div>
            <h2 className="text-sm font-bold text-[var(--mm-text)]">Graph Telemetry</h2>
            <div className="mt-2 space-y-1 text-[var(--mm-text-secondary)]">
              <div>Nodes: {graphData?.stats.node_count ?? 0}</div>
              <div>Edges: {graphData?.stats.edge_count ?? 0}</div>
              <div>Current: {graphData?.stats.current_memories ?? 0}</div>
              <div>Historical: {graphData?.stats.historical_memories ?? 0}</div>
              <div>Disputed: {graphData?.stats.disputed_memories ?? 0}</div>
            </div>
          </div>

          <div className="border-t border-[var(--mm-border)] pt-3">
            <h3 className="mb-2 font-bold text-[var(--mm-text)]">Selected Node</h3>
            {selectedNode ? (
              <div className="space-y-1.5 text-[var(--mm-text-secondary)]">
                <div><span className="text-[var(--mm-text-muted)]">Type:</span> {selectedNode.node_type}</div>
                <div><span className="text-[var(--mm-text-muted)]">Label:</span> {selectedNode.label}</div>
                {selectedNode.status && (
                  <div><span className="text-[var(--mm-text-muted)]">Status:</span> {selectedNode.status}</div>
                )}
                <pre className="mt-2 max-h-60 overflow-auto rounded-xl border border-[var(--mm-border)] bg-[var(--mm-bg)] p-2.5 text-[11px] text-[var(--mm-cyan)]">
                  {JSON.stringify(selectedNode.data, null, 2)}
                </pre>
              </div>
            ) : (
              <p className="text-[var(--mm-text-muted)]">Click any node in the graph to inspect details.</p>
            )}
          </div>
        </InteractiveCard>
      </div>
    </div>
  );
};

export default MemoryGraphPage;
