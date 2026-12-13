from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

from backend.api.dependencies import Documents
from backend.models.schemas import Brand, Category, Page, Product, ProductDetails, ProductFilters, ProductId

router = APIRouter(tags=["Catalog"])


@router.get("/products", response_model=Page[Product])
def list_products(repository: Documents, filters: Annotated[ProductFilters, Query()]):
    """Search and filter the catalog. Prices are in MAD."""
    return repository.products(filters)


@router.get("/products/{product_id}", response_model=ProductDetails)
def product_details(product_id: ProductId, repository: Documents):
    product = repository.get("products", "product_id", product_id)
    if product is None:
        raise HTTPException(404, "Product not found")
    return repository.product_details(product)


@router.get("/categories", response_model=list[Category])
def categories(repository: Documents):
    return repository.references("categories")


@router.get("/brands", response_model=list[Brand])
def brands(repository: Documents):
    return repository.references("brands")
