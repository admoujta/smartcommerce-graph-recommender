
import argparse

from .graph_data import load_graph_data
from .user_based import recommend_user_based
from .item_based import recommend_item_based


# ==========================================
# 1. NORMALIZE SCORES
# ==========================================

def normalize_scores(recommendations):

    if not recommendations:
        return {}

    max_score = max(
        product["score"]
        for product in recommendations
    )

    if max_score <= 0:
        return {}

    return {
        product["product_id"]: (
            product["score"] / max_score
        )
        for product in recommendations
    }


# ==========================================
# 2. HYBRID RECOMMENDATION
# ==========================================

def recommend_hybrid(
    customer_id,
    purchases,
    products,
    limit=10,
    alpha=0.5
):

    if not 0 <= alpha <= 1:
        raise ValueError(
            "Alpha must be between 0 and 1"
        )

    user_results = recommend_user_based(
        customer_id,
        purchases,
        products,
        limit=len(products)
    )

    item_results = recommend_item_based(
        customer_id,
        purchases,
        products,
        limit=len(products)
    )

    user_scores = normalize_scores(user_results)
    item_scores = normalize_scores(item_results)

    user_details = {
        p["product_id"]: p
        for p in user_results
    }

    item_details = {
        p["product_id"]: p
        for p in item_results
    }

    candidates = set(user_scores) | set(item_scores)

    recommendations = []

    for product_id in candidates:

        user_score = user_scores.get(
            product_id, 0.0
        )

        item_score = item_scores.get(
            product_id, 0.0
        )

        hybrid_score = (
            alpha * user_score
            + (1 - alpha) * item_score
        )

        if hybrid_score <= 0:
            continue

        recommendations.append({
            **products[product_id],

            "score": hybrid_score,

            "user_score": round(user_score, 4),

            "item_score": round(item_score, 4),

            "algorithm": "hybrid",

            "alpha": alpha,

            "explanation": {
                "user_based": user_details.get(
                    product_id, {}
                ).get("explanation", []),

                "item_based": item_details.get(
                    product_id, {}
                ).get("explanation", [])
            }
        })

    recommendations.sort(
        key=lambda product: (
            -product["score"],
            product["product_id"]
        )
    )

    recommendations = recommendations[:limit]

    for product in recommendations:
        product["score"] = round(
            product["score"], 4
        )

    return recommendations


# ==========================================
# 3. TERMINAL DEMONSTRATION
# ==========================================

def main():

    parser = argparse.ArgumentParser()

    parser.add_argument(
        "customer_id",
        nargs="?",
        default="C0001"
    )

    parser.add_argument(
        "--alpha",
        type=float,
        default=0.5
    )

    args = parser.parse_args()

    purchases, products = load_graph_data()

    recommendations = recommend_hybrid(
        args.customer_id,
        purchases,
        products,
        alpha=args.alpha
    )

    print("\nSmartCommerce - Hybrid Recommendation")
    print("=" * 65)

    print(f"Customer: {args.customer_id}")
    print(f"User-Based weight: {args.alpha:.0%}")
    print(f"Item-Based weight: {1-args.alpha:.0%}")

    for rank, product in enumerate(
        recommendations, start=1
    ):

        print(
            f"\n{rank}. {product['name']}"
            f" ({product['product_id']})"
        )

        print(f"   Price: {product['price']} MAD")
        print(f"   Hybrid score: {product['score']}")
        print(f"   Jaccard score: {product['user_score']}")
        print(f"   Cosine score: {product['item_score']}")

    if not recommendations:
        print("No recommendations available.")

    print("\n" + "=" * 65)
    print("[SUCCESS] Hybrid algorithm completed.")


if __name__ == "__main__":
    main()

