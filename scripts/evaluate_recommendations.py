
import os
import json

from pathlib import Path
from time import perf_counter
from statistics import mean

from dotenv import load_dotenv
from neo4j import GraphDatabase

from backend.algorithms.user_based import recommend_user_based
from backend.algorithms.item_based import recommend_item_based
from backend.algorithms.hybrid import recommend_hybrid


# ==========================================
# CONFIGURATION
# ==========================================

ROOT = Path(__file__).resolve().parents[1]

load_dotenv(ROOT / ".env")

TOP_K = 10
CUTOFF = "2026-09-01T00:00:00Z"


# ==========================================
# 1. TEMPORAL TRAIN / TEST SPLIT
# ==========================================

def load_evaluation_data():

    uri = os.getenv("NEO4J_URI")
    username = os.getenv("NEO4J_USERNAME", "neo4j")
    password = os.getenv("NEO4J_PASSWORD")
    database = os.getenv("NEO4J_DATABASE", "neo4j")

    if not uri or not password:
        raise RuntimeError("Missing Neo4j configuration")

    query = """
    MATCH (c:Customer)-[:PLACED]->
          (o:Order {status: "completed"})
          -[:CONTAINS]->(p:Product)

    WITH c, p, min(o.created_at) AS first_purchase

    RETURN c.customer_id AS customer_id,
           p.product_id AS product_id,
           first_purchase < datetime($cutoff) AS training
    """

    with GraphDatabase.driver(
        uri,
        auth=(username, password)
    ) as driver:

        driver.verify_connectivity()

        with driver.session(database=database) as session:

            customers = [
                record["customer_id"]
                for record in session.run("""
                    MATCH (c:Customer)
                    RETURN c.customer_id AS customer_id
                """)
            ]

            products = {
                record["product_id"]: dict(record)
                for record in session.run("""
                    MATCH (p:Product)
                    RETURN p.product_id AS product_id,
                           p.name AS name,
                           p.price AS price,
                           p.stock AS stock,
                           p.category_id AS category_id
                """)
            }

            train = {
                customer: set()
                for customer in customers
            }

            test = {
                customer: set()
                for customer in customers
            }

            for record in session.run(
                query,
                cutoff=CUTOFF
            ):

                customer = record["customer_id"]
                product = record["product_id"]

                if record["training"]:
                    train[customer].add(product)
                else:
                    test[customer].add(product)

    # Keep only available, previously unseen test products

    for customer in customers:

        test[customer] = {
            product
            for product in test[customer]
            if product not in train[customer]
            and products[product]["stock"] > 0
        }

    return train, test, products


# ==========================================
# 2. EVALUATION METRICS
# ==========================================

def calculate_metrics(recommended, relevant, k):

    hits = len(set(recommended) & relevant)

    precision = hits / k

    recall = (
        hits / len(relevant)
        if relevant else 0.0
    )

    f1 = (
        2 * precision * recall / (precision + recall)
        if precision + recall > 0 else 0.0
    )

    return {
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "hit_rate": int(hits > 0)
    }


# ==========================================
# 3. EVALUATE ONE ALGORITHM
# ==========================================

def evaluate(algorithm, train, test, products):

    results = []
    execution_times = []
    recommended_catalog = set()

    eligible_customers = [
        customer
        for customer in sorted(train)
        if train[customer] and test[customer]
    ]

    if not eligible_customers:
        raise RuntimeError("No eligible test customers")

    for customer in eligible_customers:

        start = perf_counter()

        recommendations = algorithm(
            customer,
            train,
            products,
            limit=TOP_K
        )

        elapsed = (
            perf_counter() - start
        ) * 1000

        execution_times.append(elapsed)

        recommended = [
            product["product_id"]
            for product in recommendations
        ]

        recommended_catalog.update(recommended)

        metrics = calculate_metrics(
            recommended,
            test[customer],
            TOP_K
        )

        results.append(metrics)

    available_products = sum(
        1 for product in products.values()
        if product["stock"] > 0
    )

    return {
        "evaluated_customers": len(results),

        "precision_at_10": mean(
            r["precision"] for r in results
        ),

        "recall_at_10": mean(
            r["recall"] for r in results
        ),

        "f1_at_10": mean(
            r["f1"] for r in results
        ),

        "hit_rate_at_10": mean(
            r["hit_rate"] for r in results
        ),

        "coverage": (
            len(recommended_catalog) / available_products
            if available_products else 0.0
        ),

        "average_execution_ms": mean(
            execution_times
        )
    }


# ==========================================
# 4. DISPLAY RESULTS
# ==========================================

def print_results(name, results):

    print(f"\n{name}")
    print("-" * 50)

    for key, value in results.items():

        if key == "evaluated_customers":

            print(f"{key:25}: {value}")

        elif key == "average_execution_ms":

            print(f"{key:25}: {value:.4f} ms")

        else:

            print(f"{key:25}: {value * 100:.2f}%")


# ==========================================
# 5. COMPARE ALL ALGORITHMS
# ==========================================

def compare_algorithms(all_results):

    print("\n" + "=" * 80)
    print("ALGORITHM COMPARISON")
    print("=" * 80)

    print(
        f"{'Metric':25}"
        f"{'Jaccard':>15}"
        f"{'Cosine':>15}"
        f"{'Hybrid':>15}"
    )

    print("-" * 80)

    metrics = [
        "precision_at_10",
        "recall_at_10",
        "f1_at_10",
        "hit_rate_at_10",
        "coverage",
        "average_execution_ms"
    ]

    for metric in metrics:

        values = []

        for algorithm in [
            "user_based",
            "item_based",
            "hybrid"
        ]:

            value = all_results[algorithm][metric]

            if metric == "average_execution_ms":

                values.append(f"{value:.4f} ms")

            else:

                values.append(f"{value * 100:.2f}%")

        print(
            f"{metric:25}"
            f"{values[0]:>15}"
            f"{values[1]:>15}"
            f"{values[2]:>15}"
        )

    print("-" * 80)

    best_precision = max(
        all_results,
        key=lambda name:
        all_results[name]["precision_at_10"]
    )

    best_recall = max(
        all_results,
        key=lambda name:
        all_results[name]["recall_at_10"]
    )

    best_f1 = max(
        all_results,
        key=lambda name:
        all_results[name]["f1_at_10"]
    )

    best_coverage = max(
        all_results,
        key=lambda name:
        all_results[name]["coverage"]
    )

    fastest = min(
        all_results,
        key=lambda name:
        all_results[name]["average_execution_ms"]
    )

    print("\nBEST OBSERVED PERFORMANCES")
    print("-" * 50)

    print(f"Best precision : {best_precision}")
    print(f"Best recall    : {best_recall}")
    print(f"Best F1-score  : {best_f1}")
    print(f"Best coverage  : {best_coverage}")
    print(f"Fastest        : {fastest}")


# ==========================================
# 6. MAIN PROGRAM
# ==========================================

def main():

    print("\nSmartCommerce - Algorithm Evaluation")
    print("=" * 60)

    train, test, products = load_evaluation_data()

    print(f"Temporal cutoff: {CUTOFF}")
    print(f"Customers: {len(train)}")
    print(f"Products: {len(products)}")
    print(f"Top K: {TOP_K}")

    print(
        "Training interactions:",
        sum(len(items) for items in train.values())
    )

    print(
        "Test interactions:",
        sum(len(items) for items in test.values())
    )

    print(
        "Eligible customers:",
        sum(
            bool(train[c] and test[c])
            for c in train
        )
    )

    # Evaluate User-Based Jaccard

    print("\n[PHASE 1] Evaluating User-Based Jaccard")

    user_results = evaluate(
        recommend_user_based,
        train,
        test,
        products
    )

    # Evaluate Item-Based Cosine

    print("\n[PHASE 2] Evaluating Item-Based Cosine")

    item_results = evaluate(
        recommend_item_based,
        train,
        test,
        products
    )

    # Evaluate Hybrid Recommendation

    print("\n[PHASE 3] Evaluating Hybrid Recommendation")

    hybrid_results = evaluate(
        recommend_hybrid,
        train,
        test,
        products
    )

    # Display individual results

    print_results(
        "User-Based Jaccard",
        user_results
    )

    print_results(
        "Item-Based Cosine",
        item_results
    )

    print_results(
        "Hybrid Recommendation",
        hybrid_results
    )

    # Compare algorithms

    all_results = {
        "user_based": user_results,
        "item_based": item_results,
        "hybrid": hybrid_results
    }

    compare_algorithms(all_results)

    # Prepare JSON output

    output = {
        "cutoff": CUTOFF,
        "top_k": TOP_K,
        "hybrid_alpha": 0.5,
        "training_interactions": sum(
            len(items) for items in train.values()
        ),
        "test_interactions": sum(
            len(items) for items in test.values()
        ),
        "user_based": user_results,
        "item_based": item_results,
        "hybrid": hybrid_results
    }

    output_dir = ROOT / "datasets" / "processed"

    output_dir.mkdir(
        parents=True,
        exist_ok=True
    )

    output_file = (
        output_dir / "evaluation_results.json"
    )

    with output_file.open(
        "w", encoding="utf-8"
    ) as file:

        json.dump(output, file, indent=4)

    print("\n" + "=" * 60)
    print(f"Results saved to: {output_file}")
    print("[SUCCESS] Algorithm evaluation completed.")


if __name__ == "__main__":
    main()
