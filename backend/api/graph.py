from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

from backend.algorithms.graph_data import read_graph_data
from backend.algorithms.user_based import find_similar_customers
from backend.api.dependencies import Databases
from backend.models.schemas import (
    Algorithm, BusinessId, CustomerId, EntityType, Graph, GraphStats, ProductId, Recommendations, RelationshipType,
)
from backend.repositories.neo import NeoRepository
from backend.services.recommendations import rank

router = APIRouter()
Alpha = Annotated[float, Query(ge=0, le=1, description="Weight of Jaccard in the hybrid score")]


@router.get("/recommendations/{customer_id}", tags=["Recommendations"])
def recommendations(
    customer_id: CustomerId,
    databases: Databases,
    algorithm: Algorithm = Algorithm.jaccard,
    alpha: Alpha = 0.5,
    limit: Annotated[int, Query(ge=1, le=50)] = 10,
) -> Recommendations:
    """Rank in-stock, unseen products. Scores are algorithm-specific ranking values."""
    with databases.graph_session() as session:
        purchases, products = session.execute_read(read_graph_data)
    if customer_id not in purchases:
        raise HTTPException(404, "Customer not found")
    return rank(customer_id, algorithm, alpha, limit, purchases, products)


@router.get("/graph/stats", tags=["Graph"])
def graph_stats(databases: Databases) -> GraphStats:
    with databases.graph_session() as session:
        return NeoRepository(session).stats()


@router.get("/graph/neighborhood/{kind}/{entity_id}", tags=["Graph"])
def graph_neighborhood(
    kind: EntityType,
    entity_id: BusinessId,
    databases: Databases,
    limit: Annotated[int, Query(ge=1, le=80)] = 30,
    relationships: Annotated[list[RelationshipType] | None, Query(max_length=7)] = None,
) -> Graph:
    """Return a bounded one-hop neighborhood with original relationship directions."""
    with databases.graph_session() as session:
        graph = NeoRepository(session).neighborhood(
            kind, entity_id, list(dict.fromkeys(relationships or list(RelationshipType))), limit,
        )
    if graph is None:
        raise HTTPException(404, "Graph entity not found")
    return graph


@router.get("/graph/recommendation-paths/{customer_id}/{product_id}", tags=["Graph"])
def recommendation_paths(
    customer_id: CustomerId,
    product_id: ProductId,
    databases: Databases,
    algorithm: Algorithm = Algorithm.jaccard,
    alpha: Alpha = 0.5,
    limit: Annotated[int, Query(ge=1, le=20)] = 8,
) -> Graph:
    """Return examples of the purchase paths supporting a recommendation candidate."""
    with databases.graph_session() as session:
        neighbor_ids = None
        if algorithm == Algorithm.jaccard or (algorithm == Algorithm.hybrid and alpha == 1):
            purchases, _ = session.execute_read(read_graph_data)
            if customer_id not in purchases:
                raise HTTPException(404, "Customer not found")
            neighbor_ids = [row["customer_id"] for row in find_similar_customers(customer_id, purchases)]
        graph = NeoRepository(session).recommendation_paths(customer_id, product_id, limit, neighbor_ids)
    if graph is None:
        raise HTTPException(404, "Customer or product not found")
    return graph
