from datetime import datetime
from enum import StrEnum
from typing import Annotated, Any, Literal

from pydantic import BeforeValidator, BaseModel, Field, model_validator


ProductId = Annotated[str, Field(pattern=r"^P[0-9]{4,10}$")]
CustomerId = Annotated[str, Field(pattern=r"^C[0-9]{4,10}$")]
CategoryId = Annotated[str, Field(pattern=r"^CAT[0-9]{3,10}$")]
BrandId = Annotated[str, Field(pattern=r"^BR[0-9]{3,10}$")]
OrderId = Annotated[str, Field(pattern=r"^ORD[0-9]{5,10}$")]
ReviewId = Annotated[str, Field(pattern=r"^REV[0-9]{5,10}$")]
BusinessId = ProductId | CustomerId | CategoryId | BrandId | OrderId | ReviewId
Status = Literal["completed", "pending", "cancelled"]
SearchText = Annotated[str, BeforeValidator(lambda value: value.strip() if isinstance(value, str) else value), Field(min_length=1, max_length=100)]


class Pagination(BaseModel):
    page: int = Field(1, ge=1, le=10000)
    page_size: int = Field(20, ge=1, le=100)


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int


class ProductFilters(Pagination):
    q: SearchText | None = None
    category_id: CategoryId | None = None
    brand_id: BrandId | None = None
    min_price: float | None = Field(None, ge=0, allow_inf_nan=False)
    max_price: float | None = Field(None, ge=0, allow_inf_nan=False)
    stock: Literal["in_stock", "out_of_stock"] | None = None
    sort: Literal["name", "price", "stock", "product_id"] = "name"
    direction: Literal["asc", "desc"] = "asc"

    @model_validator(mode="after")
    def check_price_range(self) -> "ProductFilters":
        if self.min_price is not None and self.max_price is not None and self.min_price > self.max_price:
            raise ValueError("min_price must be less than or equal to max_price")
        return self


class CustomerFilters(Pagination):
    q: SearchText | None = None
    city: SearchText | None = None


class OrderFilters(Pagination):
    customer_id: CustomerId | None = None
    status: Status | None = None
    q: SearchText | None = None


class ReviewFilters(Pagination):
    customer_id: CustomerId | None = None
    product_id: ProductId | None = None
    rating: int | None = Field(None, ge=1, le=5)
    q: SearchText | None = None


class Product(BaseModel):
    product_id: str
    name: str
    category_id: str
    brand_id: str
    price: float
    stock: int
    attributes: dict[str, Any]


class Category(BaseModel):
    category_id: str
    name: str
    description: str | None = None


class Brand(BaseModel):
    brand_id: str
    name: str
    country: str | None = None


class ProductDetails(Product):
    category: Category | None
    brand: Brand | None
    average_rating: float | None
    reviews_count: int


class Customer(BaseModel):
    customer_id: str
    name: str
    email: str
    city: str | None = None
    profile: str | None = None
    preferences: list[str] = Field(default_factory=list)
    created_at: datetime | None = None


class CustomerDetails(Customer):
    categories: list[Category]
    order_count: int
    completed_order_count: int
    total_spent: float


class OrderItem(BaseModel):
    product_id: str
    quantity: int
    price: float


class Order(BaseModel):
    order_id: str
    customer_id: str
    items: list[OrderItem]
    total: float
    status: Status
    created_at: datetime


class Review(BaseModel):
    review_id: str
    customer_id: str
    product_id: str
    rating: int
    comment: str | None = None
    created_at: datetime | None = None


class SearchResult(BaseModel):
    id: str
    type: Literal["product", "customer", "order", "review", "category", "brand"]
    label: str


class Algorithm(StrEnum):
    jaccard = "jaccard"
    cosine = "cosine"
    hybrid = "hybrid"


class UserEvidence(BaseModel):
    customer_id: str
    similarity: float
    common_products: list[str]


class ItemEvidence(BaseModel):
    source_product_id: str
    source_product_name: str
    similarity: float
    common_customers: int


class Explanation(BaseModel):
    user_based: list[UserEvidence] = Field(default_factory=list)
    item_based: list[ItemEvidence] = Field(default_factory=list)


class RankedProduct(BaseModel):
    product_id: str
    category_id: str
    name: str
    price: float
    stock: int
    score: float
    algorithm: Algorithm
    user_score: float | None = None
    item_score: float | None = None
    explanation: Explanation


class Recommendations(BaseModel):
    customer_id: str
    algorithm: Algorithm
    alpha: float | None
    items: list[RankedProduct]


class EntityType(StrEnum):
    Customer = "Customer"
    Product = "Product"
    Order = "Order"
    Review = "Review"
    Category = "Category"
    Brand = "Brand"


class RelationshipType(StrEnum):
    ABOUT = "ABOUT"
    BELONGS_TO = "BELONGS_TO"
    CONTAINS = "CONTAINS"
    MADE_BY = "MADE_BY"
    PLACED = "PLACED"
    PURCHASED = "PURCHASED"
    WRITES = "WRITES"


class GraphNode(BaseModel):
    id: str
    type: EntityType
    label: str
    properties: dict[str, Any]


class GraphEdge(BaseModel):
    id: str
    type: RelationshipType
    source: str
    target: str
    properties: dict[str, Any]


class Graph(BaseModel):
    root_id: str
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    paths: list[list[str]] = Field(default_factory=list)
    truncated: bool = False


class GraphStats(BaseModel):
    nodes: int
    relationships: int
    node_types: dict[str, int]
    relationship_types: dict[str, int]


class MonthlyRevenue(BaseModel):
    month: str
    revenue: float
    orders_count: int


class BestSeller(BaseModel):
    product_id: str
    name: str
    quantity_sold: int
    revenue: float


class ProductRating(BaseModel):
    product_id: str
    name: str
    average_rating: float
    reviews_count: int


class Analytics(BaseModel):
    total_customers: int
    total_products: int
    total_orders: int
    completed_orders: int
    simulated_revenue: float
    average_order_value: float
    monthly_revenue: list[MonthlyRevenue]
    best_sellers: list[BestSeller]
    order_statuses: dict[Status, int]
    product_ratings: list[ProductRating]
    out_of_stock_count: int
    out_of_stock: list[Product]


class Metrics(BaseModel):
    evaluated_customers: int
    precision_at_10: float
    recall_at_10: float
    f1_at_10: float
    hit_rate_at_10: float
    coverage: float
    average_execution_ms: float


class Evaluation(BaseModel):
    cutoff: datetime
    top_k: int
    hybrid_alpha: float
    training_interactions: int
    test_interactions: int
    user_based: Metrics
    item_based: Metrics
    hybrid: Metrics


class BenchmarkPlan(BaseModel):
    operators: list[str]
    returned: int
    execution_ms: int
    documents_examined: int | None = None
    keys_examined: int | None = None
    db_hits: int | None = None


class BenchmarkComparison(BaseModel):
    query: str
    scan: BenchmarkPlan
    automatic: BenchmarkPlan
    index: BenchmarkPlan
    same_results: bool


class Benchmarks(BaseModel):
    database: Literal["mongodb", "neo4j"]
    version: str
    measured_at: datetime
    comparisons: list[BenchmarkComparison]


class DependencyStatus(BaseModel):
    status: Literal["ok", "unavailable"]
    latency_ms: float


class SystemStatus(BaseModel):
    status: Literal["ok", "degraded"]
    mongodb: DependencyStatus
    neo4j: DependencyStatus
