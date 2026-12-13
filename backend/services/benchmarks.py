import re
from collections import Counter
from datetime import datetime, timezone
from typing import Any, Iterator

from neo4j import Query, Session
from pymongo.database import Database

from backend.config.settings import ROOT
from backend.models.schemas import BenchmarkComparison, BenchmarkPlan, Benchmarks

MONGO_CASES = (
    (
        "Products by category and price", "products",
        {"category_id": "CAT001", "price": {"$gte": 1000, "$lte": 5000}},
        {"price": 1}, "idx_products_category_price",
    ),
    (
        "Customer order history", "orders", {"customer_id": "C0001"},
        {"created_at": -1}, "idx_orders_customer_date",
    ),
    ("Out-of-stock products", "products", {"stock": 0}, {}, "idx_products_stock"),
)
NEO_QUERIES = (
    "Products by category and price",
    "Out-of-stock products",
    "Completed orders in September",
)


def walk_dict(value: Any) -> Iterator[dict[str, Any]]:
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from walk_dict(child)
    elif isinstance(value, list):
        for child in value:
            yield from walk_dict(child)


def mongo_benchmarks(db: Database[dict[str, Any]]) -> Benchmarks:
    comparisons = []
    for title, collection, predicate, sort, index in MONGO_CASES:
        plans = []
        for hint in ({"$natural": 1}, None, index):
            find = {"find": collection, "filter": predicate}
            if sort:
                find["sort"] = sort
            if hint is not None:
                find["hint"] = hint
            explanation = db.command("explain", find, verbosity="executionStats")
            stats = explanation["executionStats"]
            operators = list(dict.fromkeys(
                operator["stage"] for operator in walk_dict(explanation["queryPlanner"]["winningPlan"])
                if "stage" in operator
            ))
            plans.append(BenchmarkPlan(
                operators=operators,
                returned=stats["nReturned"],
                execution_ms=stats["executionTimeMillis"],
                documents_examined=stats["totalDocsExamined"],
                keys_examined=stats["totalKeysExamined"],
            ))
        scan, automatic, explicit = plans
        comparisons.append(BenchmarkComparison(
            query=title, scan=scan, automatic=automatic, index=explicit,
            same_results=scan.returned == automatic.returned == explicit.returned,
        ))
    version = db.command("buildInfo")["version"]
    return Benchmarks(database="mongodb", version=version, measured_at=datetime.now(timezone.utc), comparisons=comparisons)


def cypher_profiles() -> list[str]:
    script = (ROOT / "database" / "neo4j" / "benchmark.cypher").read_text(encoding="utf-8")
    profiles = re.findall(r"^PROFILE\b[^;]+", script, re.MULTILINE)
    if len(profiles) != 3 * len(NEO_QUERIES):
        raise RuntimeError("Expected three Neo4j benchmark phases")
    return profiles


def neo_benchmarks(session: Session) -> Benchmarks:
    plans = []
    result_sets = []
    for query in cypher_profiles():
        result = session.run(Query(query, timeout=8))
        rows = Counter(tuple(row.values()) for row in result)
        summary = result.consume()
        plan = list(walk_dict(summary.profile))
        plans.append(BenchmarkPlan(
            operators=list(dict.fromkeys(part["operatorType"].split("@", 1)[0] for part in plan if "operatorType" in part)),
            returned=sum(rows.values()),
            db_hits=sum(part.get("dbHits", 0) for part in plan),
            execution_ms=summary.result_available_after + summary.result_consumed_after,
        ))
        result_sets.append(rows)
    count = len(NEO_QUERIES)
    comparisons = [
        BenchmarkComparison(
            query=title, scan=plans[i], automatic=plans[i + count], index=plans[i + 2 * count],
            same_results=result_sets[i] == result_sets[i + count] == result_sets[i + 2 * count],
        )
        for i, title in enumerate(NEO_QUERIES)
    ]
    version = session.run("CALL dbms.components() YIELD versions RETURN versions[0] AS version").single(strict=True)["version"]
    return Benchmarks(database="neo4j", version=version, measured_at=datetime.now(timezone.utc), comparisons=comparisons)
