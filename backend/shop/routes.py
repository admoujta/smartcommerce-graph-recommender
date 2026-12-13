from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status

from backend.api.dependencies import Databases
from backend.models.dates import DateRange
from backend.models.schemas import Category, Graph, Page
from backend.repositories.mongo import MongoRepository, text_filter
from backend.shop import catalog
from backend.shop.auth import Admin, Auth, SignedIn, Shopper, Token, verified_write
from backend.shop.ledger import ShopLedger, receipt
from backend.shop.models import (
    Account, AccountId, AccountUpdate, BrandEdit, CatalogEdit, Checkout, CollectionSet, Credentials, DemoStats, DisplayBrand, ManagedReview, OrderHistory,
    ProfileUpdate, PublicReview, RecommendationSettings, Registration, ReviewInput, ShopOrder, ShopOrderId,
    ShopFilters, ShopProduct, ShopProductDetails, ShopProductId, ShopRecommendations,
)
from backend.shop.projection import Projection
from backend.shop.presentation import catalog_data

sessions = APIRouter(prefix="/auth", tags=["Authentication"])
store = APIRouter(prefix="/shop", tags=["Storefront"])
admin = APIRouter(prefix="/admin", tags=["Store administration"])
write = [Depends(verified_write)]


def ledger_of(databases: Databases) -> ShopLedger:
    return ShopLedger(databases)


def projection_of(request: Request) -> Projection:
    return request.app.state.projection


Ledger = Annotated[ShopLedger, Depends(ledger_of)]
GraphProjection = Annotated[Projection, Depends(projection_of)]


@sessions.post("/register", dependencies=write, status_code=201)
def register(payload: Registration, auth: Auth, response: Response, databases: Databases, token: Token) -> Account:
    account = auth.create(payload)
    auth.start_session(account, response, databases.settings.secure_session_cookie, token)
    return account


@sessions.post("/login", dependencies=write)
def login(payload: Credentials, auth: Auth, response: Response, databases: Databases, token: Token) -> Account:
    account = auth.verify(payload)
    auth.start_session(account, response, databases.settings.secure_session_cookie, token)
    return account


@sessions.post("/logout", dependencies=write, status_code=status.HTTP_204_NO_CONTENT)
def logout(auth: Auth, token: Token, response: Response, databases: Databases) -> None:
    auth.end_session(response, token, databases.settings.secure_session_cookie)


@sessions.get("/me")
def session(account: SignedIn) -> Account:
    return account


@store.get("/products")
def shop_products(ledger: Ledger, filters: Annotated[ShopFilters, Query()]) -> Page[ShopProduct]:
    return catalog.browse(ledger, filters)


@store.get("/categories")
def shop_categories(ledger: Ledger) -> list[Category]:
    return MongoRepository(ledger.documents).references("categories")


@store.get("/brands")
def shop_brands(ledger: Ledger) -> list[DisplayBrand]:
    return catalog.display_brands(ledger)


@store.get("/brands/{slug}")
def shop_brand(ledger: Ledger, slug: str) -> DisplayBrand:
    brand = next((item for item in catalog.display_brands(ledger) if item.slug == slug), None)
    if brand is None:
        raise HTTPException(404, "Brand not found")
    return brand


@store.get("/presentation")
def presentation_index() -> dict[str, dict[str, str]]:
    data = catalog_data()
    return {
        key: {"name": row["name"], "image": row["image"], "brand": data["brands"][row["brand_slug"]]["name"]}
        for key, row in data["products"].items()
    }


@store.get("/collections")
def shop_collections(ledger: Ledger) -> CollectionSet:
    return catalog.homepage(ledger)


@store.get("/products/{product_id}")
def shop_product(ledger: Ledger, product_id: ShopProductId) -> ShopProductDetails:
    return catalog.details(ledger, product_id)


@store.get("/products/{product_id}/similar")
def similar(databases: Databases, product_id: ShopProductId) -> ShopRecommendations:
    return catalog.recommended(databases, product_id=product_id, limit=4)


@store.get("/featured")
def featured(databases: Databases) -> ShopRecommendations:
    return catalog.recommended(databases, limit=4)


@store.get("/recommendations")
def personalized(databases: Databases, account: Shopper) -> ShopRecommendations:
    return catalog.recommended(databases, account=account)


@store.put("/products/{product_id}/review", dependencies=write)
def write_review(ledger: Ledger, product_id: ShopProductId, payload: ReviewInput, account: Shopper) -> PublicReview:
    return catalog.review(ledger, product_id, account, payload)


@store.post("/checkout", dependencies=write, status_code=201)
def checkout(ledger: Ledger, projection: GraphProjection, payload: Checkout, account: Shopper) -> ShopOrder:
    order = ledger.checkout(account, payload)
    return receipt(projection.sync(order))


@store.get("/orders")
def orders(ledger: Ledger, account: Shopper) -> OrderHistory:
    academic = []
    if account.academic_customer_id:
        academic = list(ledger.documents.orders.find(
            {"customer_id": account.academic_customer_id}, {"_id": 0},
        ).sort([("created_at", -1), ("order_id", 1)]))
    return OrderHistory(demo=[receipt(row) for row in ledger.orders(account.account_id)], academic=academic)


@store.get("/orders/{order_id}")
def order_details(ledger: Ledger, account: Shopper, order_id: ShopOrderId) -> ShopOrder:
    return receipt(ledger.order(order_id, account.account_id))


@store.patch("/account", dependencies=write)
def update_profile(ledger: Ledger, account: Shopper, payload: ProfileUpdate) -> Account:
    ledger.db.accounts.update_one({"_id": account.email, "active": True}, {"$set": {"name": payload.name}})
    return account.model_copy(update={"name": payload.name})


@admin.get("/summary")
def demo_analytics(ledger: Ledger, _: Admin, period: Annotated[DateRange, Query()]) -> DemoStats:
    return ledger.stats(period)


@admin.get("/brands")
def manage_brands(ledger: Ledger, _: Admin) -> list[DisplayBrand]:
    return catalog.display_brands(ledger, include_empty=True)


@admin.get("/brands/{slug}")
def manage_brand(ledger: Ledger, _: Admin, slug: str) -> DisplayBrand:
    brand = catalog.brand_profile(ledger, slug)
    if brand is None:
        raise HTTPException(404, "Brand not found")
    return brand


@admin.patch("/brands/{slug}", dependencies=write)
def update_brand(ledger: Ledger, _: Admin, slug: str, payload: BrandEdit) -> DisplayBrand:
    return catalog.edit_brand(ledger, slug, payload)


@admin.get("/products")
def admin_catalog(ledger: Ledger, _: Admin, filters: Annotated[ShopFilters, Query()]) -> Page[ShopProduct]:
    return catalog.browse(ledger, filters, admin=True)


@admin.get("/products/{product_id}")
def admin_product(ledger: Ledger, _: Admin, product_id: ShopProductId) -> ShopProduct:
    return ledger.product(product_id, include_inactive=True)


@admin.post("/products", dependencies=write, status_code=201)
def create_product(ledger: Ledger, _: Admin, payload: CatalogEdit) -> ShopProduct:
    return ledger.edit_product(None, payload)


@admin.put("/products/{product_id}", dependencies=write)
def edit_product(ledger: Ledger, _: Admin, product_id: ShopProductId, payload: CatalogEdit) -> ShopProduct:
    return ledger.edit_product(product_id, payload)


@admin.get("/customers")
def demo_customers(
    auth: Auth, _: Admin, q: Annotated[str, Query(max_length=100)] = "",
    page: Annotated[int, Query(ge=1, le=10000)] = 1,
) -> Page[Account]:
    filters = {"role": "customer"}
    if q.strip():
        filters.update(text_filter(q.strip(), "account_id", "name", "email"))
    collection = auth.db.accounts
    records = collection.find(filters).sort([("name", 1), ("account_id", 1)]).skip((page - 1) * 20).limit(20)
    return Page[Account](
        items=[Account.model_validate(row) for row in records], total=collection.count_documents(filters),
        page=page, page_size=20,
    )


@admin.patch("/customers/{account_id}", dependencies=write)
def manage_customer(auth: Auth, _: Admin, account_id: AccountId, payload: AccountUpdate) -> Account:
    return auth.update_customer(account_id, payload)


@admin.get("/orders")
def demo_orders(
    ledger: Ledger, _: Admin, q: Annotated[str, Query(max_length=100)] = "",
    page: Annotated[int, Query(ge=1, le=10000)] = 1,
    state: Literal["completed", "cancelled"] | None = None,
    sort: Literal["recent", "oldest", "total"] = "recent",
) -> Page[ShopOrder]:
    term = q.strip().casefold()
    rows = [
        row for row in ledger.orders() if (state is None or row["status"] == state)
        and term in " ".join((row["order_id"], row["recipient"], row["account_id"])).casefold()
    ]
    if sort == "oldest":
        rows.reverse()
    elif sort == "total":
        rows.sort(key=lambda row: row["total_minor"], reverse=True)
    return Page[ShopOrder](
        items=[receipt(row) for row in rows[(page - 1) * 20:page * 20]],
        total=len(rows), page=page, page_size=20,
    )


@admin.get("/reviews")
def demo_reviews(
    ledger: Ledger, _: Admin, q: Annotated[str, Query(max_length=100)] = "",
    rating: Annotated[int | None, Query(ge=1, le=5)] = None,
    page: Annotated[int, Query(ge=1, le=10000)] = 1,
) -> Page[ManagedReview]:
    filters = {"rating": rating} if rating is not None else {}
    if q.strip():
        filters.update(text_filter(q.strip(), "author", "comment", "product_id"))
    collection = ledger.db.reviews
    rows = collection.find(filters).sort([("created_at", -1), ("_id", 1)]).skip((page - 1) * 20).limit(20)
    return Page[ManagedReview](
        items=[ManagedReview(**row, review_id=row["_id"], demo=True) for row in rows],
        total=collection.count_documents(filters), page=page, page_size=20,
    )


@admin.get("/orders/{order_id}")
def demo_order(ledger: Ledger, _: Admin, order_id: ShopOrderId) -> ShopOrder:
    return receipt(ledger.order(order_id))


@admin.post("/orders/{order_id}/actions/{action}", dependencies=write)
def order_action(
    ledger: Ledger, projection: GraphProjection, _: Admin, order_id: ShopOrderId,
    action: Literal["ship", "deliver", "cancel", "sync"],
) -> ShopOrder:
    order = ledger.order(order_id) if action == "sync" else ledger.manage_order(order_id, action)
    return receipt(projection.sync(order))


@admin.get("/orders/{order_id}/graph")
def demo_order_graph(ledger: Ledger, projection: GraphProjection, _: Admin, order_id: ShopOrderId) -> Graph:
    ledger.order(order_id)
    return projection.overview(order_id)


@admin.get("/recommendation-settings")
def read_settings(ledger: Ledger, _: Admin) -> RecommendationSettings:
    return ledger.recommendation_settings()


@admin.put("/recommendation-settings", dependencies=write)
def set_settings(ledger: Ledger, _: Admin, payload: RecommendationSettings) -> RecommendationSettings:
    return ledger.set_recommendation_settings(payload)
