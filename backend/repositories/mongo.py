import re
from typing import Any

from bson.decimal128 import Decimal128
from pymongo.database import Database

from backend.models.schemas import (
    CustomerFilters,
    OrderFilters,
    Pagination,
    ProductFilters,
    ReviewFilters,
    SearchResult,
)

Document = dict[str, Any]


def text_filter(query: str, *fields: str) -> Document:
    pattern = {"$regex": re.escape(query), "$options": "i"}
    return {"$or": [{field: pattern} for field in fields]}


def normalize(value: Any) -> Any:
    if isinstance(value, Decimal128):
        return float(value.to_decimal())
    if isinstance(value, dict):
        return {key: normalize(item) for key, item in value.items()}
    if isinstance(value, list):
        return [normalize(item) for item in value]
    return value


class MongoRepository:
    def __init__(self, database: Database[Document]):
        self.db = database

    def list_page(
        self, collection: str, filters: Document, pagination: Pagination, sort: list[tuple[str, int]],
    ) -> Document:
        with self.db[collection].aggregate([
            {"$match": filters},
            {"$sort": dict(sort)},
            {"$facet": {
                "items": [
                    {"$skip": (pagination.page - 1) * pagination.page_size},
                    {"$limit": pagination.page_size},
                    {"$project": {"_id": 0}},
                ],
                "count": [{"$count": "total"}],
            }},
        ]) as records:
            result = next(records)
        return {
            "items": normalize(result["items"]),
            "total": result["count"][0]["total"] if result["count"] else 0,
            **pagination.model_dump(include={"page", "page_size"}),
        }

    def products(self, params: ProductFilters) -> Document:
        filters = params.model_dump(include={"category_id", "brand_id"}, exclude_none=True)
        if params.q:
            filters.update(text_filter(params.q, "name", "product_id"))
        if params.stock:
            filters["stock"] = 0 if params.stock == "out_of_stock" else {"$gt": 0}
        price = {operator: value for operator, value in (
            ("$gte", params.min_price), ("$lte", params.max_price),
        ) if value is not None}
        if price:
            filters["price"] = price
        sort = [(params.sort, 1 if params.direction == "asc" else -1)]
        if params.sort != "product_id":
            sort.append(("product_id", 1))
        return self.list_page("products", filters, params, sort)

    def customers(self, params: CustomerFilters) -> Document:
        filters = {"city": params.city} if params.city else {}
        if params.q:
            filters.update(text_filter(params.q, "name", "customer_id", "email", "city", "profile"))
        return self.list_page("customers", filters, params, [("name", 1), ("customer_id", 1)])

    def orders(self, params: OrderFilters) -> Document:
        filters = params.model_dump(include={"customer_id", "status"}, exclude_none=True)
        if params.q:
            filters.update(text_filter(params.q, "order_id", "customer_id"))
        return self.list_page("orders", filters, params, [("created_at", -1), ("order_id", 1)])

    def reviews(self, params: ReviewFilters) -> Document:
        filters = params.model_dump(include={"customer_id", "product_id", "rating"}, exclude_none=True)
        if params.q:
            filters.update(text_filter(params.q, "review_id", "product_id", "customer_id", "comment"))
        return self.list_page("reviews", filters, params, [("created_at", -1), ("review_id", 1)])

    def get(self, collection: str, id_field: str, entity_id: str) -> Document | None:
        return normalize(self.db[collection].find_one({id_field: entity_id}, {"_id": 0}))

    def references(self, collection: str, filters: Document | None = None) -> list[Document]:
        return list(self.db[collection].find(filters or {}, {"_id": 0}).sort("name", 1))

    def search(self, query: str) -> list[SearchResult]:
        results = []
        for collection, kind, label in (
            ("products", "product", "name"),
            ("customers", "customer", "name"),
            ("orders", "order", "order_id"),
            ("reviews", "review", "review_id"),
            ("categories", "category", "name"),
            ("brands", "brand", "name"),
        ):
            key = f"{kind}_id"
            documents = self.db[collection].find(
                text_filter(query, *{key, label}), {"_id": 0, key: 1, label: 1},
            ).sort(key, 1).limit(4)
            results.extend(SearchResult(id=row[key], type=kind, label=row[label]) for row in documents)
        return results

    def product_details(self, product: Document) -> Document:
        ratings = next(self.db.reviews.aggregate([
            {"$match": {"product_id": product["product_id"]}},
            {"$group": {"_id": None, "average_rating": {"$avg": "$rating"}, "reviews_count": {"$sum": 1}}},
        ]), {})
        return {
            **product,
            "category": self.get("categories", "category_id", product["category_id"]),
            "brand": self.get("brands", "brand_id", product["brand_id"]),
            "average_rating": ratings.get("average_rating"),
            "reviews_count": ratings.get("reviews_count", 0),
        }

    def customer_details(self, customer: Document) -> Document:
        completed = {"$eq": ["$status", "completed"]}
        orders = next(self.db.orders.aggregate([
            {"$match": {"customer_id": customer["customer_id"]}},
            {"$group": {
                "_id": None,
                "order_count": {"$sum": 1},
                "completed_order_count": {"$sum": {"$cond": [completed, 1, 0]}},
                "total_spent": {"$sum": {"$cond": [completed, "$total", 0]}},
            }},
        ]), {})
        return {
            **customer,
            "categories": self.references("categories", {"category_id": {"$in": customer.get("preferences", [])}}),
            "order_count": orders.get("order_count", 0),
            "completed_order_count": orders.get("completed_order_count", 0),
            "total_spent": normalize(orders.get("total_spent", 0)),
        }
