
// SmartCommerce - Neo4j constraints

// Customers
CREATE CONSTRAINT uq_customer_id IF NOT EXISTS
FOR (c:Customer)
REQUIRE c.customer_id IS UNIQUE;

// Products
CREATE CONSTRAINT uq_product_id IF NOT EXISTS
FOR (p:Product)
REQUIRE p.product_id IS UNIQUE;

// Orders
CREATE CONSTRAINT uq_order_id IF NOT EXISTS
FOR (o:Order)
REQUIRE o.order_id IS UNIQUE;

// Reviews
CREATE CONSTRAINT uq_review_id IF NOT EXISTS
FOR (r:Review)
REQUIRE r.review_id IS UNIQUE;

// Categories
CREATE CONSTRAINT uq_category_id IF NOT EXISTS
FOR (c:Category)
REQUIRE c.category_id IS UNIQUE;

// Brands
CREATE CONSTRAINT uq_brand_id IF NOT EXISTS
FOR (b:Brand)
REQUIRE b.brand_id IS UNIQUE;

