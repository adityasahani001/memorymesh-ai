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

const NODE_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  entity: { bg: "#eef2ff", border: "#6366f1", text: "#312e81" },
  memory_current: { bg: "#ecfdf5", border: "#10b981", text: "#064e3b" },
  memory_historical: { bg: "#f1f5f9", border: "#94a3b8", text: "#334155" },
  memory_disputed: { bg: "#fff1f2", border: "#f43f5e", text: "#881337" },
  source: { bg: "#f0f9ff", border: "#0ea5e9", text: "#0c4a6e" },
  conflict: { bg: "#fffbeb", border: "#f59e0b", text: "#78350f" },
};

export const MemoryGraphPage: React.FC = () => {
  const [graphData, setGraphData] = useState<MemoryGraphResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [includeSources, setIncludeSources] = useState(true);
  const [selectedNode, setSelectedNode] = useState<GraphNodeData | null>(null);

  useEffect(() => {
    api.getGraph(statusFilter, includeSources).then(setGraphData);
  }, [statusFilter, includeSources]);

  const { nodes, edges } = useMemo(() => {
    if (!graphData) return { nodes: [] as Node[], edges: [] as Edge[] };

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
        const palette = NODE_COLORS[key] || NODE_COLORS.memory_historical;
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
            boxShadow: "0 1px 3px rgba(15, 23, 42, 0.08)",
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
            ? "#f43f5e"
            : e.relationship_type === "SUPERSEDES"
            ? "#6366f1"
            : e.relationship_type === "COEXISTS_WITH"
            ? "#0d9488"
            : "#94a3b8",
        strokeWidth: 1.8,
      },
      labelStyle: { fill: "#475569", fontSize: 10, fontWeight: 600 },
    }));

    return { nodes: rfNodes, edges: rfEdges };
  }, [graphData]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Interactive Memory Graph</h1>
          <p className="text-sm text-slate-500">
            Visualize entities, current &amp; historical facts, SUPERSEDES chains, conflicts, and sources.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs"
          >
            <option value="all">All Statuses</option>
            <option value="current">Current Only</option>
            <option value="historical">Historical Only</option>
            <option value="disputed">Disputed Only</option>
          </select>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={includeSources}
              onChange={(e) => setIncludeSources(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Show Sources</span>
          </label>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <div className="lg:col-span-3 h-[560px] rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            fitView
            onNodeClick={(_ev, node) => {
              const raw = (node.data as { raw?: GraphNodeData })?.raw;
              if (raw) setSelectedNode(raw);
            }}
          >
            <Background color="#cbd5e1" gap={20} />
            <Controls />
            <MiniMap nodeColor="#6366f1" maskColor="rgba(241, 245, 249, 0.7)" />
          </ReactFlow>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4 text-xs">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Graph Telemetry</h2>
            <div className="mt-2 space-y-1 text-slate-600">
              <div>Nodes: {graphData?.stats.node_count ?? 0}</div>
              <div>Edges: {graphData?.stats.edge_count ?? 0}</div>
              <div>Current: {graphData?.stats.current_memories ?? 0}</div>
              <div>Historical: {graphData?.stats.historical_memories ?? 0}</div>
              <div>Disputed: {graphData?.stats.disputed_memories ?? 0}</div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <h3 className="font-bold text-slate-900 mb-2">Selected Node</h3>
            {selectedNode ? (
              <div className="space-y-1.5 text-slate-600">
                <div><span className="text-slate-400">Type:</span> {selectedNode.node_type}</div>
                <div><span className="text-slate-400">Label:</span> {selectedNode.label}</div>
                {selectedNode.status && (
                  <div><span className="text-slate-400">Status:</span> {selectedNode.status}</div>
                )}
                <pre className="mt-2 max-h-60 overflow-auto rounded-xl bg-slate-900 p-2.5 text-[11px] text-sky-200">
                  {JSON.stringify(selectedNode.data, null, 2)}
                </pre>
              </div>
            ) : (
              <p className="text-slate-500">Click any node in the graph to inspect details.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
