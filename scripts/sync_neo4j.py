
import os

from pathlib import Path
from collections import defaultdict
from dotenv import load_dotenv
from pymongo import MongoClient
from neo4j import GraphDatabase


# ==========================================
# 1. CONFIGURATION
# ==========================================

ROOT = Path(__file__).resolve().parents[1]

load_dotenv(ROOT / ".env")

MONGO_URI = os.getenv("MONGO_URI")
MONGO_DATABASE = os.getenv("MONGO_DATABASE", "smartcommerce")

NEO4J_URI = os.getenv("NEO4J_URI")
NEO4J_USERNAME = os.getenv("NEO4J_USERNAME", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD")
NEO4J_DATABASE = os.getenv("NEO4J_DATABASE", "neo4j")

BATCH_SIZE = 500

NODE_TYPES = {
    "categories": ("Category", "category_id"),
    "brands": ("Brand", "brand_id"),
    "customers": ("Customer", "customer_id"),
    "products": ("Product", "product_id"),
    "orders": ("Order", "order_id"),
    "reviews": ("Review", "review_id")
}


# ==========================================
# 2. BATCH PROCESSING
# ==========================================

def write_batch(tx, query, rows):

    result = tx.run(query, rows=rows).single()
    processed = result["processed"]

    if processed != len(rows):
        raise RuntimeError(
            f"Expected {len(rows)}, processed {processed}"
        )

    return processed


def execute_batches(session, query, rows):

    total = 0

    for i in range(0, len(rows), BATCH_SIZE):

        batch = rows[i:i + BATCH_SIZE]

        total += session.execute_write(
            write_batch,
            query,
            batch
        )

    return total


# ==========================================
# 3. SYNCHRONIZE NODES
# ==========================================

def sync_nodes(session, data):

    print("\n[PHASE 1] Synchronizing nodes")

    for collection, (label, key) in NODE_TYPES.items():

        rows = []

        for document in data[collection]:

            row = {
                k: v
                for k, v in document.items()
                if k not in (
                    "_id",
                    "attributes",
                    "items",
                    "email"
                )
            }

            if not row.get(key):
                raise ValueError(f"Missing ID: {key}")

            rows.append(row)

        query = f"""
        UNWIND $rows AS row

        MERGE (n:{label} {{{key}: row.{key}}})

        SET n += row

        RETURN count(*) AS processed
        """

        count = execute_batches(
            session, query, rows
        )

        print(f"[OK] {label}: {count} nodes")


# ==========================================
# 4. PRODUCT RELATIONSHIPS
# ==========================================

def sync_product_relationships(session, data):

    query_category = """
    UNWIND $rows AS row

    MATCH (p:Product {product_id: row.product_id})
    MATCH (c:Category {category_id: row.category_id})

    MERGE (p)-[:BELONGS_TO]->(c)

    RETURN count(*) AS processed
    """

    query_brand = """
    UNWIND $rows AS row

    MATCH (p:Product {product_id: row.product_id})
    MATCH (b:Brand {brand_id: row.brand_id})

    MERGE (p)-[:MADE_BY]->(b)

    RETURN count(*) AS processed
    """

    rows = [
        {
            "product_id": p["product_id"],
            "category_id": p["category_id"],
            "brand_id": p["brand_id"]
        }
        for p in data["products"]
    ]

    count = execute_batches(
        session, query_category, rows
    )

    print(f"[OK] BELONGS_TO: {count}")

    count = execute_batches(
        session, query_brand, rows
    )

    print(f"[OK] MADE_BY: {count}")


# ==========================================
# 5. ORDER RELATIONSHIPS
# ==========================================

def sync_order_relationships(session, data):

    placed_rows = []
    contains_rows = []

    purchases = defaultdict(int)

    for order in data["orders"]:

        placed_rows.append({
            "customer_id": order["customer_id"],
            "order_id": order["order_id"]
        })

        for item in order["items"]:

            contains_rows.append({
                "order_id": order["order_id"],
                "product_id": item["product_id"],
                "quantity": item["quantity"],
                "price": item["price"]
            })

            if order["status"] == "completed":

                key = (
                    order["customer_id"],
                    item["product_id"]
                )

                purchases[key] += item["quantity"]

    query_placed = """
    UNWIND $rows AS row

    MATCH (c:Customer {customer_id: row.customer_id})
    MATCH (o:Order {order_id: row.order_id})

    MERGE (c)-[:PLACED]->(o)

    RETURN count(*) AS processed
    """

    query_contains = """
    UNWIND $rows AS row

    MATCH (o:Order {order_id: row.order_id})
    MATCH (p:Product {product_id: row.product_id})

    MERGE (o)-[r:CONTAINS]->(p)

    SET r.quantity = row.quantity,
        r.price = row.price

    RETURN count(*) AS processed
    """

    query_purchased = """
    UNWIND $rows AS row

    MATCH (c:Customer {customer_id: row.customer_id})
    MATCH (p:Product {product_id: row.product_id})

    MERGE (c)-[r:PURCHASED]->(p)

    SET r.quantity = row.quantity

    RETURN count(*) AS processed
    """

    purchase_rows = [
        {
            "customer_id": customer_id,
            "product_id": product_id,
            "quantity": quantity
        }
        for (customer_id, product_id), quantity
        in purchases.items()
    ]

    operations = [
        ("PLACED", query_placed, placed_rows),
        ("CONTAINS", query_contains, contains_rows),
        ("PURCHASED", query_purchased, purchase_rows)
    ]

    for name, query, rows in operations:

        count = execute_batches(
            session, query, rows
        )

        print(f"[OK] {name}: {count}")


# ==========================================
# 6. REVIEW RELATIONSHIPS
# ==========================================

def sync_review_relationships(session, data):

    rows = [
        {
            "review_id": r["review_id"],
            "customer_id": r["customer_id"],
            "product_id": r["product_id"]
        }
        for r in data["reviews"]
    ]

    query_writes = """
    UNWIND $rows AS row

    MATCH (c:Customer {customer_id: row.customer_id})
    MATCH (r:Review {review_id: row.review_id})

    MERGE (c)-[:WRITES]->(r)

    RETURN count(*) AS processed
    """

    query_about = """
    UNWIND $rows AS row

    MATCH (r:Review {review_id: row.review_id})
    MATCH (p:Product {product_id: row.product_id})

    MERGE (r)-[:ABOUT]->(p)

    RETURN count(*) AS processed
    """

    count = execute_batches(
        session, query_writes, rows
    )

    print(f"[OK] WRITES: {count}")

    count = execute_batches(
        session, query_about, rows
    )

    print(f"[OK] ABOUT: {count}")


# ==========================================
# 7. GRAPH STATISTICS
# ==========================================

def print_statistics(session):

    print("\n[PHASE 3] Graph statistics")

    nodes = session.run("""
        MATCH (n)
        RETURN count(n) AS total
    """).single()["total"]

    relationships = session.run("""
        MATCH ()-[r]->()
        RETURN count(r) AS total
    """).single()["total"]

    print(f"Total nodes: {nodes}")
    print(f"Total relationships: {relationships}")

    results = session.run("""
        MATCH ()-[r]->()
        RETURN type(r) AS relation,
               count(r) AS total
        ORDER BY relation
    """)

    for record in results:
        print(
            f"{record['relation']}: "
            f"{record['total']}"
        )

    print("=" * 60)

    if nodes >= 500 and relationships >= 1500:
        print("[OK] Academic volume requirements satisfied.")
    else:
        raise RuntimeError("Insufficient graph volume")


# ==========================================
# 8. MAIN PROGRAM
# ==========================================

def main():

    if not all([
        MONGO_URI,
        NEO4J_URI,
        NEO4J_PASSWORD
    ]):
        raise RuntimeError("Missing environment variables")

    print("\nSmartCommerce - Neo4j Synchronization")
    print("=" * 60)

    with MongoClient(
        MONGO_URI,
        serverSelectionTimeoutMS=5000,
        tz_aware=True
    ) as mongo:

        mongo.admin.command("ping")

        print("[OK] Connected to MongoDB")

        db = mongo[MONGO_DATABASE]

        data = {
            name: list(db[name].find({}, {"_id": 0}))
            for name in NODE_TYPES
        }

    with GraphDatabase.driver(
        NEO4J_URI,
        auth=(NEO4J_USERNAME, NEO4J_PASSWORD)
    ) as driver:

        driver.verify_connectivity()

        print("[OK] Connected to Neo4j")

        with driver.session(
            database=NEO4J_DATABASE
        ) as session:

            sync_nodes(session, data)

            print("\n[PHASE 2] Synchronizing relationships")

            sync_product_relationships(session, data)
            sync_order_relationships(session, data)
            sync_review_relationships(session, data)

            print_statistics(session)

    print("[SUCCESS] Synchronization completed.")


if __name__ == "__main__":
    main()

