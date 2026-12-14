<div align="center">

<h1>🛍️ SmartCommerce</h1>

<h3>Graph-Based E-Commerce Recommendation System</h3>

<p><strong>Connected data. Explainable recommendations. Intelligent shopping.</strong></p>

<p>Personal Engineering Project · Big Data &amp; NoSQL · Full-Stack Development</p>

<p>
  <img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-47A248?style=flat-square&amp;logo=mongodb&amp;logoColor=white">
  <img alt="Neo4j" src="https://img.shields.io/badge/Neo4j-4581C3?style=flat-square&amp;logo=neo4j&amp;logoColor=white">
  <img alt="Python" src="https://img.shields.io/badge/Python-3776AB?style=flat-square&amp;logo=python&amp;logoColor=white">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&amp;logo=fastapi&amp;logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-087EA4?style=flat-square&amp;logo=react&amp;logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&amp;logo=typescript&amp;logoColor=white">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&amp;logo=docker&amp;logoColor=white">
</p>

<p>
  <img alt="800 products" src="https://img.shields.io/badge/800%20products-123D32?style=flat-square">
  <img alt="3 recommendation engines" src="https://img.shields.io/badge/3%20recommendation%20engines-123D32?style=flat-square">
  <img alt="FR / EN" src="https://img.shields.io/badge/FR%20%2F%20EN-334155?style=flat-square">
  <img alt="Light / Dark" src="https://img.shields.io/badge/Light%20%2F%20Dark-334155?style=flat-square">
</p>

<p>
  <a href="#overview">Overview</a> ·
  <a href="#application-preview">Screenshots</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#recommendation-engine">Algorithms</a> ·
  <a href="#database-performance">Benchmarks</a>
</p>

</div>

---

<a name="overview"></a>

## 📌 Overview

**SmartCommerce** is a personal full-stack engineering project developed in an academic Big Data and NoSQL context. It integrates a complete e-commerce demonstration with a graph-based recommendation engine, an analytical administration workspace and reproducible database experiments.

The central idea is to turn customer–product relationships into relevant, explainable recommendations rather than randomly selecting products.

<table>
  <tr>
    <td align="center" width="25%"><strong>4,855</strong><br><sub>MongoDB documents</sub></td>
    <td align="center" width="25%"><strong>4,855</strong><br><sub>Neo4j nodes</sub></td>
    <td align="center" width="25%"><strong>19,519</strong><br><sub>Graph relationships</sub></td>
    <td align="center" width="25%"><strong>3</strong><br><sub>Recommendation strategies</sub></td>
  </tr>
</table>

*Figures refer to the original synthetic academic dataset, not live demonstration transactions.*

### Product experience

| 🛒 Customer storefront | 📊 Administration workspace |
| :--- | :--- |
| 800 enriched products and 89 commercial brand profiles | Commerce, catalog, customer and brand management |
| Search autocomplete, filters and product details | Order fulfillment, stock alerts and sales analytics |
| Shopping bag, simulated checkout and order history | Interactive Neo4j graph and recommendation paths |
| Personalized discovery, related products and reviews | Algorithm comparison, database profiling and health checks |

Both experiences share a visual identity with French and English localization, persistent light/dark/system appearance, and responsive layouts. Prices are displayed in MAD. The original dataset remains separate from live demo transactions. Product imagery and commercial listings are representative, not verified retail offers.

> **Research question:** How can customer, purchase and preference relationships be used to recommend relevant products?

<a name="application-preview"></a>

## 🖼️ Application preview

<p align="center">
  <a href="docs/assets/storefront.jpg"><img src="docs/assets/storefront.jpg" alt="SmartCommerce flagship storefront homepage" width="100%"></a>
  <br><sub><strong>01 / Storefront</strong> — Premium product discovery, navigation and personalized shopping.</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center"><a href="docs/assets/product-fr.jpg"><img src="docs/assets/product-fr.jpg" alt="Product detail page in French" width="100%"></a><br><strong>02 / Product details</strong><br><sub>Bilingual catalog and specifications</sub></td>
    <td width="50%" align="center"><a href="docs/assets/overview.jpg"><img src="docs/assets/overview.jpg" alt="Administration dashboard" width="100%"></a><br><strong>03 / Administration</strong><br><sub>Business intelligence and operations</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><a href="docs/assets/graph.jpg"><img src="docs/assets/graph.jpg" alt="Interactive Neo4j graph explorer" width="100%"></a><br><strong>04 / Graph explorer</strong><br><sub>Connected data and recommendation evidence</sub></td>
    <td width="50%" align="center"><a href="docs/assets/storefront-mobile.jpg"><img src="docs/assets/storefront-mobile.jpg" alt="Mobile storefront in French dark mode" width="240"></a><br><strong>05 / Mobile experience</strong><br><sub>Responsive layout and dark appearance</sub></td>
  </tr>
</table>

<sub>Actual application captures from the repository. Select any image to view it at full size.</sub>

<details>
<summary><strong>Artwork, image generation and asset provenance</strong></summary>

The flagship storefront photograph was generated with the built-in ImageGen tool and exported as [desktop](frontend/public/store/flagship-hero.webp) and [mobile](frontend/public/store/flagship-hero-small.webp) WebP assets. Individual product listings use their original representative WebP imagery.



**ImageGen prompt**


```text
Wide 3:2 flagship editorial ecommerce photograph, photorealistic luxury technology still life. On the RIGHT HALF only: elegant forest-green wireless over-ear headphones perched on a pale limestone plinth, a small brushed aluminium and fine dark olive woven portable speaker beside it, a slim matte black smartwatch with dim blank display lying nearby. Use precise manufacturing details, cinematic grazing late-afternoon warm daylight from upper right, rich studio forest shadows, premium tactile materials, graphite and subdued warm ivory accents. The LEFT 48% of the image is spacious homogeneous very dark deep forest studio wall, naturally shadowed, for responsive white typographic overlay later. Strong architectural shadow shapes stay on right. Composition is balanced like an art directed design magazine, no apps, no people, no logos, no lettering or watermarks. Keep subjects away from the far right edge. Designed for crop to a 2.7:1 horizontal hero; place all objects in center vertical 65%.
```





**Original storefront hero asset and prompt**


[Original hero asset](frontend/public/store/hero.jpg)

Use case: product-mockup. Create one landscape 3:2 editorial still life for a boutique ecommerce homepage image. On a deep juniper green and teal backdrop (dark matte evergreen walls and floor), photograph a forest green over-ear wireless headphone pair with generous rounded ear cups, a small graphite smart watch with a subtle warm reflection, and a graphite compact portable speaker on simple moss-green and dark teal sculptural plinths. Crisp contemporary premium studio photography, directional softbox from upper left, subtle shadows and realistic texture, art directed composition with a prominent upright headphone silhouette center-right. Crop-safe objects mostly inside the middle 80 percent. Dark and sophisticated, bright enough to read at small sizes, gentle tonal variations, no text, no letters, no logos, no humans, no watermark. Full bleed studio photograph, no margin.



</details>

<a name="technology-stack"></a>

## 🛠️ Technology stack

**Data engineering**

<p>
  <img alt="MongoDB 8.0" src="https://img.shields.io/badge/MongoDB%208.0-47A248?style=flat-square&amp;logo=mongodb&amp;logoColor=white">
  <img alt="Neo4j 5.26" src="https://img.shields.io/badge/Neo4j%205.26-4581C3?style=flat-square&amp;logo=neo4j&amp;logoColor=white">
</p>

Document storage, graph modeling, indexing and synchronization.

**Backend**

<p>
  <img alt="Python 3.13" src="https://img.shields.io/badge/Python%203.13-3776AB?style=flat-square&amp;logo=python&amp;logoColor=white">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&amp;logo=fastapi&amp;logoColor=white">
  <img alt="Pydantic" src="https://img.shields.io/badge/Pydantic-E92063?style=flat-square&amp;logo=pydantic&amp;logoColor=white">
</p>

REST API, validation, session authentication and recommendation algorithms.

**Frontend**

<p>
  <img alt="React" src="https://img.shields.io/badge/React-20232A?style=flat-square&amp;logo=react&amp;logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&amp;logo=typescript&amp;logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&amp;logo=vite&amp;logoColor=white">
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind%20CSS-0F172A?style=flat-square&amp;logo=tailwindcss&amp;logoColor=white">
  <img alt="shadcn/ui" src="https://img.shields.io/badge/shadcn%2Fui-18181B?style=flat-square&amp;logo=shadcnui&amp;logoColor=white">
  <img alt="i18next" src="https://img.shields.io/badge/i18next-26A69A?style=flat-square&amp;logo=i18next&amp;logoColor=white">
</p>

Bilingual storefront, administration and responsive components.

**Visualization**

<p>
  <img alt="Recharts" src="https://img.shields.io/badge/Recharts-334155?style=flat-square">
  <img alt="Cytoscape.js" src="https://img.shields.io/badge/Cytoscape.js-334155?style=flat-square">
  <img alt="Lucide" src="https://img.shields.io/badge/Lucide-F56565?style=flat-square&amp;logo=lucide&amp;logoColor=white">
</p>

Interactive analytics and graph exploration.

**Infrastructure & QA**

<p>
  <img alt="Docker" src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&amp;logo=docker&amp;logoColor=white">
  <img alt="NGINX" src="https://img.shields.io/badge/NGINX-009639?style=flat-square&amp;logo=nginx&amp;logoColor=white">
  <img alt="pytest" src="https://img.shields.io/badge/pytest-0A9EDC?style=flat-square&amp;logo=pytest&amp;logoColor=white">
  <img alt="Playwright" src="https://img.shields.io/badge/Playwright-2E7D32?style=flat-square">
  <img alt="Git" src="https://img.shields.io/badge/Git-F05032?style=flat-square&amp;logo=git&amp;logoColor=white">
</p>

Container orchestration, same-origin routing and automated tests.

<a name="quick-start"></a>

## 🚀 Quick start

Clone the repository first if it is not already on your machine.

```sh
git clone https://github.com/admoujta/smartcommerce-graph-recommender.git
cd smartcommerce-graph-recommender
```

You need Docker Engine or Docker Desktop with Compose v2. The database and application ports bind to the loopback interface.

### Existing installation

Start the application with the existing repository-root `.env`. Compose reuses the configured database volumes and their credentials.

```sh
docker compose up -d --build
docker compose ps
```

### Fresh installation

Copy the example only on a fresh checkout. Set unique passwords and update the password in `MONGO_URI` if you also plan to run Python tools on the host. The bootstrap loads the committed dataset through the existing importer and synchronizer, sets up the validators and indexes, and preserves the shipped business identifiers.

```sh
cp .env.example .env
# Edit .env before running the next command.
./scripts/bootstrap.sh
docker compose up -d --build
```

| Service | URL or address |
| --- | --- |
| Customer storefront | [localhost:5173](http://localhost:5173) |
| Administration dashboard | [localhost:5173/admin](http://localhost:5173/admin) |
| Swagger UI | [localhost:5173/docs](http://localhost:5173/docs) |
| Direct FastAPI service | [localhost:8000/docs](http://localhost:8000/docs) |
| MongoDB | `127.0.0.1:27018`, authentication database `admin` |
| Neo4j Browser | [localhost:7474](http://localhost:7474) |
| Neo4j Bolt | `bolt://127.0.0.1:7687` |

```sh
curl --fail http://localhost:5173/api/health
docker compose logs --tail=100 backend frontend
docker compose down
```

`docker compose down` retains the named database volumes. Credentials are applied when a database volume is first initialized. Keep the matching credentials when reusing a volume. Compose builds its MongoDB connection with the existing username and password variables. A host-side Python process reads `MONGO_URI`.

### Create demonstration accounts

Shoppers can self-register at [the storefront sign-in page](http://localhost:5173/sign-in). Provision an administrator from a terminal after Compose starts. The script prompts for a password of 10–128 characters. An optional shopper account linked to an academic profile can demonstrate personalization immediately.

```sh
docker compose exec backend python -m scripts.create_account \
  --email admin@smartcommerce.test --name "Demo Administrator"

docker compose exec backend python -m scripts.create_account \
  --email shopper@smartcommerce.test --name "Demo Shopper" \
  --role customer --academic-customer C0001
```

On the presentation machine, use the locally provisioned credentials if an ignored `.env.demo-access` file is available.

### Demonstrate an order

1. Search for a product, use the arrow keys to pick a suggestion, and add an in-stock item. Open the bag to review quantities or continue to checkout.
2. At checkout, enter fictional delivery details and select **Approve simulated payment**. The receipt appears in the customer’s purchase history. **Decline simulated payment** exercises the payment error flow.
3. Open **For you** to see recommendations based on completed purchases. Expand **Why this recommendation?** to see the purchase relationship behind an item. Product pages also show co-purchases or same-category alternatives, and accept reviews after a completed purchase.
4. Sign in as an administrator and open **Commerce → Orders**. Select the order to inspect its Neo4j projection and mark it shipped or delivered. An unfulfilled order can be cancelled. Cancellation restores storefront stock and removes the order from recommendation history.
5. Use **Commerce** to manage products, shoppers, and orders, review product feedback, browse categories, and edit the bilingual brand profiles. The **Dashboard** shows demonstration sales, inventory and customer activity. **Analytics → Business Analytics** shows the academic dataset.
6. Open **Intelligence → Recommendation Engine** to publish Jaccard, cosine, or a weighted hybrid. **Intelligence → Algorithm Comparison** shows the temporal evaluation. **Analytics → Database Performance** shows measured timing, examined documents or keys, and Neo4j DB Hits in separate units.

In administration, press **Ctrl+K** or **⌘K** to open global search. Use the arrow keys to move through the results, **Enter** to open a record and **Escape** to return to the search button.

<a name="architecture"></a>

## 🏗️ Architecture

```mermaid
flowchart LR
    source["Shipped synthetic JSON"] --> ingest["Python import and validation"]
    ingest --> mongo[("MongoDB academic collections")]
    mongo --> sync["Original graph synchronization"]
    sync --> neo[("Neo4j academic graph")]
    buyer["Customer storefront"] --> nginx["NGINX"]
    admin["Administration dashboard"] --> nginx
    nginx --> api["FastAPI"]
    api --> mongo
    api --> neo
    api --> store[("MongoDB demo database")]
    store --> project["Order projection and retries"]
    project --> live[("Neo4j demo projection")]
    live --> api
    evaluation["Stored temporal evaluation"] --> api
    presentation["Catalog identities and bilingual specifications"] --> api
```

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide, i18next | Responsive French and English storefront and admin workspace |
| Visualizations | Recharts, Cytoscape.js | Revenue and status charts, bounded academic graph and live order graph |
| API | Python 3.13, FastAPI, Pydantic, PyMongo, Neo4j Python driver | Validation, session auth, role checks, commerce, recommendations, and experiments |
| Data | MongoDB 8.0 and Neo4j 5.26 Community | Academic data, demonstration commerce, and graph projections |
| Runtime | Docker Compose, Uvicorn, NGINX | Container orchestration and same-origin frontend/API routing |

### 🗄️ Why two databases?

MongoDB is the source of truth for operational documents: product attributes vary by category, and order lines are embedded to support order-level reads. Neo4j represents connected customer, product and purchase data, allowing graph traversals and collaborative similarity calculations. A relational model could represent the same entities using tables and joins, but the document and graph models are better aligned with these two distinct workloads in this project.

### 🔗 Data model

| MongoDB collection | Business key | Seeded records | Important fields |
| --- | --- | ---: | --- |
| `customers` | `customer_id` | 500 | Name, email, city, profile, category preferences |
| `products` | `product_id` | 800 | Category and brand IDs, price, stock, attributes |
| `orders` | `order_id` | 1,500 | Customer ID, embedded items, status, total, creation time |
| `reviews` | `review_id` | 2,000 | Customer and product IDs, rating, comment |
| `categories` | `category_id` | 15 | Name and description |
| `brands` | `brand_id` | 40 | Name and country |

MongoDB enforces JSON Schema validators and unique business-key indexes. Neo4j projects the same IDs into `Customer`, `Product`, `Order`, `Review`, `Category`, and `Brand` labels with uniqueness constraints.

| Directed relationship | Meaning | Seeded edges |
| --- | --- | ---: |
| `Customer → PLACED → Order` | Order ownership | 1,500 |
| `Order → CONTAINS → Product` | Line item with quantity and historical price | 6,709 |
| `Customer → PURCHASED → Product` | Aggregate quantity from completed orders | 5,710 |
| `Customer → WRITES → Review` | Review authorship | 2,000 |
| `Review → ABOUT → Product` | Reviewed product | 2,000 |
| `Product → BELONGS_TO → Category` | Catalog classification | 800 |
| `Product → MADE_BY → Brand` | Manufacturer | 800 |

### 🏷️ Catalog presentation

The application overlays 800 commercial display records on the original business IDs. The original academic product and brand IDs, prices, stock, purchase relationships, orders, and source files remain available to the evaluation and benchmark scripts. Storefront sales and administrator overrides remain in the demo database. Customers can search by commercial name, ID, brand, or description. Autocomplete offers matching products and categories. The brand directory includes 89 commercial profiles and can be filtered by category. Published ratings are aggregated from the academic and storefront review collections. The minimum-rating filter applies this aggregate before pagination.

The overlay contains bilingual descriptions, variants, image alternatives, and specifications. The declared retail pack counts are demonstration listing variants. The featured shelf is curated. Best sellers are ranked by units in completed orders. New arrivals prioritize storefront listings by publication time and use a deterministic ID order for the imported catalog.

To regenerate and verify the metadata from the repository root:

```sh
.venv/bin/python -m scripts.build_presentation
.venv/bin/python -m scripts.validate_catalog_assets
```

The asset check verifies all 800 existing IDs, category and brand consistency, path safety, image dimensions, WebP format, and duplicate paths and hashes. The image files ship with the application, so shopping does not depend on third-party image URLs. Product pages provide an enlarged view of each image.

### 🖼️ Assets and brand identifiers

The catalog uses 800 independently assigned, optimized 320 × 320 WebP crop exports from 15 studio contact sheets produced with built-in ImageGen. The photographs are illustrated representations of the relevant product type. They are labeled in the product gallery and footer. Product titles identify commercial models for demonstration, and photo details and specifications are unsuitable for retail purchasing decisions.

The contact-sheet prompt requested nine columns and six rows of isolated products, with an ivory backdrop, natural studio lighting, no legible text, and no logos. The 15 subjects were laptops, smartphones, game controllers, headphones, portable speakers, outdoor jackets, sneakers, sports backpacks, books, lamps, coffee makers, skincare packaging, computer mice, notebooks, and smartwatches.

The brand directory uses 31 locally vendored Simple Icons symbols where available. Other brands are shown using their name in a neutral typographic treatment. SmartCommerce is an independent academic demonstration. Third-party marks identify their respective owners. [Simple Icons disclaimer](https://github.com/simple-icons/simple-icons/blob/develop/DISCLAIMER.md) · [Simple Icons license](https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md)

### 🔄 Demonstration data and synchronization

The MongoDB demo database defaults to `smartcommerce_demo`. It stores shopper and administrator accounts, hashed sessions, storefront reviews, catalog overrides, inventory changes, and orders. Checkout calculates prices from the server-side catalog and atomically saves the receipt with its inventory deductions. A per-account idempotency key lets clients retry an unchanged checkout without duplicating the order.

Approved orders are stored as completed purchases for the simulation. Fulfillment is tracked separately. A persisted revision tracks each order’s Neo4j projection. FastAPI attempts the graph write after saving the order and retries outstanding updates every five seconds while the backend is running. Relationships between `SCShopper`, `SCOrder`, and `SCItem` are scoped to the demo database name. Storefront recommendations combine these completed purchases with the academic interaction graph. Administrative academic analytics, graph counts, experiment files, and benchmark workloads use the original collections and labels.

<a name="recommendation-engine"></a>

## 🧠 Recommendation engine

- **Jaccard collaborative filtering** compares the target customer’s purchase set with other customers using intersection divided by union. It sums the similarities of up to 20 neighbors who bought each candidate. The storefront and academic preview default to Jaccard because it led precision, recall, F1, and execution time in the shipped experiment.
- **Cosine collaborative filtering** compares binary buyer sets for product pairs and sums candidate similarities across the target customer’s previously purchased products. It achieved the widest catalog coverage in the experiment.
- **Hybrid** divides each strategy’s scores by its own maximum, then combines them as `α × Jaccard + (1 − α) × Cosine`, with α ranging from 0 to 1. Running both strategies adds computation and allows the user to shift the weight between their signals.

**Similarity formulas** (binary interactions):

| Strategy | Formula |
| :--- | :--- |
| User-based Jaccard | `intersection(A, B) / union(A, B)` |
| Item-based cosine | `common_buyers / sqrt(buyers_A × buyers_B)` |
| Hybrid | `α × normalized_user_score + (1 − α) × normalized_item_score` |

The algorithms exclude unavailable and already-purchased products. Shoppers without enough history see popular in-stock items. Scores are ranking values with algorithm-specific scales and no purchase-probability interpretation. The explorer shows paths through a shared product and another buyer. Jaccard paths are restricted to the neighbors used by the algorithm.

### Recommendation behavior

Personalized ranking is based on purchase relationships and the selected algorithm. Refreshing the page does not by itself require a new random ranking. Recommendations may change when the relevant purchase graph, product availability or strategy changes.

### 📊 Temporal evaluation

The evaluator splits each customer–product pair by its first completed purchase against the cutoff of 1 September 2026 at 00:00 UTC. The holdout keeps in-stock products unseen in training. The report contains 4,733 training and 971 held-out interactions across the data split. Metrics are evaluated for the 185 customers with both a training history and an eligible held-out purchase, at K = 10 and hybrid α = 0.5.

Precision, recall, and F1 are averaged across eligible customers. Hit rate is the share with at least one hit. Coverage is the share of the in-stock catalog recommended at least once. Execution time is mean Python ranking time per eligible customer and excludes API and database I/O.

| Metric | Jaccard | Cosine | Hybrid |
| --- | ---: | ---: | ---: |
| Precision@10 | **8.16%** | 7.19% | 7.78% |
| Recall@10 | **17.55%** | 15.22% | 16.44% |
| F1-score@10 | **10.63%** | 9.38% | 10.12% |
| Hit Rate@10 | **55.68%** | 52.97% | 53.51% |
| Catalog coverage | 21.58% | **31.99%** | 23.34% |
| Mean execution time | **0.5025 ms** | 3.8374 ms | 5.1851 ms |

The rounded figures come from the [original evaluation artifact](datasets/processed/evaluation_results.json). The synthetic experiment does not establish real-world commercial effectiveness.

<a name="database-performance"></a>

## ⚡ Database performance

The table shows one observed run on MongoDB 8.0.40 and Neo4j 5.26.35. The UI measures the currently connected databases on request. MongoDB uses `explain("executionStats")` and reports documents read, index keys examined, and server-reported milliseconds. Neo4j sums DB Hits across its `PROFILE` operators and displays driver-reported server result availability plus consumption time. The counts are different measurement units. Single-run times vary with cache, workload, and timer resolution. A reported 0 ms is possible at millisecond resolution.

| Database and workload | Rows | Scan → forced index | Scan time → forced index |
| --- | ---: | --- | ---: |
| MongoDB · Category and price | 14 | 800 → 14 documents examined | 2 → 0 ms |
| MongoDB · Customer order history | 3 | 1,500 → 3 documents examined | 0 → 0 ms |
| MongoDB · Out of stock | 3 | 800 → 3 documents examined | 0 → 0 ms |
| Neo4j · Category and price | 14 | 1,683 → 43 DB Hits | 10 → 0 ms |
| Neo4j · Out of stock | 3 | 1,607 → 10 DB Hits | 2 → 0 ms |
| Neo4j · Completed orders in September | 127 | 4,626 → 384 DB Hits | 5 → 1 ms |

The MongoDB plan variants returned matching row counts and used `COLLSCAN` and `IXSCAN`. All nine Neo4j profiles returned matching rows within each workload. The baseline used `NodeByLabelScan`, and both indexed variants used `NodeIndexSeek`. The source workloads are in the [MongoDB benchmark](database/mongodb/benchmark.js) and [Neo4j benchmark](database/neo4j/benchmark.cypher).

<a name="academic-scope"></a>

## 🎓 Academic scope & reproducibility

| Deliverable | Implementation |
| :--- | :--- |
| Document model, validators and integrity indexes | [MongoDB scripts](database/mongodb/) |
| Graph model, constraints and indexes | [Neo4j scripts](database/neo4j/) |
| Synthetic source dataset | [JSON records](datasets/raw/) |
| Replayable import and graph synchronization | [Import](scripts/import_mongodb.py) · [Synchronization](scripts/sync_neo4j.py) |
| Eight MongoDB queries and four aggregation pipelines | [MongoDB queries](database/mongodb/queries.js) |
| Ten Cypher queries including variable-length traversal | [Cypher queries](database/neo4j/queries.cypher) |
| Python recommendation strategies | [Algorithms](backend/algorithms/) |
| Temporal evaluation | [Evaluator](scripts/evaluate_recommendations.py) · [Results](datasets/processed/evaluation_results.json) |
| Before/after index profiling | [MongoDB](database/mongodb/benchmark.js) · [Neo4j](database/neo4j/benchmark.cypher) |
| Interactive application and REST API | [Frontend](frontend/) · [Backend](backend/) |

The academic graph uses stable business identifiers and a replayable `MERGE`-based projection. Replaying the same snapshot does not create duplicates. The original experiment is intentionally kept separate from demonstration purchases and catalog presentation overrides.

<a name="api-reference"></a>

## 🔌 API reference

All API paths below are relative to `/api`. The admin and academic analytics endpoints accept optional `start` and `end` dates in YYYY-MM-DD format. Sales and order figures cover that UTC range, and catalog and customer totals are current snapshots. Browse routes are public. A session cookie grants account access and the server checks the role and record ownership. Write requests require JSON where applicable and the `X-SmartCommerce-Action: 1` header. The API also verifies the browser origin. Use Swagger UI to inspect schemas and errors. [Swagger UI](http://localhost:5173/docs)

| Endpoints | Access and purpose |
| --- | --- |
| `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me` | Create a shopper account, establish or revoke a session, read the current account |
| `/shop/products`, `/shop/products/{id}`, `/shop/categories`, `/shop/brands` | Public catalog, inventory, specifications and reviews |
| `/shop/featured`, `/shop/products/{id}/similar`, `/shop/collections` | Public discovery, featured products, best sellers and new arrivals |
| `/shop/brands/{slug}`, `/shop/presentation` | Commercial brand profile and academic-to-presentation label index |
| `/shop/checkout`, `/shop/orders`, `/shop/orders/{id}`, `/shop/account` | Shopper checkout, own order history, and profile |
| `/shop/recommendations`, `/shop/products/{id}/review` | Shopper personalization and verified-purchase reviews |
| `/admin/products`, `/admin/products/{id}`, `/admin/customers`, `/admin/customers/{id}` | Admin product creation and editing, publishing, inventory, and account management |
| `/admin/summary`, `/admin/orders`, `/admin/orders/{id}/actions/{action}`, `/admin/orders/{id}/graph` | Admin demo analytics, fulfillment, synchronization and live graph |
| `/admin/brands/{slug}`, `/admin/reviews` | Bilingual brand descriptions and storefront reviews |
| `/admin/recommendation-settings` | Admin-published storefront algorithm and hybrid weight |
| `/analytics/overview`, `/products`, `/customers`, `/orders`, `/reviews`, `/search` | Admin access to the academic dataset |
| `/recommendations/{customer_id}`, `/graph/stats`, `/graph/neighborhood/{kind}/{id}`, `/graph/recommendation-paths/{customer_id}/{product_id}` | Admin academic graph and recommendation evidence |
| `/evaluation`, `/benchmarks/mongodb`, `/benchmarks/neo4j` | Admin access to the committed evaluation and live benchmark workloads |
| `/health`, `/health/mongodb`, `/health/neo4j` | Connection probes |

```sh
curl 'http://localhost:5173/api/shop/products?category_id=CAT001&sort=price&direction=asc&page_size=5'
curl 'http://localhost:5173/api/shop/products/P0001/similar'
```

<a name="repository-structure"></a>

## 📂 Repository structure

```text
smartcommerce-graph-recommender/
├── backend/                 # FastAPI, recommendation engines and business logic
├── frontend/                # React storefront and administration
├── database/
│   ├── mongodb/             # Validators, indexes, queries and profiling
│   └── neo4j/               # Constraints, graph queries and profiling
├── datasets/
│   ├── raw/                 # Original synthetic JSON dataset
│   └── processed/           # Evaluation results
├── scripts/                 # Bootstrap, ingestion, synchronization and evaluation
├── tests/                   # Backend test suite
├── docs/                    # Documentation and application captures
├── docker-compose.yml       # Local service orchestration
└── README.md
```

<a name="development-and-tests"></a>

## 🧪 Development and tests

For local development, use Python 3.13 and Node.js 26. With both databases running, use two terminals for hot reload. Stop the Compose application services first if they hold ports 8000 and 5173.

```sh
docker compose stop backend frontend
docker compose up -d mongodb neo4j
python3.13 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m uvicorn backend.main:app --reload
```

```sh
cd frontend
npm ci
npm run dev
```

Run the backend tests from the repository root. Integration tests use the initialized academic dataset and separate, temporary demonstrator records.

```sh
.venv/bin/python -m pytest -q
SMARTCOMMERCE_INTEGRATION=1 .venv/bin/python -m pytest -q
```

Run the frontend checks from `frontend/`. The browser suite expects a live application at port 5173, or at `PLAYWRIGHT_BASE_URL` when configured. It places demonstration orders and changes storefront records. Use an isolated demo deployment if you want to preserve a presentation workspace. Admin browser tests read `PLAYWRIGHT_ADMIN_EMAIL` and `PLAYWRIGHT_ADMIN_PASSWORD`, or the values in an ignored `.env.demo-access` file.

```sh
npm run lint
npm run build
npx playwright install chromium
npm run test:e2e
```

The flagship verification exercised 25 routes in each of four combinations of language and appearance. It covered phone, tablet, laptop and desktop widths. Automated accessibility checks covered the storefront, product listing, product details, checkout, dashboard, graph and benchmark pages.

<a name="known-limitations"></a>

## 📋 Known limitations

- The synthetic buying patterns and single temporal split limit how far the measured results can generalize.
- Recommendation ranking reads the purchase graph into memory for each request and is sized for demonstrations. Shoppers without purchase history receive popular products.
- The demonstration ledger uses single-document atomic updates with standalone MongoDB. MongoDB’s document size limit bounds the volume of live orders and overrides. [MongoDB atomicity documentation](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/)
- Demo graph updates may briefly be pending while the synchronizer retries. The academic graph continues to use the original explicit synchronization workflow.
- The default deployment binds to loopback and simulates payments and fulfillment. HTTPS deployments should enable secure session cookies and use deployment-specific database accounts.

<a name="author"></a>

## 👨‍💻 Author

<div align="center">

<h3>Moujtahid Adam</h3>

<p>Computer Science &amp; Networks Engineering<br>École Marocaine des Sciences de l’Ingénieur (EMSI)</p>

<a href="https://github.com/admoujta"><img alt="GitHub · admoujta" src="https://img.shields.io/badge/GitHub%20%C2%B7%20admoujta-181717?style=for-the-badge&amp;logo=github&amp;logoColor=white"></a>

<p><sub>Personal engineering portfolio · Academic Big Data project</sub></p>

</div>

---

<div align="center">

<strong>SmartCommerce</strong><br>
<sub>From connected data to intelligent shopping.</sub>

</div>

