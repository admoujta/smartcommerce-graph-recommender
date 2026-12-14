from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from backend.models.schemas import Algorithm, BestSeller, Category, MonthlyRevenue, Order, Product, ProductFilters

Email = Annotated[str, StringConstraints(
    strip_whitespace=True, to_lower=True, max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$",
)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
Password = Annotated[str, StringConstraints(min_length=10, max_length=128)]
ShopProductId = Annotated[str, StringConstraints(pattern=r"^(P[0-9]{4,10}|SP[0-9a-f]{12})$")]
ShopOrderId = Annotated[str, StringConstraints(pattern=r"^SO[0-9a-f]{24}$")]
AccountId = Annotated[str, StringConstraints(pattern=r"^SA[0-9a-f]{24}$")]
Role = Literal["customer", "admin"]
Fulfillment = Literal["unfulfilled", "shipped", "delivered"]
BoundedText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=250)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Credentials(Input):
    email: Email
    password: Password


class Registration(Credentials):
    name: Name


class Account(BaseModel):
    account_id: str
    name: str
    email: str
    role: Role
    active: bool
    academic_customer_id: str | None = None


class ProfileUpdate(Input):
    name: Name


class AccountUpdate(ProfileUpdate):
    active: bool


class CartLine(Input):
    product_id: ShopProductId
    quantity: int = Field(ge=1, le=99)


class Checkout(Input):
    items: list[CartLine] = Field(min_length=1, max_length=20)
    request_id: UUID
    recipient: Name
    address: BoundedText
    city: BoundedText
    payment: Literal["approve", "decline"]

    @model_validator(mode="after")
    def check_unique_items(self) -> "Checkout":
        if len({item.product_id for item in self.items}) != len(self.items):
            raise ValueError("Each product may appear once in the cart")
        return self


class ReceiptLine(CartLine):
    name: str
    image: str | None = None
    variant: dict[str, str] = Field(default_factory=dict)
    unit_price_minor: int


class ShopOrder(BaseModel):
    order_id: str
    account_id: str
    items: list[ReceiptLine]
    total_minor: int
    status: Literal["completed", "cancelled"]
    fulfillment: Fulfillment
    recipient: str
    address: str
    city: str
    created_at: datetime
    graph_synced: bool


class OrderHistory(BaseModel):
    demo: list[ShopOrder]
    academic: list[Order]


class CatalogEdit(Input):
    name: Name
    category_id: Annotated[str, StringConstraints(pattern=r"^CAT[0-9]{3,10}$")]
    brand_id: Annotated[str, StringConstraints(pattern=r"^BR[0-9]{3,10}$")]
    price_minor: int = Field(ge=0, le=100_000_000)
    stock: int = Field(ge=0, le=1_000_000)
    description: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] = ""
    description_fr: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] = ""
    brand_slug: Annotated[str, StringConstraints(max_length=80, pattern=r"^[a-z0-9-]+$")] | None = None
    active: bool = True


class ShopFilters(ProductFilters):
    min_rating: float | None = Field(default=None, ge=1, le=5)
    brand: Annotated[str, StringConstraints(max_length=80, pattern=r"^[a-z0-9-]+$")] | None = None


class BrandEdit(Input):
    en: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=1000)]
    fr: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=1000)]


class DisplayBrand(BaseModel):
    slug: str
    name: str
    description: dict[str, str]
    logo: str | None = None
    product_count: int = 0
    category_ids: list[str] = Field(default_factory=list)


class ShopProduct(Product):
    price_minor: int
    description: str = ""
    description_fr: str = ""
    brand_slug: str | None = None
    brand_name: str | None = None
    image: str | None = None
    image_alt: dict[str, str] = Field(default_factory=dict)
    variant: dict[str, str] = Field(default_factory=dict)
    specifications: dict[str, dict[str, str]] = Field(default_factory=dict)
    average_rating: float | None = None
    reviews_count: int = 0
    published_at: datetime | None = None
    active: bool = True


class PublicReview(BaseModel):
    review_id: str
    author: str
    rating: int
    comment: str | None
    created_at: datetime | None
    demo: bool


class ManagedReview(PublicReview):
    product_id: str


class ShopProductDetails(ShopProduct):
    category: Category | None
    brand: DisplayBrand | None
    reviews: list[PublicReview]


class ReviewInput(Input):
    rating: int = Field(ge=1, le=5)
    comment: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=800)]


class RecommendationSettings(Input):
    algorithm: Algorithm = Algorithm.jaccard
    alpha: float = Field(default=0.5, ge=0, le=1)


class RecommendationReason(BaseModel):
    kind: Literal["co_purchase", "similar_shoppers", "purchase_history"]
    count: int | None = None
    source_product_name: str | None = None


class ShopRecommendations(BaseModel):
    strategy: Literal["personalized", "popular", "co_purchase", "category"]
    algorithm: Algorithm | None = None
    items: list[ShopProduct]
    reasons: dict[str, RecommendationReason] = Field(default_factory=dict)


class DemoStats(BaseModel):
    total_orders: int
    completed_orders: int
    revenue_minor: int
    registered_customers: int
    pending_graph_sync: int
    active_customers: int
    active_products: int
    inventory_units: int
    unavailable_products: int
    low_stock_products: list[ShopProduct] = Field(default_factory=list)
    best_sellers: list[BestSeller] = Field(default_factory=list)
    recent_orders: list[ShopOrder] = Field(default_factory=list)
    monthly_revenue: list[MonthlyRevenue] = Field(default_factory=list)


class CollectionSet(BaseModel):
    featured: list[ShopProduct]
    best_sellers: list[ShopProduct]
    new_arrivals: list[ShopProduct]
