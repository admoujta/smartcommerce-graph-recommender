from typing import Any

from backend.algorithms.hybrid import recommend_hybrid
from backend.algorithms.item_based import recommend_item_based
from backend.algorithms.user_based import recommend_user_based
from backend.models.schemas import Algorithm, Explanation, RankedProduct, Recommendations


def rank(
    customer_id: str,
    algorithm: Algorithm,
    alpha: float,
    limit: int,
    purchases: dict[str, set[str]],
    products: dict[str, dict[str, Any]],
) -> Recommendations:
    arguments = (customer_id, purchases, products)
    if algorithm == Algorithm.jaccard:
        results = recommend_user_based(*arguments, limit=limit)
    elif algorithm == Algorithm.cosine:
        results = recommend_item_based(*arguments, limit=limit)
    else:
        results = recommend_hybrid(*arguments, limit=limit, alpha=alpha)

    items = []
    for result in results:
        evidence = result.pop("explanation")
        if algorithm == Algorithm.jaccard:
            explanation = Explanation(user_based=evidence)
        elif algorithm == Algorithm.cosine:
            explanation = Explanation(item_based=evidence)
        else:
            explanation = Explanation.model_validate(evidence)
        result["algorithm"] = algorithm
        items.append(RankedProduct(**result, explanation=explanation))

    return Recommendations(
        customer_id=customer_id,
        algorithm=algorithm,
        alpha=alpha if algorithm == Algorithm.hybrid else None,
        items=items,
    )
