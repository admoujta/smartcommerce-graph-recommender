from backend.models.dates import DateRange
from backend.models.schemas import Analytics
from backend.repositories.mongo import MongoRepository, normalize

COMPLETED = {"$match": {"status": "completed"}}

PRODUCT_NAME = [
    {"$lookup": {"from": "products", "localField": "_id", "foreignField": "product_id", "as": "product"}},
    {"$unwind": "$product"},
]


def dashboard(repository: MongoRepository, period: DateRange | None = None) -> Analytics:
    db = repository.db
    bounds = period.mongo() if period else {}
    window = [{"$match": {"created_at": bounds}}] if bounds else []
    orders = next(db.orders.aggregate([
        *window,
        {"$facet": {
            "statuses": [
                {"$group": {"_id": "$status", "count": {"$sum": 1}}},
            ],
            "sales": [
                COMPLETED,
                {"$group": {"_id": None, "revenue": {"$sum": "$total"}, "average": {"$avg": "$total"}}},
            ],
            "months": [
                COMPLETED,
                {"$group": {
                    "_id": {"$dateToString": {"format": "%Y-%m", "date": "$created_at", "timezone": "UTC"}},
                    "revenue": {"$sum": "$total"},
                    "orders_count": {"$sum": 1},
                }},
                {"$sort": {"_id": 1}},
                {"$project": {"_id": 0, "month": "$_id", "revenue": 1, "orders_count": 1}},
            ],
            "bestsellers": [
                COMPLETED,
                {"$unwind": "$items"},
                {"$group": {
                    "_id": "$items.product_id",
                    "quantity_sold": {"$sum": "$items.quantity"},
                    "revenue": {"$sum": {"$multiply": ["$items.quantity", "$items.price"]}},
                }},
                {"$sort": {"quantity_sold": -1, "_id": 1}},
                {"$limit": 10},
                *PRODUCT_NAME,
                {"$project": {
                    "_id": 0, "product_id": "$_id", "name": "$product.name", "quantity_sold": 1, "revenue": 1,
                }},
            ],
        }},
    ]))
    statuses = dict.fromkeys(("completed", "pending", "cancelled"), 0)
    statuses.update((record["_id"], record["count"]) for record in orders["statuses"])
    sales = orders["sales"][0] if orders["sales"] else {}
    ratings = list(db.reviews.aggregate([
        *window,
        {"$group": {"_id": "$product_id", "average_rating": {"$avg": "$rating"}, "reviews_count": {"$sum": 1}}},
        {"$match": {"reviews_count": {"$gte": 5}}},
        {"$sort": {"average_rating": -1, "reviews_count": -1, "_id": 1}},
        {"$limit": 10},
        *PRODUCT_NAME,
        {"$project": {
            "_id": 0, "product_id": "$_id", "name": "$product.name", "average_rating": 1, "reviews_count": 1,
        }},
    ]))
    stock = {"stock": 0}
    return Analytics(
        total_customers=db.customers.count_documents({}),
        total_products=db.products.count_documents({}),
        total_orders=sum(statuses.values()),
        completed_orders=statuses["completed"],
        simulated_revenue=normalize(sales.get("revenue", 0)),
        average_order_value=normalize(sales.get("average", 0)),
        monthly_revenue=normalize(orders["months"]),
        best_sellers=normalize(orders["bestsellers"]),
        order_statuses=statuses,
        product_ratings=ratings,
        out_of_stock_count=db.products.count_documents(stock),
        out_of_stock=normalize(list(db.products.find(stock, {"_id": 0}).sort("product_id", 1).limit(10))),
    )
