
import argparse

from math import sqrt
from collections import defaultdict

from .graph_data import load_graph_data


# ==========================================
# 1. BUILD PRODUCT-CUSTOMER INDEX
# ==========================================

def build_product_customers(purchases):

    product_customers = defaultdict(set)

    for customer_id, product_ids in purchases.items():

        for product_id in product_ids:

            product_customers[product_id].add(
                customer_id
            )

    return product_customers


# ==========================================
# 2. COSINE SIMILARITY
# ==========================================

def cosine_similarity(customers_a, customers_b):

    if not customers_a or not customers_b:
        return 0.0

    intersection = len(
        customers_a & customers_b
    )

    denominator = sqrt(
        len(customers_a) * len(customers_b)
    )

    return intersection / denominator


# ==========================================
# 3. FIND SIMILAR PRODUCTS
# ==========================================

def find_similar_products(
    product_id,
    product_customers,
    top_k=10
):

    target_customers = product_customers.get(
        product_id, set()
    )

    similarities = []

    for other_id, other_customers in \
            product_customers.items():

        if other_id == product_id:
            continue

        score = cosine_similarity(
            target_customers,
            other_customers
        )

        if score > 0:

            similarities.append({
                "product_id": other_id,
                "similarity": score,
                "common_customers": len(
                    target_customers & other_customers
                )
            })

    similarities.sort(
        key=lambda item: (
            -item["similarity"],
            item["product_id"]
        )
    )

    return similarities[:top_k]


# ==========================================
# 4. GENERATE RECOMMENDATIONS
# ==========================================

def recommend_item_based(
    customer_id,
    purchases,
    products,
    limit=10
):

    if customer_id not in purchases:
        raise ValueError("Customer not found")

    purchased = purchases[customer_id]

    product_customers = build_product_customers(
        purchases
    )

    scores = defaultdict(float)
    explanations = defaultdict(list)

    for source_id in sorted(purchased):

        source_customers = product_customers.get(
            source_id, set()
        )

        for candidate_id in sorted(product_customers):

            # Exclude already purchased products
            if candidate_id in purchased:
                continue

            product = products.get(candidate_id)

            # Exclude unavailable products
            if not product or product["stock"] <= 0:
                continue

            candidate_customers = product_customers[
                candidate_id
            ]

            similarity = cosine_similarity(
                source_customers,
                candidate_customers
            )

            if similarity <= 0:
                continue

            scores[candidate_id] += similarity

            explanations[candidate_id].append({
                "source_product_id": source_id,
                "source_product_name": products.get(
                    source_id, {}
                ).get("name", source_id),
                "similarity": round(similarity, 4),
                "common_customers": len(
                    source_customers
                    & candidate_customers
                )
            })

    ranked = sorted(
        scores.items(),
        key=lambda item: (-item[1], item[0])
    )[:limit]

    recommendations = []

    for product_id, score in ranked:

        evidence = sorted(
            explanations[product_id],
            key=lambda item: (
                -item["similarity"],
                item["source_product_id"]
            )
        )

        recommendations.append({
            **products[product_id],
            "score": round(score, 4),
            "algorithm": "item_based_cosine",
            "supporting_products": len(evidence),
            "explanation": evidence
        })

    return recommendations


# ==========================================
# 5. TERMINAL DEMONSTRATION
# ==========================================

def main():

    parser = argparse.ArgumentParser()

    parser.add_argument(
        "customer_id",
        nargs="?",
        default="C0001"
    )

    args = parser.parse_args()

    purchases, products = load_graph_data()

    customer_id = args.customer_id

    if customer_id not in purchases:
        raise ValueError("Customer not found")

    print("\nSmartCommerce - Item-Based Recommendation")
    print("=" * 65)

    print(f"Customers loaded: {len(purchases)}")
    print(f"Products loaded: {len(products)}")
    print(f"Target customer: {customer_id}")
    print(
        f"Purchased products: "
        f"{len(purchases[customer_id])}"
    )

    recommendations = recommend_item_based(
        customer_id,
        purchases,
        products
    )

    print("\n[PHASE 1] Recommended products")

    for rank, product in enumerate(
        recommendations, start=1
    ):

        print(
            f"\n{rank}. {product['name']}"
            f" ({product['product_id']})"
        )

        print(f"   Price: {product['price']} MAD")
        print(f"   Score: {product['score']}")

        print(
            f"   Supporting products: "
            f"{product['supporting_products']}"
        )

        print("   Explanation:")

        for evidence in product["explanation"][:3]:

            print(
                f"   - Purchased product: "
                f"{evidence['source_product_id']}"
                f" | Cosine: {evidence['similarity']}"
                f" | Common customers: "
                f"{evidence['common_customers']}"
            )

    if not recommendations:
        print("No recommendations available.")

    print("\n" + "=" * 65)
    print("[SUCCESS] Item-Based algorithm completed.")


if __name__ == "__main__":
    main()

