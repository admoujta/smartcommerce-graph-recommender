from backend.config.settings import ROOT
from backend.shop.presentation import apply_presentation, catalog_data
from scripts.validate_catalog_assets import validate

import json


def test_presentation_covers_every_product_without_changing_commercial_facts():
    originals = json.loads((ROOT / "datasets/raw/products.json").read_text())
    enriched = catalog_data()["products"]
    assert set(enriched) == {item["product_id"] for item in originals}
    for raw in originals:
        presentation = apply_presentation(raw)
        for key in ("product_id", "category_id", "brand_id", "price", "stock"):
            assert presentation[key] == raw[key]
        assert presentation["name"] != raw["name"]


def test_presentation_assets_are_unique_and_valid():
    validate()
