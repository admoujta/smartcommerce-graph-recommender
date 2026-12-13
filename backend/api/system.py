import logging
from time import perf_counter
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from neo4j import Query
from neo4j.exceptions import DriverError, Neo4jError
from pymongo.errors import PyMongoError
from pydantic import ValidationError

from backend.api.dependencies import Databases
from backend.config.settings import ROOT
from backend.models.schemas import Benchmarks, DependencyStatus, Evaluation, SystemStatus
from backend.repositories.connections import Connections, DatabaseUnavailable
from backend.services.benchmarks import mongo_benchmarks, neo_benchmarks
from backend.shop.auth import administrator

router = APIRouter(tags=["Experiments and system"])
logger = logging.getLogger(__name__)
DatabaseName = Literal["mongodb", "neo4j"]


def probe(databases: Connections, name: DatabaseName) -> DependencyStatus:
    start = perf_counter()
    try:
        if name == "mongodb":
            databases.documents.command("ping")
        else:
            with databases.graph_session() as session:
                session.run(Query("RETURN 1", timeout=3)).consume()
    except (DatabaseUnavailable, PyMongoError, DriverError, Neo4jError) as error:
        logger.warning("Health check failed for %s (%s)", name, type(error).__name__)
        return DependencyStatus(status="unavailable", latency_ms=round((perf_counter() - start) * 1000, 2))
    return DependencyStatus(status="ok", latency_ms=round((perf_counter() - start) * 1000, 2))


@router.get("/health", responses={503: {"model": SystemStatus}})
def health(databases: Databases, response: Response) -> SystemStatus:
    mongodb = probe(databases, "mongodb")
    neo4j = probe(databases, "neo4j")
    healthy = mongodb.status == neo4j.status == "ok"
    if not healthy:
        response.status_code = 503
    return SystemStatus(status="ok" if healthy else "degraded", mongodb=mongodb, neo4j=neo4j)


@router.get("/health/{database}", responses={503: {"model": DependencyStatus}})
def database_health(database: DatabaseName, databases: Databases, response: Response) -> DependencyStatus:
    status = probe(databases, database)
    if status.status != "ok":
        response.status_code = 503
    return status


@router.get("/evaluation", dependencies=[Depends(administrator)])
def evaluation() -> Evaluation:
    """Serve the stored temporal evaluation, with no live recomputation."""
    try:
        source = ROOT / "datasets" / "processed" / "evaluation_results.json"
        return Evaluation.model_validate_json(source.read_text(encoding="utf-8"))
    except (OSError, ValidationError) as error:
        logger.error("Evaluation artifact unavailable (%s)", type(error).__name__)
        raise HTTPException(503, "Evaluation results are unavailable") from None


@router.get("/benchmarks/{database}", dependencies=[Depends(administrator)])
def benchmarks(database: DatabaseName, databases: Databases) -> Benchmarks:
    """Measure scan, planner-selected and forced-index variants against current data."""
    if database == "mongodb":
        return mongo_benchmarks(databases.documents)
    with databases.graph_session() as session:
        return neo_benchmarks(session)
