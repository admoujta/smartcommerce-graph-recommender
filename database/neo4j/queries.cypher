
// ==========================================
// SMARTCOMMERCE - NEO4J CYPHER QUERIES
// ==========================================


// Q1 - Customer purchase history

MATCH (c:Customer {customer_id: "C0001"})
      -[r:PURCHASED]->(p:Product)
RETURN c.name AS customer,
       p.product_id AS product_id,
       p.name AS product,
       r.quantity AS quantity
ORDER BY quantity DESC;


// Q2 - Find similar customers

MATCH (c:Customer {customer_id: "C0001"})
      -[:PURCHASED]->(p:Product)
      <-[:PURCHASED]-(other:Customer)
WHERE other <> c
RETURN other.customer_id AS customer_id,
       other.name AS customer,
       count(DISTINCT p) AS common_products
ORDER BY common_products DESC, customer_id
LIMIT 10;


// Q3 - Products purchased together

MATCH (p:Product {product_id: "P0001"})
      <-[:PURCHASED]-(c:Customer)
      -[:PURCHASED]->(other:Product)
WHERE other <> p
RETURN other.product_id AS product_id,
       other.name AS product,
       count(DISTINCT c) AS common_customers
ORDER BY common_customers DESC, product_id
LIMIT 10;


// Q4 - Preference-based recommendations

MATCH (c:Customer {customer_id: "C0001"})
UNWIND c.preferences AS categoryId
MATCH (p:Product)-[:BELONGS_TO]->
      (cat:Category {category_id: categoryId})
WHERE NOT (c)-[:PURCHASED]->(p)
AND p.stock > 0
RETURN DISTINCT p.product_id AS product_id,
       p.name AS recommendation,
       cat.name AS category,
       p.price AS price
ORDER BY price ASC, product_id
LIMIT 10;


// Q5 - Most popular products

MATCH (p:Product)
OPTIONAL MATCH (c:Customer)-[r:PURCHASED]->(p)
RETURN p.product_id AS product_id,
       p.name AS product,
       count(DISTINCT c) AS buyers,
       coalesce(sum(r.quantity), 0) AS units_sold
ORDER BY buyers DESC, product_id
LIMIT 10;


// Q6 - Customers sharing at least 3 products

MATCH (a:Customer)-[:PURCHASED]->(p:Product)
      <-[:PURCHASED]-(b:Customer)
WHERE a.customer_id < b.customer_id
WITH a, b, count(DISTINCT p) AS shared
WHERE shared >= 3
RETURN a.customer_id AS customer_a,
       b.customer_id AS customer_b,
       shared AS common_products
ORDER BY common_products DESC,
         customer_a, customer_b
LIMIT 10;


// Q7 - Jaccard customer similarity

MATCH (c:Customer {customer_id: "C0001"})
      -[:PURCHASED]->(p:Product)
WITH c, collect(DISTINCT p) AS productsA

MATCH (other:Customer)-[:PURCHASED]->(p2:Product)
WHERE other <> c

WITH c, other, productsA,
     collect(DISTINCT p2) AS productsB

WITH other, productsA, productsB,
     size([
         p IN productsA
         WHERE p IN productsB
     ]) AS intersection

WITH other, intersection,
     size(productsA) + size(productsB)
     - intersection AS unionSize

WHERE intersection > 0

RETURN other.customer_id AS customer_id,
       other.name AS customer,
       intersection AS common_products,
       round(
           toFloat(intersection) / unionSize,
           4
       ) AS jaccard_similarity

ORDER BY jaccard_similarity DESC, customer_id
LIMIT 10;


// Q8 - Variable-length graph traversal

MATCH path =
    (c:Customer {customer_id: "C0001"})
    -[:PURCHASED*1..4]-(n)

WHERE n <> c

RETURN coalesce(
           n.customer_id,
           n.product_id
       ) AS entity_id,
       n.name AS entity,
       labels(n) AS entity_type,
       min(length(path)) AS distance

ORDER BY distance ASC, entity_id
LIMIT 30;


// Q9 - Personalized recommendations

MATCH (c:Customer {customer_id: "C0001"})
      -[:PURCHASED]->(shared:Product)
      <-[:PURCHASED]-(other:Customer)
      -[:PURCHASED]->(rec:Product)

WHERE other <> c
AND NOT (c)-[:PURCHASED]->(rec)
AND rec.stock > 0

RETURN rec.product_id AS product_id,
       rec.name AS recommendation,
       rec.price AS price,
       count(DISTINCT other) AS supporting_customers,
       count(DISTINCT shared) AS shared_products,
       count(*) AS score

ORDER BY score DESC, product_id
LIMIT 10;


// Q10 - Explainable recommendation paths

MATCH path =
    (c:Customer {customer_id: "C0001"})
    -[:PURCHASED]->(shared:Product)
    <-[:PURCHASED]-(other:Customer)
    -[:PURCHASED]->(rec:Product)

WHERE other <> c
AND NOT (c)-[:PURCHASED]->(rec)
AND rec.stock > 0

RETURN path,
       other.customer_id AS similar_customer,
       shared.name AS common_product,
       rec.name AS recommended_product

LIMIT 5;

