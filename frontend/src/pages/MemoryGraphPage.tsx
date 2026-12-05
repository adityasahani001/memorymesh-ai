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

const NODE_COLORS: Record<string, { bg: string; border: string }> = {
  entity: { bg: "#1e1b4b", border: "#818cf8" },
  memory_current: { bg: "#064e3b", border: "#34d399" },
  memory_historical: { bg: "#1e293b", border: "#64748b" },
  memory_disputed: { bg: "#4c0519", border: "#fb7185" },
  source: { bg: "#0c4a6e", border: "#38bdf8" },
  conflict: { bg: "#451a03", border: "#fbbf24" },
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
        const key =
          ntype === "memory" ? `memory_${n.status || "current"}` : ntype;
        const palette = NODE_COLORS[key] || NODE_COLORS.memory_historical;
        rfNodes.push({
          id: n.id,
          position: { x: 60 + idx * 250, y: rowY[ntype] ?? 200 },
          data: { label: n.label, raw: n },
          style: {
            background: palette.bg,
            color: "#f8fafc",
            border: `1.5px solid ${palette.border}`,
            borderRadius: "10px",
            padding: "8px 12px",
            fontSize: "12px",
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
            ? "#fb7185"
            : e.relationship_type === "SUPERSEDES"
            ? "#818cf8"
            : e.relationship_type === "COEXISTS_WITH"
            ? "#2dd4bf"
            : "#64748b",
        strokeWidth: 1.8,
      },
      labelStyle: { fill: "#cbd5e1", fontSize: 10 },
    }));

    return { nodes: rfNodes, edges: rfEdges };
  }, [graphData]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Interactive Memory Graph</h1>
          <p className="text-sm text-slate-400">
            Visualize entities, current &amp; historical facts, SUPERSEDES chains, conflicts, and sources.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="current">Current Only</option>
            <option value="historical">Historical Only</option>
            <option value="disputed">Disputed Only</option>
          </select>

          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={includeSources}
              onChange={(e) => setIncludeSources(e.target.checked)}
              className="rounded border-slate-700 bg-slate-900"
            />
            <span>Show Sources</span>
          </label>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <div className="lg:col-span-3 h-[560px] rounded-xl border border-slate-800 bg-slate-950 overflow-hidden">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            fitView
            onNodeClick={(_ev, node) => {
              const raw = (node.data as { raw?: GraphNodeData })?.raw;
              if (raw) setSelectedNode(raw);
            }}
          >
            <Background color="#1e293b" gap={20} />
            <Controls />
            <MiniMap nodeColor="#38bdf8" maskColor="rgba(9, 13, 22, 0.7)" />
          </ReactFlow>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-4 text-xs">
          <div>
            <h2 className="text-sm font-semibold text-white">Graph Telemetry</h2>
            <div className="mt-2 space-y-1 text-slate-300">
              <div>Nodes: {graphData?.stats.node_count ?? 0}</div>
              <div>Edges: {graphData?.stats.edge_count ?? 0}</div>
              <div>Current: {graphData?.stats.current_memories ?? 0}</div>
              <div>Historical: {graphData?.stats.historical_memories ?? 0}</div>
              <div>Disputed: {graphData?.stats.disputed_memories ?? 0}</div>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-3">
            <h3 className="font-semibold text-white mb-2">Selected Node</h3>
            {selectedNode ? (
              <div className="space-y-1.5 text-slate-300">
                <div><span className="text-slate-400">Type:</span> {selectedNode.node_type}</div>
                <div><span className="text-slate-400">Label:</span> {selectedNode.label}</div>
                {selectedNode.status && (
                  <div><span className="text-slate-400">Status:</span> {selectedNode.status}</div>
                )}
                <pre className="mt-2 max-h-60 overflow-auto rounded bg-slate-950 p-2 text-[11px] text-sky-300">
                  {JSON.stringify(selectedNode.data, null, 2)}
                </pre>
              </div>
            ) : (
              <p className="text-slate-400">Click any node in the graph to inspect details.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
