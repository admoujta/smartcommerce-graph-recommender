from typing import Any

from neo4j import Query, Session
from neo4j.graph import Node, Path, Relationship
from neo4j.time import Date, DateTime, Duration, Time

from backend.models.schemas import EntityType, Graph, GraphEdge, GraphNode, GraphStats, RelationshipType

ENTITY_KEYS = {
    "Customer": "customer_id",
    "Product": "product_id",
    "Order": "order_id",
    "Review": "review_id",
    "Category": "category_id",
    "Brand": "brand_id",
}


def graph_properties(entity: Node | Relationship) -> dict[str, Any]:
    return {
        key: value.iso_format() if isinstance(value, (Date, DateTime, Duration, Time)) else value
        for key, value in entity.items()
    }


def node_record(node: Node) -> GraphNode:
    kind = next(kind for kind in ENTITY_KEYS if kind in node.labels)
    properties = graph_properties(node)
    node_id = properties[ENTITY_KEYS[kind]]
    return GraphNode(id=node_id, type=kind, label=properties.get("name", node_id), properties=properties)


def edge_record(edge: Relationship) -> GraphEdge:
    return GraphEdge(
        id=edge.element_id,
        type=edge.type,
        source=node_record(edge.start_node).id,
        target=node_record(edge.end_node).id,
        properties=graph_properties(edge),
    )


def graph_from_paths(root: Node, paths: list[Path], limit: int, *, include_paths: bool = False) -> Graph:
    root_record = node_record(root)
    nodes = {root_record.id: root_record}
    edges = {}
    path_ids = []
    for path in paths[:limit]:
        records = [node_record(node) for node in path.nodes]
        nodes.update((node.id, node) for node in records)
        for relationship in path.relationships:
            record = edge_record(relationship)
            edges[record.id] = record
        if include_paths:
            path_ids.append([node.id for node in records])
    return Graph(
        root_id=root_record.id,
        nodes=list(nodes.values()),
        edges=list(edges.values()),
        paths=path_ids,
        truncated=len(paths) > limit,
    )


class NeoRepository:
    def __init__(self, session: Session):
        self.session = session

    def stats(self) -> GraphStats:
        node_types = dict(self.session.run(
            Query("MATCH (n) WHERE any(label IN labels(n) WHERE label IN $labels) RETURN head(labels(n)) AS label, count(*) AS total", timeout=5), labels=list(ENTITY_KEYS),
        ).values())
        relationship_types = dict(self.session.run(
            Query("MATCH ()-[r]->() WHERE type(r) IN $types RETURN type(r) AS label, count(*) AS total", timeout=5),
            types=list(RelationshipType),
        ).values())
        return GraphStats(
            nodes=sum(node_types.values()),
            relationships=sum(relationship_types.values()),
            node_types=node_types,
            relationship_types=relationship_types,
        )

    def neighborhood(
        self, kind: EntityType, entity_id: str, types: list[RelationshipType], limit: int,
    ) -> Graph | None:
        # Labels and property identifiers come from the enum and internal map.
        key = ENTITY_KEYS[kind]
        query = f"""
        MATCH (root:{kind.value} {{{key}: $entity_id}})
        CALL (root) {{
          UNWIND $types AS relationship_type
          CALL (root, relationship_type) {{
            MATCH path = (root)-[r]-(peer)
            WHERE type(r) = relationship_type
            RETURN path ORDER BY elementId(r) LIMIT $window
          }}
          WITH relationship_type, collect(path) AS paths
          UNWIND range(0, size(paths) - 1) AS rank
          WITH rank, relationship_type, paths[rank] AS path
          ORDER BY rank, relationship_type LIMIT $window
          RETURN collect(path) AS paths
        }}
        RETURN root, paths
        """
        row = self.session.run(
            Query(query, timeout=5),
            entity_id=entity_id,
            types=[kind.value for kind in types],
            window=limit + 1,
        ).single()
        return graph_from_paths(row["root"], row["paths"], limit) if row else None

    def recommendation_paths(
        self, customer_id: str, product_id: str, limit: int, neighbor_ids: list[str] | None,
    ) -> Graph | None:
        query = """
        MATCH (root:Customer {customer_id: $customer_id}), (candidate:Product {product_id: $product_id})
        CALL (root, candidate) {
          MATCH path = (root)-[:PURCHASED]->(shared:Product)
                       <-[:PURCHASED]-(peer:Customer)-[:PURCHASED]->(candidate)
          WHERE root <> peer
            AND candidate.stock > 0
            AND NOT EXISTS { MATCH (root)-[:PURCHASED]->(candidate) }
            AND ($neighbors IS NULL OR peer.customer_id IN $neighbors)
          WITH path, peer, shared
          ORDER BY peer.customer_id, shared.product_id LIMIT $window
          RETURN collect(path) AS paths
        }
        RETURN root, paths
        """
        row = self.session.run(
            Query(query, timeout=5),
            customer_id=customer_id, product_id=product_id, window=limit + 1, neighbors=neighbor_ids,
        ).single()
        return graph_from_paths(row["root"], row["paths"], limit, include_paths=True) if row else None
