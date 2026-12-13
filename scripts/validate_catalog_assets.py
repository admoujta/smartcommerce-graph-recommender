"""Check every presentation SKU and its local storefront asset."""

import hashlib
import json
from pathlib import Path

from PIL import Image

from scripts.build_presentation import ROOT, DESTINATION, build


def validate() -> None:
    manifest = json.loads(DESTINATION.read_text(encoding="utf-8"))
    if manifest != build():
        raise ValueError("Presentation manifest does not match the reproducible catalog builder")
    products = json.loads((ROOT / "datasets/raw/products.json").read_text(encoding="utf-8"))
    ids = {row["product_id"]: row["category_id"] for row in products}
    assert manifest["products"].keys() == ids.keys(), "Product coverage differs from the academic data"
    public = (ROOT / "frontend/public").resolve()
    paths, hashes = set(), set()
    for identifier, row in manifest["products"].items():
        assert row["category_id"] == ids[identifier], f"{identifier}: category changed"
        brand = manifest["brands"][row["brand_slug"]]["name"]
        assert brand in row["name"] or row["category_id"] == "CAT009", f"{identifier}: brand mismatch"
        assert " - Model " not in row["name"], f"{identifier}: synthetic display name"
        for field in ("description", "specifications", "variant", "image_alt"):
            assert set(row[field]) == {"en", "fr"} and all(row[field].values()), f"{identifier}: incomplete {field}"
        relative = row["image"]
        asset = (public / relative.lstrip("/")).resolve()
        assert relative == f"/store/catalog/{identifier.lower()}.webp", f"{identifier}: invalid asset path"
        assert asset.is_relative_to(public / "store/catalog") and asset.is_file(), f"{identifier}: missing photograph"
        assert asset not in paths, f"{identifier}: duplicate image assignment"
        paths.add(asset)
        digest = hashlib.sha256(asset.read_bytes()).hexdigest()
        assert digest not in hashes, f"{identifier}: duplicate image content"
        hashes.add(digest)
        with Image.open(asset) as image:
            assert image.format == "WEBP" and image.width == image.height and image.width >= 300, f"{identifier}: invalid image"
            image.verify()
    for slug, brand in manifest["brands"].items():
        if brand["logo"]:
            path = public / brand["logo"].lstrip("/")
            assert path == public / "store/brands" / f"{slug}.svg" and path.is_file(), f"{slug}: invalid logo"
    print(f"Validated {len(ids)} products, {len(paths)} distinct WebP images and {len(manifest['brands'])} brand profiles.")


if __name__ == "__main__":
    validate()
