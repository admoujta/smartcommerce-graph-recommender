"""Read-only catalog overlay keyed by the existing academic product IDs."""

import json
from functools import lru_cache
from typing import Any

from backend.config.settings import ROOT


@lru_cache(maxsize=1)
def catalog_data() -> dict[str, Any]:
    with (ROOT / "datasets" / "presentation" / "catalog.json").open(encoding="utf-8") as source:
        return json.load(source)


def apply_presentation(row: dict[str, Any]) -> dict[str, Any]:
    presentation = catalog_data()["products"].get(row["product_id"])
    if presentation is None:
        return row
    return {
        **row,
        **{key: value for key, value in presentation.items() if key not in ("description", "slot")},
        "description": presentation["description"]["en"],
        "description_fr": presentation["description"]["fr"],
    }
