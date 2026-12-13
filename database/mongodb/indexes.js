
const database = db.getSiblingDB("smartcommerce");

// 1. Customers
database.customers.createIndex(
    { customer_id: 1 },
    { unique: true, name: "uq_customer_id" }
);

database.customers.createIndex(
    { email: 1 },
    { unique: true, name: "uq_customer_email" }
);

// 2. Products
database.products.createIndex(
    { product_id: 1 },
    { unique: true, name: "uq_product_id" }
);

// 3. Orders
database.orders.createIndex(
    { order_id: 1 },
    { unique: true, name: "uq_order_id" }
);

// 4. Reviews
database.reviews.createIndex(
    { review_id: 1 },
    { unique: true, name: "uq_review_id" }
);

// 5. Categories
database.categories.createIndex(
    { category_id: 1 },
    { unique: true, name: "uq_category_id" }
);

// 6. Brands
database.brands.createIndex(
    { brand_id: 1 },
    { unique: true, name: "uq_brand_id" }
);

print("[SUCCESS] All unique indexes created.");

