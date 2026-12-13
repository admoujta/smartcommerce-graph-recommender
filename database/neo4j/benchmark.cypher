
// ==========================================
// SMARTCOMMERCE - NEO4J BENCHMARK
// ==========================================


// ==========================================
// 1. EXISTING INDEXES
// ==========================================

RETURN "PHASE 1 - Existing indexes" AS phase;

SHOW INDEXES;


// ==========================================
// 2. BASELINE WITHOUT PROPERTY INDEX USAGE
// ==========================================

RETURN "PHASE 2 - Baseline" AS phase;


// Q1 - Products by category and price

RETURN "Q1 - BEFORE INDEXATION" AS benchmark;

PROFILE
MATCH (p:Product)
USING SCAN p:Product
WHERE p.category_id = "CAT001"
AND p.price >= 1000
AND p.price <= 5000
RETURN p.product_id AS product_id,
       p.name AS product,
       p.price AS price
ORDER BY price;


// Q2 - Out-of-stock products

RETURN "Q2 - BEFORE INDEXATION" AS benchmark;

PROFILE
MATCH (p:Product)
USING SCAN p:Product
WHERE p.stock = 0
RETURN p.product_id AS product_id,
       p.name AS product,
       p.stock AS stock;


// Q3 - Completed orders in September

RETURN "Q3 - BEFORE INDEXATION" AS benchmark;

PROFILE
MATCH (o:Order)
USING SCAN o:Order
WHERE o.status = "completed"
AND o.created_at >= datetime("2026-09-01T00:00:00Z")
AND o.created_at < datetime("2026-10-01T00:00:00Z")
RETURN o.order_id AS order_id,
       o.total AS total,
       o.created_at AS order_date
ORDER BY order_date;


// ==========================================
// 3. CREATE PERFORMANCE INDEXES
// ==========================================

RETURN "PHASE 3 - Creating indexes" AS phase;


CREATE RANGE INDEX idx_product_category_price
IF NOT EXISTS
FOR (p:Product)
ON (p.category_id, p.price);


CREATE RANGE INDEX idx_product_stock
IF NOT EXISTS
FOR (p:Product)
ON (p.stock);


CREATE RANGE INDEX idx_order_status_date
IF NOT EXISTS
FOR (o:Order)
ON (o.status, o.created_at);


// Wait until indexes are ready

CALL db.awaitIndexes(300);


// ==========================================
// 4. BENCHMARK WITH AUTOMATIC INDEX SELECTION
// ==========================================

RETURN "PHASE 4 - Benchmark with indexes" AS phase;


// Q1 - Products by category and price

RETURN "Q1 - AFTER INDEXATION" AS benchmark;

PROFILE
MATCH (p:Product)
WHERE p.category_id = "CAT001"
AND p.price >= 1000
AND p.price <= 5000
RETURN p.product_id AS product_id,
       p.name AS product,
       p.price AS price
ORDER BY price;


// Q2 - Out-of-stock products

RETURN "Q2 - AFTER INDEXATION" AS benchmark;

PROFILE
MATCH (p:Product)
WHERE p.stock = 0
RETURN p.product_id AS product_id,
       p.name AS product,
       p.stock AS stock;


// Q3 - Completed orders in September

RETURN "Q3 - AFTER INDEXATION" AS benchmark;

PROFILE
MATCH (o:Order)
WHERE o.status = "completed"
AND o.created_at >= datetime("2026-09-01T00:00:00Z")
AND o.created_at < datetime("2026-10-01T00:00:00Z")
RETURN o.order_id AS order_id,
       o.total AS total,
       o.created_at AS order_date
ORDER BY order_date;


// ==========================================
// 5. VERIFY EXPLICIT INDEX USAGE
// ==========================================

RETURN "PHASE 5 - Explicit index verification" AS phase;


// Q1 - Composite product index

PROFILE
MATCH (p:Product)
USING RANGE INDEX p:Product(category_id, price)
WHERE p.category_id = "CAT001"
AND p.price >= 1000
AND p.price <= 5000
RETURN p.product_id AS product_id,
       p.name AS product,
       p.price AS price
ORDER BY price;


// Q2 - Stock index

PROFILE
MATCH (p:Product)
USING RANGE INDEX p:Product(stock)
WHERE p.stock = 0
RETURN p.product_id AS product_id,
       p.name AS product,
       p.stock AS stock;


// Q3 - Composite order index

PROFILE
MATCH (o:Order)
USING RANGE INDEX o:Order(status, created_at)
WHERE o.status = "completed"
AND o.created_at >= datetime("2026-09-01T00:00:00Z")
AND o.created_at < datetime("2026-10-01T00:00:00Z")
RETURN o.order_id AS order_id,
       o.total AS total,
       o.created_at AS order_date
ORDER BY order_date;


// ==========================================
// 6. VERIFY INDEXES AND CONSTRAINTS
// ==========================================

RETURN "PHASE 6 - Final index verification" AS phase;

SHOW INDEXES
YIELD name, state, type, labelsOrTypes, properties
RETURN name, state, type, labelsOrTypes, properties
ORDER BY name;


SHOW CONSTRAINTS;


// ==========================================
// 7. GRAPH INTEGRITY VERIFICATION
// ==========================================

RETURN "PHASE 7 - Graph integrity" AS phase;


MATCH (n)
RETURN count(n) AS total_nodes;


MATCH ()-[r]->()
RETURN count(r) AS total_relationships;


RETURN "[SUCCESS] Neo4j benchmark completed." AS result;

