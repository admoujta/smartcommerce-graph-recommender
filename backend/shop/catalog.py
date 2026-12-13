from collections import Counter
from datetime import datetime, timezone

from fastapi import HTTPException
from neo4j import Query

from backend.algorithms.graph_data import read_graph_data
from backend.models.schemas import Brand, Category, Page, ProductFilters
from backend.repositories.connections import Connections
from backend.repositories.mongo import MongoRepository
from backend.services.recommendations import rank
from backend.shop.ledger import ShopLedger
from backend.shop.models import Account, PublicReview, ReviewInput, ShopProduct, ShopProductDetails, ShopRecommendations


def browse(ledger: ShopLedger, params: ProductFilters, *, admin: bool = False) -> Page[ShopProduct]:
    text = (params.q or "").casefold()
    items = []
    for item in ledger.products().values():
        if not admin and not item.active:
            continue
        if text not in " ".join((item.name, item.product_id, item.description)).casefold():
            continue
        if params.category_id and item.category_id != params.category_id:
            continue
        if params.brand_id and item.brand_id != params.brand_id:
            continue
        if (params.min_price is not None and item.price < params.min_price
            or params.max_price is not None and item.price > params.max_price):
            continue
        if (params.stock == "in_stock" and not item.stock
            or params.stock == "out_of_stock" and item.stock):
            continue
        items.append(item)
    items.sort(key=lambda item: item.product_id)
    if params.sort == "name":
        items.sort(key=lambda item: item.name.casefold(), reverse=params.direction == "desc")
    else:
        items.sort(key=lambda item: getattr(item, params.sort), reverse=params.direction == "desc")
    start = (params.page - 1) * params.page_size
    return Page[ShopProduct](
        items=items[start:start + params.page_size], total=len(items), page=params.page, page_size=params.page_size,
    )


def details(ledger: ShopLedger, product_id: str) -> ShopProductDetails:
    product = ledger.product(product_id)
    repository = MongoRepository(ledger.documents)
    category = repository.get("categories", "category_id", product.category_id)
    brand = repository.get("brands", "brand_id", product.brand_id)
    match = {"product_id": product_id}
    reviews = [
        PublicReview(
            review_id=entry["review_id"], author="Verified customer", rating=entry["rating"],
            comment=entry.get("comment"), created_at=entry.get("created_at"), demo=False,
        )
        for entry in ledger.documents.reviews.find(match, {"_id": 0}).sort("created_at", -1)
    ]
    reviews.extend(
        PublicReview(
            review_id=entry["_id"], author=entry["author"], rating=entry["rating"],
            comment=entry["comment"], created_at=entry["created_at"], demo=True,
        )
        for entry in ledger.db.reviews.find(match)
    )
    reviews.sort(key=lambda item: item.created_at.timestamp() if item.created_at else 0, reverse=True)
    return ShopProductDetails(
        **product.model_dump(), category=Category.model_validate(category) if category else None,
        brand=Brand.model_validate(brand) if brand else None,
        average_rating=round(sum(review.rating for review in reviews) / len(reviews), 2) if reviews else None,
        reviews_count=len(reviews), reviews=reviews[:50],
    )


def review(ledger: ShopLedger, product_id: str, account: Account, payload: ReviewInput) -> PublicReview:
    ledger.product(product_id)
    demo_purchase = any(
        row["status"] == "completed" and any(line["product_id"] == product_id for line in row["items"])
        for row in ledger.orders(account.account_id)
    )
    academic_purchase = account.academic_customer_id and ledger.documents.orders.find_one({
        "status": "completed", "customer_id": account.academic_customer_id, "items.product_id": product_id,
    }, {"_id": 1})
    if not demo_purchase and not academic_purchase:
        raise HTTPException(403, "A completed purchase is required to review this product")
    key = f"{account.account_id}:{product_id}"
    result = PublicReview(
        review_id=key, author=account.name.split()[0], created_at=datetime.now(timezone.utc),
        demo=True, **payload.model_dump(),
    )
    ledger.db.reviews.replace_one({"_id": key}, {
        "_id": key, "product_id": product_id, **result.model_dump(exclude={"review_id", "demo"}),
    }, upsert=True)
    return result


def graph_purchases(connections: Connections, include_demo: bool) -> dict[str, set[str]]:
    query = """
    MATCH (a:SCShopper {namespace: $namespace})-[:SC_PLACED]->
          (o:SCOrder {status: 'completed'})-[:SC_CONTAINS]->(p:SCItem)
    RETURN a.account_id AS customer_id, collect(DISTINCT p.product_id) AS products
    """
    with connections.graph_session() as session:
        academic, _ = session.execute_read(read_graph_data)
        if not include_demo:
            return academic
        live = session.run(Query(query, timeout=5), namespace=connections.shop_documents.name)
        return {**academic, **{row["customer_id"]: set(row["products"]) for row in live}}


def recommended(connections: Connections, *, account: Account | None = None, product_id: str | None = None, limit: int = 8) -> ShopRecommendations:
    ledger = ShopLedger(connections)
    state = ledger.snapshot()
    purchases = graph_purchases(connections, any(order.get("synced_revision") for order in state.get("orders", [])))
    active = {key: item for key, item in ledger.products(state).items() if item.active and item.stock > 0}
    popularity = Counter(key for items in purchases.values() for key in items)

    if product_id:
        product = ledger.product(product_id)
        co_purchases = Counter(
            key for items in purchases.values() if product_id in items
            for key in items if key != product_id and key in active
        )
        if co_purchases:
            ids = sorted(co_purchases, key=lambda key: (-co_purchases[key], -popularity[key], key))
            return ShopRecommendations(strategy="co_purchase", items=[active[key] for key in ids[:limit]])
        candidates = (item for key, item in active.items() if key != product_id and item.category_id == product.category_id)
        return ShopRecommendations(strategy="category", items=sorted(
            candidates, key=lambda item: (-popularity[item.product_id], item.product_id),
        )[:limit])

    seen: set[str] = set()
    if account:
        seen = purchases.get(account.account_id, set()) | purchases.get(account.academic_customer_id or "", set())
        if seen:
            settings = ledger.recommendation_settings()
            ranked = rank(account.account_id, settings.algorithm, settings.alpha, limit, {
                **purchases, account.account_id: seen,
            }, {key: item.model_dump() for key, item in active.items()})
            if ranked.items:
                return ShopRecommendations(
                    strategy="personalized", algorithm=settings.algorithm,
                    items=[active[item.product_id] for item in ranked.items],
                )

    keys = sorted(active.keys() - seen, key=lambda key: (-popularity[key], key))
    return ShopRecommendations(strategy="popular", items=[active[key] for key in keys[:limit]])
