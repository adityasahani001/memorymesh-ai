import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Background,
  Controls,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Database, ExternalLink, Info, RefreshCw } from "lucide-react";
import { api } from "../api/client";
import type { GraphNodeData, MemoryGraphResponse } from "../api/types";
import { InteractiveCard } from "../components/InteractiveCard";
import { StatusBadge } from "../components/StatusBadge";
import { useTheme } from "../context/ThemeContext";

const LIGHT_PALETTE: Record<string, { bg: string; border: string; text: string; dashed?: boolean }> = {
  entity: { bg: "#EAF1F5", border: "#426B83", text: "#20242B" },
  memory_current: { bg: "#FFFFFF", border: "#398064", text: "#20242B" },
  memory_historical: { bg: "#F7F7F4", border: "#9CA3AF", text: "#737B85", dashed: true },
  memory_disputed: { bg: "#FFF7F7", border: "#C05B5B", text: "#20242B" },
  conflict: { bg: "#FEF9EE", border: "#B98235", text: "#20242B" },
  source: { bg: "#FFFFFF", border: "#CBD5E1", text: "#4B525C" },
};

const DARK_PALETTE: Record<string, { bg: string; border: string; text: string; dashed?: boolean }> = {
  entity: { bg: "#1B2A38", border: "#6D9BB5", text: "#F1F2F4" },
  memory_current: { bg: "#1B2E26", border: "#4FA381", text: "#E6F4EE" },
  memory_historical: { bg: "#1C2026", border: "#4B5563", text: "#9CA3AF", dashed: true },
  memory_disputed: { bg: "#2E1C1E", border: "#D67171", text: "#FCE8E8" },
  conflict: { bg: "#2E2416", border: "#D49A45", text: "#FBF1DF" },
  source: { bg: "#1F242C", border: "#3B4453", text: "#CBD2DA" },
};

function edgeColor(relType: string, isDark: boolean): string {
  switch (relType) {
    case "CONTRADICTS":
    case "INVOLVES":
      return isDark ? "#D67171" : "#C05B5B";
    case "SUPERSEDES":
      return isDark ? "#D49A45" : "#B98235";
    case "COEXISTS_WITH":
      return isDark ? "#4FA381" : "#398064";
    case "HAS_MEMORY":
      return isDark ? "#6D9BB5" : "#426B83";
    default:
      return isDark ? "#64748B" : "#94A3B8";
  }
}

export const MemoryGraphPage: React.FC = () => {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [graphData, setGraphData] = useState<MemoryGraphResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [entityFocus, setEntityFocus] = useState("all");
  const [includeSources, setIncludeSources] = useState(true);
  const [selectedNode, setSelectedNode] = useState<GraphNodeData | null>(null);

  const fetchGraph = useCallback(
    async (cancelledRef?: { current: boolean }) => {
      setLoading(true);
      setError("");
      try {
        const data = await api.getGraph(statusFilter, includeSources);
        if (!cancelledRef?.current) setGraphData(data);
      } catch (err) {
        if (!cancelledRef?.current) {
          setError(err instanceof Error ? err.message : "Failed to load memory graph.");
        }
      } finally {
        if (!cancelledRef?.current) setLoading(false);
      }
    },
    [statusFilter, includeSources]
  );

  useEffect(() => {
    const cancelledRef = { current: false };
    fetchGraph(cancelledRef);
    return () => {
      cancelledRef.current = true;
    };
  }, [fetchGraph]);

  const handleLoadGeneralDataset = async () => {
    setSeeding(true);
    setError("");
    try {
      await api.seedGeneralDataset();
      await fetchGraph();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load general dataset.");
    } finally {
      setSeeding(false);
    }
  };

  // Unique entities for focused inspection
  const entityOptions = useMemo(() => {
    if (!graphData) return [] as Array<{ id: string; label: string }>;
    return graphData.nodes
      .filter((n) => n.node_type === "entity")
      .map((n) => ({ id: n.id, label: n.label }));
  }, [graphData]);

  // Swimlane layout grouped by entity so nodes show a clean left-to-right story:
  // Entity Hub -> Memories (Current / Historical / Disputed) -> Conflicts -> Sources
  const { nodes, edges } = useMemo(() => {
    if (!graphData) return { nodes: [] as Node[], edges: [] as Edge[] };
    const paletteMap = isDark ? DARK_PALETTE : LIGHT_PALETTE;

    const allNodesById = new Map(graphData.nodes.map((n) => [n.id, n]));
    const allowedNodeIds = new Set<string>();

    if (entityFocus === "all") {
      graphData.nodes.forEach((n) => allowedNodeIds.add(n.id));
    } else {
      allowedNodeIds.add(entityFocus);
      // Add memories connected to focused entity
      const attachedMemIds = new Set<string>();
      graphData.edges.forEach((e) => {
        if (e.source === entityFocus && e.target.startsWith("memory:")) {
          allowedNodeIds.add(e.target);
          attachedMemIds.add(e.target);
        }
      });
      // Add conflicts & sources linked to those memories
      graphData.edges.forEach((e) => {
        if (attachedMemIds.has(e.source) || attachedMemIds.has(e.target)) {
          allowedNodeIds.add(e.source);
          allowedNodeIds.add(e.target);
        }
      });
    }

    const filteredNodes = graphData.nodes.filter((n) => allowedNodeIds.has(n.id));
    const filteredEdges = graphData.edges.filter(
      (e) => allowedNodeIds.has(e.source) && allowedNodeIds.has(e.target)
    );

    // Map each memory to its parent entity id (fallback: "_unscoped")
    const memToEntity = new Map<string, string>();
    filteredEdges.forEach((e) => {
      if (e.relationship_type === "HAS_MEMORY") {
        memToEntity.set(e.target, e.source);
      }
    });

    const entityHubIds = filteredNodes.filter((n) => n.node_type === "entity").map((n) => n.id);
    const laneOrder = [...entityHubIds];
    const hasUnscopedMem = filteredNodes.some(
      (n) => n.node_type === "memory" && !memToEntity.has(n.id)
    );
    if (hasUnscopedMem) laneOrder.push("_unscoped");

    // Assign nodes into swimlanes
    const lanes = new Map<
      string,
      { entity?: GraphNodeData; memories: GraphNodeData[]; conflicts: GraphNodeData[]; sources: GraphNodeData[] }
    >();
    laneOrder.forEach((lid) =>
      lanes.set(lid, {
        entity: lid !== "_unscoped" ? allNodesById.get(lid) : undefined,
        memories: [],
        conflicts: [],
        sources: [],
      })
    );

    const assignedConflicts = new Set<string>();
    const assignedSources = new Set<string>();

    filteredNodes.forEach((n) => {
      if (n.node_type === "memory") {
        const lid = memToEntity.get(n.id) || "_unscoped";
        lanes.get(lid)?.memories.push(n);
      }
    });

    filteredEdges.forEach((e) => {
      const memId = e.source.startsWith("memory:")
        ? e.source
        : e.target.startsWith("memory:")
        ? e.target
        : null;
      if (!memId) return;
      const lid = memToEntity.get(memId) || "_unscoped";
      const lane = lanes.get(lid);
      if (!lane) return;
      if (e.source.startsWith("conflict:") && !assignedConflicts.has(e.source)) {
        const cNode = allNodesById.get(e.source);
        if (cNode) {
          lane.conflicts.push(cNode);
          assignedConflicts.add(e.source);
        }
      }
      if (e.target.startsWith("source:") && !assignedSources.has(e.target)) {
        const sNode = allNodesById.get(e.target);
        if (sNode) {
          lane.sources.push(sNode);
          assignedSources.add(e.target);
        }
      }
    });

    const rfNodes: Node[] = [];
    let currentY = 36;

    laneOrder.forEach((lid) => {
      const lane = lanes.get(lid);
      if (!lane) return;
      const rowCount = Math.max(
        1,
        lane.memories.length,
        lane.conflicts.length,
        lane.sources.length
      );
      const laneHeight = Math.max(120, rowCount * 86);
      const centerY = currentY + Math.max(0, (laneHeight - 64) / 2);

      if (lane.entity) {
        const pal = paletteMap.entity;
        rfNodes.push({
          id: lane.entity.id,
          position: { x: 30, y: centerY },
          sourcePosition: Position.Right,
          targetPosition: Position.Left,
          data: { label: `Entity: ${lane.entity.label}`, raw: lane.entity },
          style: {
            background: pal.bg,
            color: pal.text,
            border: `2px solid ${pal.border}`,
            borderRadius: "10px",
            padding: "10px 14px",
            fontSize: "12px",
            fontWeight: 700,
            width: 190,
          },
        });
      }

      lane.memories.forEach((n, idx) => {
        const key = `memory_${n.status || "current"}`;
        const pal = paletteMap[key] || paletteMap.memory_historical;
        rfNodes.push({
          id: n.id,
          position: { x: 290, y: currentY + idx * 84 },
          sourcePosition: Position.Right,
          targetPosition: Position.Left,
          data: { label: n.label, raw: n },
          style: {
            background: pal.bg,
            color: pal.text,
            border: `1.5px ${pal.dashed ? "dashed" : "solid"} ${pal.border}`,
            borderRadius: "10px",
            padding: "8px 12px",
            fontSize: "12px",
            fontWeight: 600,
            width: 260,
          },
        });
      });

      lane.conflicts.forEach((n, idx) => {
        const pal = paletteMap.conflict;
        rfNodes.push({
          id: n.id,
          position: { x: 630, y: currentY + idx * 96 },
          sourcePosition: Position.Left,
          targetPosition: Position.Left,
          data: { label: n.label, raw: n },
          style: {
            background: pal.bg,
            color: pal.text,
            border: `1.5px solid ${pal.border}`,
            borderRadius: "10px",
            padding: "8px 12px",
            fontSize: "12px",
            fontWeight: 700,
            width: 190,
          },
        });
      });

      lane.sources.forEach((n, idx) => {
        const pal = paletteMap.source;
        rfNodes.push({
          id: n.id,
          position: { x: 890, y: currentY + idx * 74 },
          sourcePosition: Position.Left,
          targetPosition: Position.Left,
          data: { label: n.label, raw: n },
          style: {
            background: pal.bg,
            color: pal.text,
            border: `1px solid ${pal.border}`,
            borderRadius: "10px",
            padding: "7px 12px",
            fontSize: "11px",
            fontWeight: 600,
            width: 195,
          },
        });
      });

      currentY += laneHeight + 36;
    });

    const rfEdges: Edge[] = filteredEdges.map((e) => {
      const stroke = edgeColor(e.relationship_type, isDark);
      return {
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label,
        animated: e.relationship_type === "SUPERSEDES" || e.relationship_type === "CONTRADICTS",
        style: {
          stroke,
          strokeWidth: e.relationship_type === "SUPERSEDES" || e.relationship_type === "CONTRADICTS" ? 2.2 : 1.5,
        },
        labelStyle: {
          fill: isDark ? "#CBD2DA" : "#4B525C",
          fontSize: 10,
          fontWeight: 600,
        },
        labelBgStyle: {
          fill: isDark ? "#191D23" : "#FFFFFF",
          fillOpacity: 0.9,
        },
      };
    });

    return { nodes: rfNodes, edges: rfEdges };
  }, [graphData, entityFocus, isDark]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--mm-text)]">Interactive Memory Graph</h1>
          <p className="text-sm text-[var(--mm-text-muted)]">
            Left-to-right map of entities, active vs. historical facts (SUPERSEDES), conflicts, and source provenance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadGeneralDataset}
            disabled={seeding}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--mm-cyan)] transition hover:opacity-90 disabled:opacity-50"
          >
            <Database className="h-3.5 w-3.5" />
            <span>{seeding ? "Loading Dataset..." : "Load General Dataset"}</span>
          </button>

          <select
            aria-label="Focus graph on specific entity"
            value={entityFocus}
            onChange={(e) => setEntityFocus(e.target.value)}
            className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--mm-text-secondary)]"
          >
            <option value="all">All Entities ({entityOptions.length})</option>
            {entityOptions.map((ent) => (
              <option key={ent.id} value={ent.id}>
                {ent.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter graph nodes by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--mm-text-secondary)]"
          >
            <option value="all">All Statuses</option>
            <option value="current">Current Only</option>
            <option value="historical">Historical Only</option>
            <option value="disputed">Disputed Only</option>
          </select>

          <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--mm-text-secondary)]">
            <input
              type="checkbox"
              checked={includeSources}
              onChange={(e) => setIncludeSources(e.target.checked)}
            />
            <span>Sources</span>
          </label>

          <button
            type="button"
            onClick={() => fetchGraph()}
            title="Refresh graph"
            aria-label="Refresh graph"
            className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] p-1.5 text-[var(--mm-text-muted)] hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-text)]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Plain-English Legend Strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[10px] border border-[var(--mm-border)] bg-[var(--mm-surface)] px-4 py-2.5 text-[11px] text-[var(--mm-text-secondary)]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--mm-text)]">
          <Info className="h-3.5 w-3.5 text-[var(--mm-cyan)]" />
          What this visualizes:
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border" style={{ borderColor: "var(--mm-cyan)", backgroundColor: "var(--mm-cyan-soft)" }} />
          Entity Hub
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border-2" style={{ borderColor: "var(--mm-emerald)" }} />
          Current Valid Fact
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-[var(--mm-text-muted)]" />
          Historical Preserved (SUPERSEDES)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border-2" style={{ borderColor: "var(--mm-amber)" }} />
          Conflict / Disputed (CONTRADICTS)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-[var(--mm-border-strong)]" />
          Source Provenance
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <InteractiveCard interactive={false} className="relative h-[580px] overflow-hidden lg:col-span-3">
          {loading && !graphData ? (
            <div className="flex h-full items-center justify-center text-xs text-[var(--mm-text-muted)]">
              Loading interactive memory graph...
            </div>
          ) : error ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-xs" style={{ color: "var(--mm-rose)" }}>
              <span>{error}</span>
              <button
                type="button"
                onClick={() => fetchGraph()}
                className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] px-3 py-1.5 font-semibold text-[var(--mm-text)]"
              >
                Retry
              </button>
            </div>
          ) : nodes.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="text-sm font-semibold text-[var(--mm-text)]">Your Memory Graph is empty</div>
              <p className="max-w-md text-xs text-[var(--mm-text-muted)]">
                Add facts via Assistant Chat or load the curated 14-fact General Multi-Domain Dataset to visualize entities, temporal chains, context coexistence, and conflicts.
              </p>
              <button
                type="button"
                onClick={handleLoadGeneralDataset}
                disabled={seeding}
                className="mm-btn-primary inline-flex items-center gap-1.5 rounded-[10px] px-4 py-2 text-xs font-semibold"
              >
                <Database className="h-3.5 w-3.5" />
                <span>{seeding ? "Loading General Dataset..." : "Load General Dataset"}</span>
              </button>
            </div>
          ) : (
            <ReactFlow
              key={`rf-${nodes.length > 0 ? "ready" : "empty"}-${entityFocus}-${statusFilter}-${theme}`}
              colorMode={theme}
              nodes={nodes}
              edges={edges}
              fitView
              onNodeClick={(_ev, node) => {
                const raw = (node.data as { raw?: GraphNodeData })?.raw;
                if (raw) setSelectedNode(raw);
              }}
            >
              <Background color={isDark ? "#2C333D" : "#E5E7EB"} gap={22} />
              <Controls />
              <MiniMap
                bgColor={isDark ? "#191D23" : "#F7F7F4"}
                nodeColor={isDark ? "#6D9BB5" : "#426B83"}
                maskColor={isDark ? "rgba(20, 23, 28, 0.72)" : "rgba(241, 242, 239, 0.72)"}
                style={{
                  backgroundColor: isDark ? "#191D23" : "#F7F7F4",
                  border: "1px solid var(--mm-border)",
                  borderRadius: 10,
                }}
              />
            </ReactFlow>
          )}
        </InteractiveCard>

        <InteractiveCard interactive={false} className="space-y-4 p-4 text-xs">
          <div>
            <h2 className="text-sm font-bold text-[var(--mm-text)]">Graph Telemetry</h2>
            <div className="mt-2 divide-y divide-[var(--mm-border)] text-[var(--mm-text-secondary)]">
              <div className="flex justify-between py-1.5">
                <span>Nodes rendered</span>
                <span className="font-mono font-semibold text-[var(--mm-text)]">{nodes.length}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span>Relationships</span>
                <span className="font-mono font-semibold text-[var(--mm-text)]">{edges.length}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span>Current memories</span>
                <span className="font-mono font-semibold" style={{ color: "var(--mm-emerald)" }}>
                  {graphData?.stats.current_memories ?? 0}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span>Historical preserved</span>
                <span className="font-mono font-semibold text-[var(--mm-text-muted)]">
                  {graphData?.stats.historical_memories ?? 0}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span>Disputed</span>
                <span className="font-mono font-semibold" style={{ color: "var(--mm-rose)" }}>
                  {graphData?.stats.disputed_memories ?? 0}
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-[var(--mm-border)] pt-3 space-y-2">
            <h3 className="font-bold text-[var(--mm-text)]">Selected Node Inspector</h3>
            {selectedNode ? (
              <div className="space-y-2 text-[var(--mm-text-secondary)]">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="rounded border border-[var(--mm-border)] bg-[var(--mm-bg)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--mm-text-muted)]">
                    {selectedNode.node_type}
                  </span>
                  {selectedNode.status && <StatusBadge value={selectedNode.status} />}
                </div>
                <div className="font-semibold text-[var(--mm-text)]">{selectedNode.label}</div>

                {selectedNode.node_type === "conflict" && (
                  <Link
                    to="/conflicts?status=unresolved"
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--mm-cyan)]"
                  >
                    <span>Open Conflict Center</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                )}

                {selectedNode.node_type === "memory" && (
                  <Link
                    to={`/memories?status=${encodeURIComponent(selectedNode.status || "all")}`}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--mm-cyan)]"
                  >
                    <span>Inspect in Explorer</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                )}

                <pre className="max-h-56 overflow-auto rounded-lg border border-[var(--mm-border)] bg-[var(--mm-bg)] p-2.5 font-mono text-[10px] text-[var(--mm-text-secondary)]">
                  {JSON.stringify(selectedNode.data, null, 2)}
                </pre>
              </div>
            ) : (
              <p className="text-[var(--mm-text-muted)]">
                Click any node in the graph to inspect its value, temporal validity, source evidence, or conflict reason.
              </p>
            )}
          </div>
        </InteractiveCard>
      </div>
    </div>
  );
};

export default MemoryGraphPage;
