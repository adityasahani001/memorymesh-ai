"""NetworkX-backed Memory Graph builder returning React Flow compatible nodes and edges."""

from __future__ import annotations

from typing import Optional

import networkx as nx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.entity import Entity
from app.models.memory import Conflict, ConflictMemory, Memory, MemoryRelationship, MemorySource
from app.models.source import Source
from app.schemas.graph import GraphEdge, GraphNode, MemoryGraphResponse


def build_memory_graph(
    db: Session,
    owner_id: str,
    status_filter: Optional[str] = None,
    entity_id: Optional[str] = None,
    include_sources: bool = True,
) -> MemoryGraphResponse:
    """Build an explainable NetworkX graph of entities, memories, relationships, conflicts, and sources."""
    graph = nx.DiGraph()
    nodes: dict[str, GraphNode] = {}
    edges: list[GraphEdge] = []

    mem_stmt = select(Memory).where(Memory.owner_id == owner_id)
    if status_filter and status_filter != "all":
        mem_stmt = mem_stmt.where(Memory.status == status_filter)
    if entity_id:
        mem_stmt = mem_stmt.where(Memory.entity_id == entity_id)

    memories = list(db.scalars(mem_stmt).all())
    memory_ids = {m.id for m in memories}

    entities = list(db.scalars(select(Entity).where(Entity.owner_id == owner_id)).all())
    entity_map = {e.id: e for e in entities}

    for mem in memories:
        m_node_id = f"memory:{mem.id}"
        ctx_str = ", ".join(f"{k}={v}" for k, v in (mem.context or {}).items())
        label = f"{mem.attribute}: {mem.value}" + (f" [{ctx_str}]" if ctx_str else "")
        graph.add_node(m_node_id, node_type="memory", status=mem.status)
        nodes[m_node_id] = GraphNode(
            id=m_node_id,
            node_type="memory",
            label=label,
            status=mem.status,
            data={
                "memory_id": mem.id,
                "entity_name": mem.entity_name,
                "attribute": mem.attribute,
                "value": mem.value,
                "context": mem.context,
                "status": mem.status,
                "confidence": mem.confidence,
                "language": mem.language,
                "valid_from": mem.valid_from.isoformat() if mem.valid_from else None,
                "valid_to": mem.valid_to.isoformat() if mem.valid_to else None,
            },
        )

        if mem.entity_id and mem.entity_id in entity_map:
            ent = entity_map[mem.entity_id]
            e_node_id = f"entity:{ent.id}"
            if e_node_id not in nodes:
                graph.add_node(e_node_id, node_type="entity")
                nodes[e_node_id] = GraphNode(
                    id=e_node_id,
                    node_type="entity",
                    label=ent.name,
                    status="entity",
                    data={"entity_id": ent.id, "entity_type": ent.entity_type, "name": ent.name},
                )
            graph.add_edge(e_node_id, m_node_id, relationship_type="HAS_MEMORY")
            edges.append(
                GraphEdge(
                    id=f"edge:{ent.id}:{mem.id}",
                    source=e_node_id,
                    target=m_node_id,
                    relationship_type="HAS_MEMORY",
                    label=mem.attribute,
                )
            )

    # Relationships between memories
    rels = list(
        db.scalars(
            select(MemoryRelationship).where(MemoryRelationship.owner_id == owner_id)
        ).all()
    )
    for rel in rels:
        if rel.source_memory_id in memory_ids and rel.target_memory_id in memory_ids:
            src_id = f"memory:{rel.source_memory_id}"
            tgt_id = f"memory:{rel.target_memory_id}"
            graph.add_edge(src_id, tgt_id, relationship_type=rel.relationship_type)
            edges.append(
                GraphEdge(
                    id=f"rel:{rel.id}",
                    source=src_id,
                    target=tgt_id,
                    relationship_type=rel.relationship_type,
                    label=rel.relationship_type,
                    metadata=rel.metadata_ or {},
                )
            )

    # Sources
    if include_sources and memory_ids:
        src_links = db.execute(
            select(MemorySource, Source)
            .join(Source, Source.id == MemorySource.source_id)
            .where(MemorySource.memory_id.in_(memory_ids))
        ).all()
        for link, src in src_links:
            s_node_id = f"source:{src.id}"
            m_node_id = f"memory:{link.memory_id}"
            if s_node_id not in nodes:
                graph.add_node(s_node_id, node_type="source")
                nodes[s_node_id] = GraphNode(
                    id=s_node_id,
                    node_type="source",
                    label=f"{src.source_type} ({src.original_language})",
                    status=src.processing_status,
                    data={
                        "source_id": src.id,
                        "source_type": src.source_type,
                        "reliability_score": src.reliability_score,
                        "original_content": src.original_content[:300],
                    },
                )
            graph.add_edge(m_node_id, s_node_id, relationship_type="EVIDENCED_BY")
            edges.append(
                GraphEdge(
                    id=f"src:{link.memory_id}:{src.id}",
                    source=m_node_id,
                    target=s_node_id,
                    relationship_type="EVIDENCED_BY",
                    label=link.evidence_type,
                )
            )

    # Conflicts
    conflicts = list(db.scalars(select(Conflict).where(Conflict.owner_id == owner_id)).all())
    for conf in conflicts:
        cm_rows = list(
            db.scalars(select(ConflictMemory).where(ConflictMemory.conflict_id == conf.id)).all()
        )
        linked = [cm for cm in cm_rows if cm.memory_id in memory_ids]
        if not linked:
            continue
        c_node_id = f"conflict:{conf.id}"
        graph.add_node(c_node_id, node_type="conflict", status=conf.status)
        nodes[c_node_id] = GraphNode(
            id=c_node_id,
            node_type="conflict",
            label=f"Conflict ({conf.status})",
            status=conf.status,
            data={
                "conflict_id": conf.id,
                "conflict_type": conf.conflict_type,
                "status": conf.status,
                "reason": conf.reason,
                "suggested_decision": conf.suggested_decision,
            },
        )
        for cm in linked:
            m_node_id = f"memory:{cm.memory_id}"
            graph.add_edge(c_node_id, m_node_id, relationship_type="INVOLVES")
            edges.append(
                GraphEdge(
                    id=f"conf:{conf.id}:{cm.memory_id}",
                    source=c_node_id,
                    target=m_node_id,
                    relationship_type="INVOLVES",
                    label=cm.role,
                )
            )

    undirected = graph.to_undirected()
    return MemoryGraphResponse(
        nodes=list(nodes.values()),
        edges=edges,
        stats={
            "node_count": graph.number_of_nodes(),
            "edge_count": graph.number_of_edges(),
            "connected_components": nx.number_connected_components(undirected) if graph.number_of_nodes() else 0,
            "current_memories": sum(1 for m in memories if m.status == "current"),
            "historical_memories": sum(1 for m in memories if m.status in ("historical", "superseded")),
            "disputed_memories": sum(1 for m in memories if m.status == "disputed"),
        },
    )
