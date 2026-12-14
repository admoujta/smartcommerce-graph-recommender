from collections import Counter, defaultdict
from datetime import datetime, timezone

from fastapi import HTTPException
from neo4j import Query

from backend.algorithms.graph_data import read_graph_data
from backend.models.schemas import Category, Page
from backend.repositories.connections import Connections
from backend.repositories.mongo import MongoRepository
from backend.services.recommendations import rank
from backend.shop.ledger import ShopLedger
from backend.shop.models import (
    Account, Algorithm, BrandEdit, CollectionSet, DisplayBrand, PublicReview, RecommendationReason, ReviewInput, ShopFilters, ShopProduct,
    ShopProductDetails, ShopRecommendations,
)
from backend.shop.presentation import catalog_data


def browse(ledger: ShopLedger, params: ShopFilters, *, admin: bool = False) -> Page[ShopProduct]:
    text = (params.q or "").casefold()
    items = []
    for item in ledger.products().values():
        if not admin and not item.active:
            continue
        if text not in " ".join((item.name, item.product_id, item.description, item.description_fr, item.brand_name or "", *item.variant.values())).casefold():
            continue
        if params.category_id and item.category_id != params.category_id:
            continue
        if params.brand and item.brand_slug != params.brand:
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
    if params.min_rating is not None:
        items = [item for item in with_ratings(ledger, items)
                 if item.average_rating is not None and item.average_rating >= params.min_rating]
    items.sort(key=lambda item: item.product_id)
    if params.sort == "name":
        items.sort(key=lambda item: item.name.casefold(), reverse=params.direction == "desc")
    else:
        items.sort(key=lambda item: getattr(item, params.sort), reverse=params.direction == "desc")
    start = (params.page - 1) * params.page_size
    page = items[start:start + params.page_size]
    if params.min_rating is None:
        page = with_ratings(ledger, page)
    return Page[ShopProduct](items=page, total=len(items), page=params.page, page_size=params.page_size)


def details(ledger: ShopLedger, product_id: str) -> ShopProductDetails:
    product = ledger.product(product_id)
    repository = MongoRepository(ledger.documents)
    category = repository.get("categories", "category_id", product.category_id)
    brand = brand_profile(ledger, product.brand_slug)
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
        **product.model_dump(exclude={"average_rating", "reviews_count"}),
        category=Category.model_validate(category) if category else None,
        brand=brand,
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
    products = ledger.products(state)
    active = {key: item for key, item in products.items() if item.active and item.stock > 0}
    popularity = Counter(key for items in purchases.values() for key in items)

    if product_id:
        product = ledger.product(product_id)
        co_purchases = Counter(
            key for items in purchases.values() if product_id in items
            for key in items if key != product_id and key in active
        )
        if co_purchases:
            ids = sorted(co_purchases, key=lambda key: (-co_purchases[key], -popularity[key], key))[:limit]
            return ShopRecommendations(
                strategy="co_purchase", items=with_ratings(ledger, [active[key] for key in ids]),
                reasons={key: RecommendationReason(kind="co_purchase", count=co_purchases[key]) for key in ids},
            )
        candidates = (item for key, item in active.items() if key != product_id and item.category_id == product.category_id)
        return ShopRecommendations(strategy="category", items=with_ratings(ledger, sorted(
            candidates, key=lambda item: (-popularity[item.product_id], item.product_id),
        )[:limit]))

    seen: set[str] = set()
    if account:
        seen = purchases.get(account.account_id, set()) | purchases.get(account.academic_customer_id or "", set())
        if seen:
            settings = ledger.recommendation_settings()
            ranked = rank(account.account_id, settings.algorithm, settings.alpha, limit, {
                **purchases, account.account_id: seen,
            }, {key: item.model_dump() for key, item in active.items()})
            if ranked.items:
                reasons: dict[str, RecommendationReason] = {}
                use_item_evidence = settings.algorithm != Algorithm.hybrid or settings.alpha < 1
                for item in ranked.items:
                    evidence = item.explanation
                    if use_item_evidence and evidence.item_based:
                        purchase = evidence.item_based[0]
                        source = products.get(purchase.source_product_id)
                        reasons[item.product_id] = RecommendationReason(
                            kind="purchase_history", source_product_name=source.name if source else purchase.source_product_name,
                        )
                    elif evidence.user_based:
                        reasons[item.product_id] = RecommendationReason(kind="similar_shoppers")
                return ShopRecommendations(
                    strategy="personalized", algorithm=settings.algorithm, reasons=reasons,
                    items=with_ratings(ledger, [active[item.product_id] for item in ranked.items]),
                )

    keys = sorted(active.keys() - seen, key=lambda key: (-popularity[key], key))
    return ShopRecommendations(strategy="popular", items=with_ratings(ledger, [active[key] for key in keys[:limit]]))


def with_ratings(ledger: ShopLedger, items: list[ShopProduct]) -> list[ShopProduct]:
    if not items:
        return items
    identifiers = [item.product_id for item in items]
    totals: Counter[str] = Counter()
    counts: Counter[str] = Counter()
    for source in (ledger.documents.reviews, ledger.db.reviews):
        for row in source.aggregate([
            {"$match": {"product_id": {"$in": identifiers}}},
            {"$group": {"_id": "$product_id", "total": {"$sum": "$rating"}, "count": {"$sum": 1}}},
        ]):
            totals[row["_id"]] += row["total"]
            counts[row["_id"]] += row["count"]
    return [
        item.model_copy(update={"average_rating": round(totals[item.product_id] / counts[item.product_id], 2),
                                "reviews_count": counts[item.product_id]})
        if counts[item.product_id] else item
        for item in items
    ]


def brand_profile(ledger: ShopLedger, slug: str | None) -> DisplayBrand | None:
    entry = catalog_data()["brands"].get(slug)
    if not entry:
        return None
    updates = ledger.db.brand_profiles.find_one({"_id": slug}) or {}
    return DisplayBrand.model_validate({**entry, **updates})


def display_brands(ledger: ShopLedger, *, include_empty: bool = False) -> list[DisplayBrand]:
    counts: Counter[str] = Counter()
    categories: dict[str, set[str]] = defaultdict(set)
    for item in ledger.products().values():
        if item.active and item.brand_slug:
            counts[item.brand_slug] += 1
            categories[item.brand_slug].add(item.category_id)
    overrides = {row["_id"]: row for row in ledger.db.brand_profiles.find({})}
    return [
        DisplayBrand.model_validate({**brand, **overrides.get(slug, {}), "product_count": counts[slug], "category_ids": sorted(categories[slug])})
        for slug, brand in catalog_data()["brands"].items()
        if include_empty or counts[slug]
    ]


def edit_brand(ledger: ShopLedger, slug: str, edit: BrandEdit) -> DisplayBrand:
    entry = catalog_data()["brands"].get(slug)
    if entry is None:
        raise HTTPException(404, "Brand not found")
    description = edit.model_dump()
    ledger.db.brand_profiles.update_one({"_id": slug}, {"$set": {"description": description}}, upsert=True)
    return DisplayBrand.model_validate({**entry, "description": description})


def homepage(ledger: ShopLedger) -> CollectionSet:
    active = {item.product_id: item for item in ledger.products().values() if item.active and item.stock > 0}
    sold = Counter({
        row["_id"]: row["sold"]
        for row in ledger.documents.orders.aggregate([
            {"$match": {"status": "completed"}},
            {"$unwind": "$items"},
            {"$group": {"_id": "$items.product_id", "sold": {"$sum": "$items.quantity"}}},
        ])
    })
    for order in ledger.orders():
        if order["status"] == "completed":
            sold.update({line["product_id"]: line["quantity"] for line in order["items"]})

    featured = [active[key] for key in ("P0001", "P0004", "P0007", "P0008") if key in active]
    bestseller_ids = [key for key in sorted(sold, key=lambda key: (-sold[key], key)) if key in active]
    newest = sorted(active.values(), key=lambda item: (
        item.published_at.timestamp() if item.published_at else 0, item.product_id,
    ), reverse=True)
    return CollectionSet(
        featured=with_ratings(ledger, featured),
        best_sellers=with_ratings(ledger, [active[key] for key in bestseller_ids[:4]]),
        new_arrivals=with_ratings(ledger, newest[:4]),
    )
