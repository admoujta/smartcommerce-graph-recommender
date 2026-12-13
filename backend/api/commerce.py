from itertools import islice
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

from backend.api.dependencies import Documents
from backend.models.dates import DateRange
from backend.models.schemas import (
    Analytics, Customer, CustomerDetails, CustomerFilters, CustomerId, Order, OrderFilters, OrderId,
    Page, Pagination, Review, ReviewFilters, ReviewId, SearchResult, SearchText,
)
from backend.services.analytics import dashboard
from backend.shop.presentation import catalog_data

router = APIRouter()


@router.get("/customers", tags=["Customers"], response_model=Page[Customer])
def list_customers(repository: Documents, filters: Annotated[CustomerFilters, Query()]):
    return repository.customers(filters)


@router.get("/customers/{customer_id}", tags=["Customers"], response_model=CustomerDetails)
def customer_details(customer_id: CustomerId, repository: Documents):
    customer = repository.get("customers", "customer_id", customer_id)
    if customer is None:
        raise HTTPException(404, "Customer not found")
    return repository.customer_details(customer)


@router.get("/customers/{customer_id}/purchases", tags=["Customers"], response_model=Page[Order])
def purchases(customer_id: CustomerId, repository: Documents, pagination: Annotated[Pagination, Query()]):
    """Return completed orders for this customer."""
    if repository.get("customers", "customer_id", customer_id) is None:
        raise HTTPException(404, "Customer not found")
    return repository.orders(OrderFilters(**pagination.model_dump(), customer_id=customer_id, status="completed"))


@router.get("/orders", tags=["Orders"], response_model=Page[Order])
def orders(repository: Documents, filters: Annotated[OrderFilters, Query()]):
    return repository.orders(filters)


@router.get("/orders/{order_id}", tags=["Orders"], response_model=Order)
def order_details(order_id: OrderId, repository: Documents):
    order = repository.get("orders", "order_id", order_id)
    if order is None:
        raise HTTPException(404, "Order not found")
    return order


@router.get("/reviews", tags=["Reviews"], response_model=Page[Review])
def reviews(repository: Documents, filters: Annotated[ReviewFilters, Query()]):
    return repository.reviews(filters)


@router.get("/reviews/{review_id}", tags=["Reviews"], response_model=Review)
def review_details(review_id: ReviewId, repository: Documents):
    review = repository.get("reviews", "review_id", review_id)
    if review is None:
        raise HTTPException(404, "Review not found")
    return review


@router.get("/analytics/overview", tags=["Analytics"])
def analytics(repository: Documents, period: Annotated[DateRange, Query()]) -> Analytics:
    """Revenue and average order value include completed orders only."""
    return dashboard(repository, period)


@router.get("/search", tags=["Search"])
def search(q: Annotated[SearchText, Query()], repository: Documents) -> list[SearchResult]:
    """Return up to four matches per entity type."""
    results = repository.search(q)
    products = catalog_data()["products"]
    found = {item.id for item in results}
    for item in results:
        if item.type == "product" and item.id in products:
            item.label = products[item.id]["name"]
    novel = (
        SearchResult(id=key, type="product", label=row["name"])
        for key, row in products.items()
        if key not in found and q.casefold() in row["name"].casefold()
    )
    return list(islice(novel, 4)) + results
