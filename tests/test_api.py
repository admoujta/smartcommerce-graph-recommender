import json

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from backend.config.settings import ROOT, Settings
from backend.main import create_app
from backend.shop.auth import administrator
from backend.models.schemas import Algorithm, ProductFilters
from backend.repositories.mongo import text_filter
from backend.services.recommendations import rank


@pytest.fixture
def offline():
    settings = Settings(None, "smartcommerce", None, "neo4j", None, "neo4j", ("http://localhost:5173",))
    app = create_app(settings)
    app.dependency_overrides[administrator] = lambda: None
    with TestClient(app) as client:
        yield client


def test_health_degrades_without_connections(offline):
    response = offline.get("/api/health")
    assert response.status_code == 503
    assert response.json()["status"] == "degraded"
    assert response.json()["mongodb"]["status"] == "unavailable"
    assert offline.get("/api/health/neo4j").status_code == 503
    assert offline.get("/api/products").json() == {"detail": "MongoDB could not complete the request"}


def test_evaluation_serves_the_existing_artifact(offline):
    expected = json.loads((ROOT / "datasets/processed/evaluation_results.json").read_text())
    assert offline.get("/api/evaluation").json() == expected
    assert offline.get("/openapi.json").json()["info"]["title"] == "SmartCommerce API"


def test_validation_and_allowed_cors_origin(offline):
    assert offline.get("/api/recommendations/C0001?alpha=1.2").status_code == 422
    assert offline.get("/api/graph/neighborhood/Customer/C0001?limit=500").status_code == 422
    assert offline.get("/api/graph/neighborhood/Unknown/C0001").status_code == 422
    assert offline.get("/api/graph/neighborhood/Product/unknown").status_code == 422
    assert offline.get("/api/graph/neighborhood/Product/P0001?relationships=UNKNOWN").status_code == 422
    assert offline.get("/api/evaluation", headers={"Origin": "http://localhost:5173"}).headers[
        "access-control-allow-origin"
    ] == "http://localhost:5173"
    assert "access-control-allow-origin" not in offline.get(
        "/api/evaluation", headers={"Origin": "https://unrelated.example"}
    ).headers


def test_catalog_validation_and_literal_search():
    assert ProductFilters(q=" Model ").q == "Model"
    with pytest.raises(ValidationError):
        ProductFilters(min_price=100, max_price=50)
    assert text_filter("A.*(", "name") == {"$or": [{"name": {"$regex": r"A\.\*\(", "$options": "i"}}]}


@pytest.mark.parametrize("algorithm", list(Algorithm))
def test_rank_uses_existing_algorithms_and_exposes_evidence(algorithm):
    products = {
        identifier: {"product_id": identifier, "name": identifier, "stock": stock, "price": 10, "category_id": "CAT001"}
        for identifier, stock in [("P0001", 2), ("P0002", 2), ("P0003", 0)]
    }
    purchases = {"C0001": {"P0001"}, "C0002": set(products), "C0003": set()}
    result = rank("C0001", algorithm, 0.7, 10, purchases, products)
    assert [item.product_id for item in result.items] == ["P0002"]
    assert result.items[0].algorithm == algorithm
    evidence = result.items[0].explanation
    assert bool(evidence.user_based) == (algorithm != Algorithm.cosine)
    assert bool(evidence.item_based) == (algorithm != Algorithm.jaccard)
    assert result.alpha == (0.7 if algorithm == Algorithm.hybrid else None)
    assert rank("C0003", algorithm, 0.7, 10, purchases, products).items == []
