
import os
import json

from pathlib import Path
from datetime import datetime
from dotenv import load_dotenv
from pymongo import MongoClient, ReplaceOne


# ==========================================
# 1. CONFIGURATION
# ==========================================

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "datasets" / "raw"

load_dotenv(ROOT / ".env")

MONGO_URI = os.getenv("MONGO_URI")
MONGO_DATABASE = os.getenv(
    "MONGO_DATABASE", "smartcommerce"
)

COLLECTIONS = {
    "categories": "category_id",
    "brands": "brand_id",
    "customers": "customer_id",
    "products": "product_id",
    "orders": "order_id",
    "reviews": "review_id"
}


# ==========================================
# 2. LOAD JSON DATA
# ==========================================

def load_data(collection_name):

    path = DATA_DIR / f"{collection_name}.json"

    with path.open("r", encoding="utf-8") as file:
        documents = json.load(file)

    for document in documents:

        if "created_at" in document:
            document["created_at"] = datetime.fromisoformat(
                document["created_at"]
            )

    return documents


# ==========================================
# 3. VALIDATE REFERENCES
# ==========================================

def validate_references(data):

    ids = {}

    for name, key in COLLECTIONS.items():

        values = [doc[key] for doc in data[name]]

        if len(values) != len(set(values)):
            raise ValueError(f"Duplicate IDs in {name}")

        ids[name] = set(values)

    for customer in data["customers"]:
        for category_id in customer.get("preferences", []):
            if category_id not in ids["categories"]:
                raise ValueError("Invalid customer preference")

    for product in data["products"]:

        if product["category_id"] not in ids["categories"]:
            raise ValueError("Invalid product category")

        if product["brand_id"] not in ids["brands"]:
            raise ValueError("Invalid product brand")

    completed_purchases = set()

    for order in data["orders"]:

        if order["customer_id"] not in ids["customers"]:
            raise ValueError("Invalid order customer")

        total = 0

        for item in order["items"]:

            if item["product_id"] not in ids["products"]:
                raise ValueError("Invalid order product")

            total += item["price"] * item["quantity"]

            if order["status"] == "completed":
                completed_purchases.add((
                    order["customer_id"],
                    item["product_id"]
                ))

        if total != order["total"]:
            raise ValueError("Invalid order total")

    for review in data["reviews"]:

        pair = (
            review["customer_id"],
            review["product_id"]
        )

        if pair not in completed_purchases:
            raise ValueError("Review without completed purchase")

    print("[OK] All references are valid.")


# ==========================================
# 4. IMPORT COLLECTION
# ==========================================

def import_collection(db, name, key, documents):

    operations = [
        ReplaceOne(
            {key: document[key]},
            document,
            upsert=True
        )
        for document in documents
    ]

    result = db[name].bulk_write(operations)

    print(
        f"[OK] {name}: "
        f"inserted={result.upserted_count}, "
        f"matched={result.matched_count}, "
        f"modified={result.modified_count}, "
        f"total={db[name].count_documents({})}"
    )


# ==========================================
# 5. MAIN PROGRAM
# ==========================================

def main():

    if not MONGO_URI:
        raise RuntimeError("MONGO_URI is missing in .env")

    print("\nSmartCommerce - MongoDB Import")
    print("=" * 60)

    data = {
        name: load_data(name)
        for name in COLLECTIONS
    }

    validate_references(data)

    with MongoClient(
        MONGO_URI,
        serverSelectionTimeoutMS=5000
    ) as client:

        client.admin.command("ping")
        print("[OK] Connected to MongoDB")

        db = client[MONGO_DATABASE]

        missing = set(COLLECTIONS) - set(
            db.list_collection_names()
        )

        if missing:
            raise RuntimeError(
                f"Missing collections: {missing}"
            )

        for name, key in COLLECTIONS.items():
            import_collection(
                db, name, key, data[name]
            )

        total = sum(
            db[name].count_documents({})
            for name in COLLECTIONS
        )

        print("=" * 60)
        print(f"Total documents in MongoDB: {total}")
        print("[SUCCESS] MongoDB import completed.")


if __name__ == "__main__":
    main()

