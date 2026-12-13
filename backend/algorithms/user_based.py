
import argparse

from collections import defaultdict

from .graph_data import load_graph_data


# ==========================================
# 1. JACCARD SIMILARITY
# ==========================================

def jaccard_similarity(set_a, set_b):

    intersection = len(set_a & set_b)
    union = len(set_a | set_b)

    if union == 0:
        return 0.0

    return intersection / union


# ==========================================
# 2. FIND SIMILAR CUSTOMERS
# ==========================================

def find_similar_customers(
    customer_id,
    purchases,
    top_k=20
):

    if customer_id not in purchases:
        raise ValueError("Customer not found")

    target_products = purchases[customer_id]

    similarities = []

    for other_id, other_products in purchases.items():

        if other_id == customer_id:
            continue

        score = jaccard_similarity(
            target_products,
            other_products
        )

        if score > 0:

            similarities.append({
                "customer_id": other_id,
                "similarity": score,
                "common_products": sorted(
                    target_products & other_products
                )
            })

    similarities.sort(
        key=lambda item: (
            -item["similarity"],
            item["customer_id"]
        )
    )

    return similarities[:top_k]


# ==========================================
# 3. GENERATE RECOMMENDATIONS
# ==========================================

def recommend_user_based(
    customer_id,
    purchases,
    products,
    top_k=20,
    limit=10
):

    neighbors = find_similar_customers(
        customer_id,
        purchases,
        top_k
    )

    purchased = purchases[customer_id]

    scores = defaultdict(float)
    explanations = defaultdict(list)

    for neighbor in neighbors:

        other_id = neighbor["customer_id"]
        similarity = neighbor["similarity"]

        candidates = purchases[other_id] - purchased

        for product_id in candidates:

            product = products.get(product_id)

            if not product or product["stock"] <= 0:
                continue

            scores[product_id] += similarity

            explanations[product_id].append({
                "customer_id": other_id,
                "similarity": round(similarity, 4),
                "common_products": neighbor["common_products"]
            })

    ranked = sorted(
        scores.items(),
        key=lambda item: (-item[1], item[0])
    )[:limit]

    recommendations = []

    for product_id, score in ranked:

        recommendations.append({
            **products[product_id],
            "score": round(score, 4),
            "algorithm": "user_based_jaccard",
            "supporting_customers": len(
                explanations[product_id]
            ),
            "explanation": explanations[product_id]
        })

    return recommendations


# ==========================================
# 4. TERMINAL DEMONSTRATION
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

    print("\nSmartCommerce - User-Based Recommendation")
    print("=" * 65)

    print(f"Customers loaded: {len(purchases)}")
    print(f"Products loaded: {len(products)}")
    print(f"Target customer: {customer_id}")

    neighbors = find_similar_customers(
        customer_id,
        purchases
    )

    print("\n[PHASE 1] Similar customers")

    for neighbor in neighbors[:10]:

        print(
            f"{neighbor['customer_id']} | "
            f"Jaccard: {neighbor['similarity']:.4f} | "
            f"Common products: "
            f"{len(neighbor['common_products'])}"
        )

    recommendations = recommend_user_based(
        customer_id,
        purchases,
        products
    )

    print("\n[PHASE 2] Recommended products")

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
            f"   Supporting customers: "
            f"{product['supporting_customers']}"
        )

        print("   Explanation:")

        for evidence in product["explanation"][:3]:

            print(
                f"   - Customer {evidence['customer_id']}"
                f" | Similarity: {evidence['similarity']}"
                f" | Shared products: "
                f"{evidence['common_products']}"
            )

    if not recommendations:
        print("No recommendations available.")

    print("\n" + "=" * 65)
    print("[SUCCESS] User-Based algorithm completed.")


if __name__ == "__main__":
    main()

