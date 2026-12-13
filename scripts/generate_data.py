
import json
import random
from pathlib import Path
from datetime import datetime, timedelta, timezone
from collections import defaultdict
from faker import Faker


# Configuration
SEED = 42

random.seed(SEED)
Faker.seed(SEED)

fake = Faker("fr_FR")

ROOT = Path(__file__).resolve().parents[1]
OUTPUT_DIR = ROOT / "datasets" / "raw"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

START_DATE = datetime(2026, 1, 1, tzinfo=timezone.utc)

NUM_CUSTOMERS = 500
NUM_PRODUCTS = 800
NUM_ORDERS = 1500
NUM_REVIEWS = 2000


def save_json(filename, data):
    path = OUTPUT_DIR / f"{filename}.json"

    with path.open("w", encoding="utf-8") as file:
        json.dump(
            data, file,
            ensure_ascii=False,
            indent=2
        )

    print(f"[OK] {filename}: {len(data)} documents")


# ==========================================
# 1. CATEGORIES
# ==========================================

category_names = [
    "Computers",
    "Smartphones",
    "Gaming",
    "Audio",
    "Electronics",
    "Clothing",
    "Shoes",
    "Sports",
    "Books",
    "Home",
    "Kitchen",
    "Beauty",
    "Accessories",
    "Office",
    "Smartwatches"
]

categories = [
    {
        "category_id": f"CAT{i:03d}",
        "name": name,
        "description": f"Products related to {name}"
    }
    for i, name in enumerate(category_names, start=1)
]


# ==========================================
# 2. BRANDS
# ==========================================

countries = [
    "Morocco",
    "France",
    "Germany",
    "USA",
    "Japan",
    "China",
    "South Korea"
]

brands = [
    {
        "brand_id": f"BR{i:03d}",
        "name": f"SmartBrand {i:02d}",
        "country": random.choice(countries)
    }
    for i in range(1, 41)
]


# ==========================================
# 3. CUSTOMERS
# ==========================================

cities = [
    "Casablanca",
    "Rabat",
    "Marrakech",
    "Tanger",
    "Agadir",
    "Fes",
    "Meknes",
    "Oujda"
]

profiles = {
    "Gamer": [1, 3, 4, 13],
    "Student": [1, 9, 13, 14],
    "Athlete": [6, 7, 8, 15],
    "Professional": [1, 2, 13, 14],
    "Tech enthusiast": [2, 4, 5, 15],
    "Lifestyle": [6, 7, 10, 11, 12]
}

customers = []

for i in range(1, NUM_CUSTOMERS + 1):

    profile = random.choice(list(profiles))

    customers.append({
        "customer_id": f"C{i:04d}",
        "name": fake.name(),
        "email": f"customer{i:04d}@example.com",
        "city": random.choice(cities),
        "profile": profile,
        "preferences": [
            f"CAT{n:03d}" for n in profiles[profile]
        ],
        "created_at": (
            START_DATE - timedelta(
                days=random.randint(1, 365)
            )
        ).isoformat()
    })


# ==========================================
# 4. PRODUCTS
# ==========================================

products = []
products_by_category = defaultdict(list)


def generate_attributes(category):

    if category == "Computers":
        return {
            "ram": random.choice(["8 GB", "16 GB", "32 GB"]),
            "storage": random.choice(["256 GB", "512 GB", "1 TB"]),
            "processor": random.choice([
                "Intel Core i5",
                "Intel Core i7",
                "AMD Ryzen 7"
            ])
        }

    if category == "Smartphones":
        return {
            "storage": random.choice(["128 GB", "256 GB"]),
            "screen": random.choice(["6.1", "6.5", "6.7"]),
            "network": random.choice(["4G", "5G"])
        }

    if category in ["Clothing", "Sports"]:
        return {
            "size": random.choice(["S", "M", "L", "XL"]),
            "color": fake.color_name(),
            "material": random.choice(["Cotton", "Polyester"])
        }

    if category == "Shoes":
        return {
            "size": random.randint(36, 46),
            "color": fake.color_name()
        }

    if category == "Books":
        return {
            "author": fake.name(),
            "pages": random.randint(100, 600),
            "language": random.choice(["French", "English"])
        }

    return {
        "color": fake.color_name(),
        "weight_kg": round(random.uniform(0.1, 5), 2)
    }


for i in range(1, NUM_PRODUCTS + 1):

    category = categories[(i - 1) % len(categories)]
    brand = random.choice(brands)

    product = {
        "product_id": f"P{i:04d}",
        "name": f"{category['name']} - Model {i:04d}",
        "category_id": category["category_id"],
        "brand_id": brand["brand_id"],
        "price": random.randint(5, 1500) * 10,
        "stock": random.randint(0, 200),
        "attributes": generate_attributes(
            category["name"]
        )
    }

    products.append(product)

    products_by_category[
        category["category_id"]
    ].append(product)


# Popular products inside each category
popular_products = {
    category_id: items[:12]
    for category_id, items
    in products_by_category.items()
}


# ==========================================
# 5. ORDERS
# ==========================================

orders = []
completed_purchases = {}

for i in range(1, NUM_ORDERS + 1):

    if i <= NUM_CUSTOMERS:
        customer = customers[i - 1]
    else:
        customer = random.choice(customers)

    preferred = [
        product
        for category_id in customer["preferences"]
        for product in popular_products[category_id]
    ]

    selected = {}
    number_of_items = random.randint(3, 6)

    while len(selected) < number_of_items:

        # 80% preference-based purchases
        if random.random() < 0.8:
            product = random.choice(preferred)
        else:
            product = random.choice(products)

        selected[product["product_id"]] = product

    items = []

    for product in selected.values():

        items.append({
            "product_id": product["product_id"],
            "quantity": random.randint(1, 3),
            "price": product["price"]
        })

    total = sum(
        item["quantity"] * item["price"]
        for item in items
    )

    status = random.choices(
        ["completed", "pending", "cancelled"],
        weights=[90, 5, 5],
        k=1
    )[0]

    order_date = START_DATE + timedelta(
        days=random.randint(0, 300)
    )

    orders.append({
        "order_id": f"ORD{i:05d}",
        "customer_id": customer["customer_id"],
        "items": items,
        "total": total,
        "status": status,
        "created_at": order_date.isoformat()
    })

    # Only completed orders can produce reviews
    if status == "completed":

        for item in items:

            key = (
                customer["customer_id"],
                item["product_id"]
            )

            if (
                key not in completed_purchases
                or order_date < completed_purchases[key]
            ):
                completed_purchases[key] = order_date


# ==========================================
# 6. REVIEWS
# ==========================================

reviews = []

comments = {
    1: "Very disappointing product.",
    2: "Below my expectations.",
    3: "Acceptable quality.",
    4: "Good product, recommended.",
    5: "Excellent quality, very satisfied."
}

review_pairs = random.sample(
    list(completed_purchases),
    NUM_REVIEWS
)

for i, pair in enumerate(review_pairs, start=1):

    customer_id, product_id = pair

    rating = random.choices(
        [1, 2, 3, 4, 5],
        weights=[5, 10, 15, 35, 35],
        k=1
    )[0]

    review_date = completed_purchases[pair] + timedelta(
        days=random.randint(1, 30)
    )

    reviews.append({
        "review_id": f"REV{i:05d}",
        "customer_id": customer_id,
        "product_id": product_id,
        "rating": rating,
        "comment": comments[rating],
        "created_at": review_date.isoformat()
    })


# ==========================================
# 7. EXPORT JSON
# ==========================================

datasets = {
    "categories": categories,
    "brands": brands,
    "customers": customers,
    "products": products,
    "orders": orders,
    "reviews": reviews
}

print("\nSmartCommerce - Dataset Generator")
print("=" * 45)

for name, data in datasets.items():
    save_json(name, data)

total_documents = sum(
    len(data) for data in datasets.values()
)

print("=" * 45)
print(f"Total documents: {total_documents}")
print(f"Output directory: {OUTPUT_DIR}")
print("[SUCCESS] Dataset generated successfully.")

