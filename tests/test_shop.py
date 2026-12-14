import os
import secrets
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from backend.config.settings import Settings
from backend.main import create_app
from backend.repositories.connections import connect
from backend.shop.auth import AuthRepository, hash_password
from backend.shop.models import Checkout, Registration

WRITE = {"X-SmartCommerce-Action": "1"}
PASSWORD = "A unique test password!"
ADMIN = {"email": "admin@example.test", "password": PASSWORD}
SHOPPER = {"email": "shopper@example.test", "password": PASSWORD, "name": "Integration Shopper"}
LIVE = pytest.mark.skipif(os.getenv("SMARTCOMMERCE_INTEGRATION") != "1", reason="Set SMARTCOMMERCE_INTEGRATION=1")


def test_password_hash_uses_salt_and_checkout_validates_lines():
    assert hash_password(PASSWORD, b"first") != hash_password(PASSWORD, b"second")
    with pytest.raises(ValueError, match="Each product"):
        Checkout.model_validate(order_request(items=[{"product_id": "P0001", "quantity": 1}] * 2))


@pytest.fixture
def shop():
    namespace = "smartcommerce_test_" + secrets.token_hex(6)
    settings = replace(Settings.from_env(), shop_database=namespace)
    try:
        with connect(settings) as databases:
            auth = AuthRepository(databases)
            auth.create(Registration(**ADMIN, name="Test Administrator"), "admin")
        app = create_app(settings)
        with TestClient(app) as client:
            yield client
    finally:
        with connect(settings) as databases:
            with databases.graph_session(write=True) as session:
                session.run(
                    "MATCH (n) WHERE n.namespace = $namespace AND (n:SCShopper OR n:SCOrder OR n:SCItem) DETACH DELETE n",
                    namespace=namespace,
                ).consume()
            databases.mongo.drop_database(namespace)


def order_request(product="P0001", quantity=1, **extra):
    return {
        "request_id": str(uuid4()), "items": [{"product_id": product, "quantity": quantity}],
        "recipient": "Demo Recipient", "address": "1 Fictional Street", "city": "Rabat", "payment": "approve",
        **extra,
    }


@pytest.mark.integration
@LIVE
def test_authenticated_checkout_graph_update_and_academic_isolation(shop):
    assert shop.get("/api/customers").status_code == 401
    assert shop.post("/api/auth/register", json=SHOPPER).status_code == 403
    response = shop.post("/api/auth/register", headers=WRITE, json=SHOPPER)
    assert response.status_code == 201, response.text
    assert "HttpOnly" in response.headers["set-cookie"]
    assert response.json()["role"] == "customer"
    assert shop.get("/api/admin/orders").status_code == 403
    assert shop.post("/api/shop/checkout", headers={**WRITE, "Origin": "https://outside.example"}, json=order_request()).status_code == 403
    assert shop.put("/api/shop/products/P0001/review", headers=WRITE, json={"rating": 4, "comment": "Great product"}).status_code == 403
    assert shop.get("/api/shop/recommendations").json()["strategy"] == "popular"

    before = shop.get("/api/shop/products/P0001").json()
    payload = order_request()
    assert shop.post("/api/shop/checkout", headers=WRITE, json=order_request(payment="decline")).status_code == 402
    order = shop.post("/api/shop/checkout", headers=WRITE, json=payload)
    assert order.status_code == 201, order.text
    order = order.json()
    assert order["graph_synced"] and order["status"] == "completed"
    assert order["total_minor"] == before["price_minor"]
    retry = shop.post("/api/shop/checkout", headers=WRITE, json=payload)
    assert retry.json()["order_id"] == order["order_id"]
    assert shop.post("/api/shop/checkout", headers=WRITE, json={**payload, "city": "Fes"}).status_code == 409
    assert shop.get("/api/shop/products/P0001").json()["stock"] == before["stock"] - 1
    assert len(shop.get("/api/shop/orders").json()["demo"]) == 1
    picks = shop.get("/api/shop/recommendations").json()
    assert picks["strategy"] == "personalized"
    assert all(item["product_id"] != "P0001" for item in picks["items"])
    assert picks["algorithm"] == "jaccard"
    assert set(picks["reasons"]) == {item["product_id"] for item in picks["items"]}
    assert all(reason["kind"] == "similar_shoppers" for reason in picks["reasons"].values())
    assert shop.get("/api/shop/products/P0001/similar").json()["strategy"] == "co_purchase"
    assert shop.put("/api/shop/products/P0001/review", headers=WRITE, json={"rating": 4, "comment": "Great product"}).status_code == 200
    assert shop.get("/api/shop/products/P0001").json()["reviews_count"] == before["reviews_count"] + 1

    other = {**SHOPPER, "email": "other-shopper@example.test"}
    assert shop.post("/api/auth/register", headers=WRITE, json=other).status_code == 201
    assert shop.get(f"/api/shop/orders/{order['order_id']}").status_code == 404
    assert shop.post("/api/auth/login", headers=WRITE, json=ADMIN).status_code == 200
    assert shop.get("/api/admin/reviews?rating=4").json()["items"][0]["product_id"] == "P0001"
    demo = shop.get("/api/admin/summary").json()
    assert demo["recent_orders"][0]["order_id"] == order["order_id"]
    assert demo["active_customers"] == 1
    assert demo["active_products"] == 800
    assert demo["best_sellers"] == [{
        "product_id": "P0001", "name": before["name"], "quantity_sold": 1, "revenue": before["price"],
    }]
    assert all(item["stock"] <= 5 for item in demo["low_stock_products"])
    assert sum(row["orders_count"] for row in demo["monthly_revenue"]) == 1
    assert shop.get("/api/graph/stats").json()["nodes"] == 4855
    assert shop.get("/api/graph/stats").json()["relationships"] == 19519
    assert shop.get("/api/products/P0001").json()["stock"] == before["stock"]
    assert shop.get("/api/analytics/overview").json()["total_orders"] == 1500
    graph = shop.get(f"/api/admin/orders/{order['order_id']}/graph").json()
    assert {node["type"] for node in graph["nodes"]} == {"Customer", "Order", "Product"}
    assert shop.put("/api/admin/recommendation-settings", headers=WRITE, json={"algorithm": "hybrid", "alpha": 1}).status_code == 200
    shopper_credentials = {key: SHOPPER[key] for key in ("email", "password")}
    assert shop.post("/api/auth/login", headers=WRITE, json=shopper_credentials).status_code == 200
    hybrid = shop.get("/api/shop/recommendations").json()
    assert hybrid["algorithm"] == "hybrid"
    assert all(reason["kind"] == "similar_shoppers" for reason in hybrid["reasons"].values())
    assert shop.post("/api/auth/login", headers=WRITE, json=ADMIN).status_code == 200
    endpoint = f"/api/admin/orders/{order['order_id']}/actions/cancel"
    assert shop.post(endpoint, headers=WRITE).json()["status"] == "cancelled"
    assert shop.post(endpoint, headers=WRITE).json()["status"] == "cancelled"
    assert shop.get("/api/shop/products/P0001").json()["stock"] == before["stock"]

    assert shop.post("/api/auth/login", headers=WRITE, json=shopper_credentials).status_code == 200
    assert shop.get("/api/shop/recommendations").json()["strategy"] == "popular"
    assert shop.post("/api/auth/logout", headers=WRITE).status_code == 204
    assert shop.get("/api/auth/me").status_code == 401


@pytest.mark.integration
@LIVE
def test_last_item_and_product_management_are_atomic(shop):
    assert shop.post("/api/auth/login", headers=WRITE, json=ADMIN).status_code == 200
    item = {
        "name": "Integration Demo Speaker", "category_id": "CAT004", "brand_id": "BR001",
        "price_minor": 12345, "stock": 1, "description": "A demo inventory item.", "active": True,
    }
    product = shop.post("/api/admin/products", headers=WRITE, json=item)
    assert product.status_code == 201, product.text
    product_id = product.json()["product_id"]
    assert shop.get("/api/shop/products", params={"q": item["name"]}).json()["total"] == 1
    assert shop.post("/api/auth/register", headers=WRITE, json=SHOPPER).status_code == 201
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(
            lambda _: shop.post("/api/shop/checkout", headers=WRITE, json=order_request(product_id)),
            range(2),
        ))
    assert sorted(response.status_code for response in responses) == [201, 409]
    order = next(response.json() for response in responses if response.status_code == 201)
    assert order["total_minor"] == 12345
    assert shop.get(f"/api/shop/products/{product_id}").json()["stock"] == 0
    assert shop.post("/api/auth/login", headers=WRITE, json=ADMIN).status_code == 200
    path = f"/api/admin/orders/{order['order_id']}/actions"
    assert shop.post(f"{path}/deliver", headers=WRITE).status_code == 409
    assert shop.post(f"{path}/ship", headers=WRITE).json()["fulfillment"] == "shipped"
    assert shop.post(f"{path}/deliver", headers=WRITE).json()["fulfillment"] == "delivered"
    assert shop.put(f"/api/admin/products/{product_id}", headers=WRITE, json={**item, "stock": 0, "active": False}).status_code == 200
    assert shop.get(f"/api/shop/products/{product_id}").status_code == 404
    user = shop.get("/api/admin/customers").json()["items"][0]
    assert shop.patch(f"/api/admin/customers/{user['account_id']}", headers=WRITE, json={"active": False, "name": user["name"]}).status_code == 200
    assert shop.post("/api/auth/login", headers=WRITE, json={key: SHOPPER[key] for key in ("email", "password")}).status_code == 401


@pytest.mark.integration
@LIVE
def test_saved_checkout_recovers_after_graph_outage(shop):
    assert shop.post("/api/auth/register", headers=WRITE, json=SHOPPER).status_code == 201
    projection = shop.app.state.projection
    driver = projection.connections.neo4j
    projection.connections.neo4j = None
    try:
        response = shop.post("/api/shop/checkout", headers=WRITE, json=order_request())
        assert response.status_code == 201, response.text
        order = response.json()
        assert order["graph_synced"] is False
        assert shop.get(f"/api/shop/orders/{order['order_id']}").json()["status"] == "completed"
    finally:
        projection.connections.neo4j = driver
    projection.process_pending()
    assert shop.get(f"/api/shop/orders/{order['order_id']}").json()["graph_synced"] is True
    assert shop.get("/api/shop/recommendations").json()["strategy"] == "personalized"


@pytest.mark.integration
@LIVE
def test_presentation_search_brands_collections_and_dates(shop):
    catalog = shop.get("/api/shop/products?brand=lenovo")
    assert catalog.status_code == 200
    assert all(item["brand_name"] == "Lenovo" for item in catalog.json()["items"])
    product = shop.get("/api/shop/products/P0001").json()
    assert product["name"] == "Lenovo ThinkPad T14 Gen 5"
    assert product["description_fr"] and product["image"].endswith("p0001.webp")
    assert product["reviews_count"] > 0
    brand = shop.get("/api/shop/brands/lenovo").json()
    assert brand["product_count"] == catalog.json()["total"]
    assert "CAT001" in brand["category_ids"]
    assert all(shop.get("/api/shop/collections").json().values())

    assert shop.patch("/api/admin/brands/lenovo", headers=WRITE, json={"en": "Test profile", "fr": "Fiche de test"}).status_code == 401
    assert shop.post("/api/auth/login", headers=WRITE, json=ADMIN).status_code == 200
    assert shop.patch("/api/admin/brands/lenovo", headers=WRITE, json={"en": "Test profile", "fr": "Fiche de test"}).status_code == 200
    assert shop.get("/api/shop/brands/lenovo").json()["description"]["fr"] == "Fiche de test"
    assert shop.get("/api/analytics/overview?start=2026-09-01&end=2026-09-30").json()["completed_orders"] == 127
    assert shop.get("/api/analytics/overview?start=2026-09-30&end=2026-09-01").status_code == 422


@pytest.mark.integration
@LIVE
def test_catalog_rating_filter_counts_matches_before_pagination(shop):
    response = shop.get("/api/shop/products?category_id=CAT001&min_rating=4&page_size=2")
    assert response.status_code == 200, response.text
    first = response.json()
    second = shop.get("/api/shop/products?category_id=CAT001&min_rating=4&page_size=2&page=2").json()
    assert first["total"] == second["total"] > 2
    items = first["items"] + second["items"]
    assert len({item["product_id"] for item in items}) == 4
    assert all(item["average_rating"] >= 4 and item["reviews_count"] for item in items)
    assert shop.get("/api/shop/products?min_rating=5.1").status_code == 422
