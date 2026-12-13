import os

import pytest
from fastapi.testclient import TestClient

from backend.main import create_app
from backend.shop.auth import administrator

pytestmark = [
    pytest.mark.integration,
    pytest.mark.skipif(os.getenv("SMARTCOMMERCE_INTEGRATION") != "1", reason="Set SMARTCOMMERCE_INTEGRATION=1 for live tests"),
]


@pytest.fixture(scope="module")
def client():
    app = create_app()
    app.dependency_overrides[administrator] = lambda: None
    with TestClient(app) as http:
        yield http


def get(client, path):
    response = client.get(f"/api{path}")
    assert response.status_code == 200, response.text
    return response.json()


def test_live_catalog_merchandising(client):
    assert get(client, "/products")["total"] == 800
    filters = "category_id=CAT001&min_price=1000&max_price=5000&sort=price&page_size=4"
    first = get(client, f"/products?{filters}")
    second = get(client, f"/products?{filters}&page=2")
    assert len(first["items"]) == 4
    prices = [item["price"] for item in first["items"] + second["items"]]
    assert prices == sorted(prices) and all(1000 <= price <= 5000 for price in prices)
    assert get(client, "/products/P0001")["category"]["name"] == "Computers"
    assert get(client, "/products?q=.*")["total"] == 0
    assert get(client, "/products?page=10000")["items"] == []
    assert client.get("/api/products?min_price=20&max_price=10").status_code == 422
    assert client.get("/api/products/P9999").status_code == 404
    assert len(get(client, "/categories")) == 15
    assert len(get(client, "/brands")) == 40
    assert any(result["id"] == "P0001" for result in get(client, "/search?q=P0001"))


def test_live_customers_orders_and_reviews(client):
    customer = get(client, "/customers/C0001")
    assert get(client, "/customers")["total"] == 500
    assert get(client, "/orders?customer_id=C0001")["total"] == customer["order_count"]
    purchases = get(client, "/customers/C0001/purchases")
    assert purchases["total"] == customer["completed_order_count"]
    assert all(order["status"] == "completed" for order in purchases["items"])
    assert sum(order["total"] for order in purchases["items"]) == customer["total_spent"]
    assert get(client, "/orders/ORD00001")["customer_id"] == "C0001"
    assert get(client, "/reviews?rating=5")["items"][0]["rating"] == 5
    review = get(client, "/reviews/REV00001")
    assert review["product_id"] and review["customer_id"]


def test_live_analytics_and_graph(client):
    assert get(client, "/health")["status"] == "ok"
    assert get(client, "/health/mongodb")["status"] == "ok"
    assert get(client, "/health/neo4j")["status"] == "ok"
    overview = get(client, "/analytics/overview")
    assert overview["total_orders"] == sum(overview["order_statuses"].values()) == 1500
    assert overview["completed_orders"] == overview["order_statuses"]["completed"]
    assert overview["simulated_revenue"] == sum(month["revenue"] for month in overview["monthly_revenue"])
    assert overview["out_of_stock_count"] == get(client, "/products?stock=out_of_stock")["total"]
    stats = get(client, "/graph/stats")
    assert stats["nodes"] == 4855
    assert stats["relationships"] == 19519
    types = set()
    for kind, identifier in [
        ("Customer", "C0001"), ("Product", "P0001"), ("Order", "ORD00001"),
        ("Review", "REV00001"), ("Category", "CAT001"), ("Brand", "BR001"),
    ]:
        graph = get(client, f"/graph/neighborhood/{kind}/{identifier}?limit=10")
        assert graph["root_id"] == identifier
        assert len(graph["nodes"]) <= 11 and len(graph["edges"]) <= 10
        ids = {node["id"] for node in graph["nodes"]}
        assert any(node["type"] == kind and node["id"] == identifier for node in graph["nodes"])
        assert all(edge["source"] in ids and edge["target"] in ids for edge in graph["edges"])
        types.update(edge["type"] for edge in graph["edges"])
    assert types == set(stats["relationship_types"])
    filtered = get(client, "/graph/neighborhood/Customer/C0001?relationships=PLACED")
    assert {edge["type"] for edge in filtered["edges"]} == {"PLACED"}
    isolated = get(client, "/graph/neighborhood/Category/CAT001?relationships=WRITES")
    assert len(isolated["nodes"]) == 1 and isolated["edges"] == []


@pytest.mark.parametrize("algorithm", ["jaccard", "cosine", "hybrid"])
def test_live_recommendations_and_paths(client, algorithm):
    result = get(client, f"/recommendations/C0001?algorithm={algorithm}&limit=3&alpha=0.8")
    assert len(result["items"]) == 3
    assert result["items"][0]["score"] >= result["items"][-1]["score"]
    assert all(item["algorithm"] == algorithm and item["stock"] > 0 for item in result["items"])
    if algorithm == "hybrid":
        assert result["alpha"] == 0.8
    recommended = result["items"][0]
    product = recommended["product_id"]
    graph = get(client, f"/graph/recommendation-paths/C0001/{product}?algorithm={algorithm}&limit=2&alpha=0.8")
    assert 1 <= len(graph["paths"]) <= 2
    assert all(path[0] == "C0001" and path[-1] == product and len(path) == 4 for path in graph["paths"])
    if algorithm == "jaccard":
        expected_peers = {peer["customer_id"] for peer in recommended["explanation"]["user_based"]}
        assert all(path[2] in expected_peers for path in graph["paths"])


def test_all_benchmark_variants(client):
    mongo = get(client, "/benchmarks/mongodb")["comparisons"]
    neo = get(client, "/benchmarks/neo4j")["comparisons"]
    assert len(mongo) == len(neo) == 3
    for case in mongo:
        assert case["same_results"]
        assert "COLLSCAN" in case["scan"]["operators"]
        assert "IXSCAN" in case["index"]["operators"]
        assert case["scan"]["documents_examined"] > case["index"]["documents_examined"]
        assert case["index"]["keys_examined"] > 0
    for case in neo:
        assert case["same_results"]
        assert "NodeByLabelScan" in case["scan"]["operators"]
        assert any(name.startswith("NodeIndexSeek") for name in case["index"]["operators"])
        assert case["scan"]["db_hits"] > case["index"]["db_hits"]
    assert neo[-1]["index"]["returned"] == 127
