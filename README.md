# SmartCommerce

![SmartCommerce project banner](docs/assets/smartcommerce-banner.svg)

SmartCommerce is an academic engineering project for exploring graph-based e-commerce recommendations. It combines a MongoDB catalog and transaction store with a Neo4j projection of customer, product, and purchase relationships. FastAPI powers two React interfaces. The customer storefront supports shopping, simulated checkout, purchase history, reviews, and recommendations. The administration dashboard combines storefront operations with the original analytics, interactive graph explorer, and academic experiments.

The shipped dataset contains 4,855 documents, 4,855 graph nodes, and 19,519 relationships. The shipped records are synthetic. The storefront records separate demonstration transactions, with simulated prices and revenue in Moroccan dirhams (MAD).

The storefront and administration share the same design system and support French and English. Choose light, dark, or system appearance from either header. Language and appearance preferences persist in the browser. Dates, prices, ratings, and numeric indicators follow the selected locale. Commercial model names use their original spelling.

## Run locally

You need Docker Engine or Docker Desktop with Compose v2. The database and application ports bind to the loopback interface.

### Existing SmartCommerce databases

Start the application with the existing repository-root `.env`. Compose reuses the configured database volumes and their credentials.

```sh
docker compose up -d --build
docker compose ps
```

### First launch with empty volumes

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

## Architecture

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

### Data model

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

### Catalog presentation

The application overlays 800 commercial display records on the original business IDs. The original academic product and brand IDs, prices, stock, purchase relationships, orders, and source files remain available to the evaluation and benchmark scripts. Storefront sales and administrator overrides remain in the demo database. Customers can search by commercial name, ID, brand, or description. Autocomplete offers matching products and categories. The brand directory includes 89 commercial profiles and can be filtered by category. Published ratings are aggregated from the academic and storefront review collections. The minimum-rating filter applies this aggregate before pagination.

The overlay contains bilingual descriptions, variants, image alternatives, and specifications. The declared retail pack counts are demonstration listing variants. The featured shelf is curated. Best sellers are ranked by units in completed orders. New arrivals prioritize storefront listings by publication time and use a deterministic ID order for the imported catalog.

To regenerate and verify the metadata from the repository root:

```sh
.venv/bin/python -m scripts.build_presentation
.venv/bin/python -m scripts.validate_catalog_assets
```

The asset check verifies all 800 existing IDs, category and brand consistency, path safety, image dimensions, WebP format, and duplicate paths and hashes. The image files ship with the application, so shopping does not depend on third-party image URLs. Product pages provide an enlarged view of each image.

### Assets and brand identifiers

The flagship storefront photograph was generated with the built-in ImageGen tool and exported as [desktop](frontend/public/store/flagship-hero.webp) and [mobile](frontend/public/store/flagship-hero-small.webp) WebP assets. Individual product listings use their original representative WebP imagery.

<details>
<summary>ImageGen prompt</summary>

```text
Wide 3:2 flagship editorial ecommerce photograph, photorealistic luxury technology still life. On the RIGHT HALF only: elegant forest-green wireless over-ear headphones perched on a pale limestone plinth, a small brushed aluminium and fine dark olive woven portable speaker beside it, a slim matte black smartwatch with dim blank display lying nearby. Use precise manufacturing details, cinematic grazing late-afternoon warm daylight from upper right, rich studio forest shadows, premium tactile materials, graphite and subdued warm ivory accents. The LEFT 48% of the image is spacious homogeneous very dark deep forest studio wall, naturally shadowed, for responsive white typographic overlay later. Strong architectural shadow shapes stay on right. Composition is balanced like an art directed design magazine, no apps, no people, no logos, no lettering or watermarks. Keep subjects away from the far right edge. Designed for crop to a 2.7:1 horizontal hero; place all objects in center vertical 65%.
```

</details>

The catalog uses 800 independently assigned, optimized 320 × 320 WebP crop exports from 15 studio contact sheets produced with built-in ImageGen. The photographs are illustrated representations of the relevant product type. They are labeled in the product gallery and footer. Product titles identify commercial models for demonstration, and photo details and specifications are unsuitable for retail purchasing decisions.

The contact-sheet prompt requested nine columns and six rows of isolated products, with an ivory backdrop, natural studio lighting, no legible text, and no logos. The 15 subjects were laptops, smartphones, game controllers, headphones, portable speakers, outdoor jackets, sneakers, sports backpacks, books, lamps, coffee makers, skincare packaging, computer mice, notebooks, and smartwatches.

The brand directory uses 31 locally vendored Simple Icons symbols where available. Other brands are shown using their name in a neutral typographic treatment. SmartCommerce is an independent academic demonstration. Third-party marks identify their respective owners. [Simple Icons disclaimer](https://github.com/simple-icons/simple-icons/blob/develop/DISCLAIMER.md) · [Simple Icons license](https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md)

### Demonstration data and synchronization

The MongoDB demo database defaults to `smartcommerce_demo`. It stores shopper and administrator accounts, hashed sessions, storefront reviews, catalog overrides, inventory changes, and orders. Checkout calculates prices from the server-side catalog and atomically saves the receipt with its inventory deductions. A per-account idempotency key lets clients retry an unchanged checkout without duplicating the order.

Approved orders are stored as completed purchases for the simulation. Fulfillment is tracked separately. A persisted revision tracks each order’s Neo4j projection. FastAPI attempts the graph write after saving the order and retries outstanding updates every five seconds while the backend is running. Relationships between `SCShopper`, `SCOrder`, and `SCItem` are scoped to the demo database name. Storefront recommendations combine these completed purchases with the academic interaction graph. Administrative academic analytics, graph counts, experiment files, and benchmark workloads use the original collections and labels.

## API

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

## Recommendation algorithms

- **Jaccard collaborative filtering** compares the target customer’s purchase set with other customers using intersection divided by union. It sums the similarities of up to 20 neighbors who bought each candidate. The storefront and academic preview default to Jaccard because it led precision, recall, F1, and execution time in the shipped experiment.
- **Cosine collaborative filtering** compares binary buyer sets for product pairs and sums candidate similarities across the target customer’s previously purchased products. It achieved the widest catalog coverage in the experiment.
- **Hybrid** divides each strategy’s scores by its own maximum, then combines them as `α × Jaccard + (1 − α) × Cosine`, with α ranging from 0 to 1. Running both strategies adds computation and allows the user to shift the weight between their signals.

The algorithms exclude unavailable and already-purchased products. Shoppers without enough history see popular in-stock items. Scores are ranking values with algorithm-specific scales and no purchase-probability interpretation. The explorer shows paths through a shared product and another buyer. Jaccard paths are restricted to the neighbors used by the algorithm.

### Temporal evaluation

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

## Database benchmarks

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

## Screenshots

These captures come from the running Docker application on an isolated demonstration deployment.

![Customer storefront with the flagship hero and editorial collections](docs/assets/storefront.jpg)

![Mobile storefront in French with dark appearance](docs/assets/storefront-mobile.jpg)

![Product gallery and French product details](docs/assets/product-fr.jpg)

![Administration dashboard in dark appearance with demonstration revenue, orders and inventory](docs/assets/overview.jpg)

![Interactive graph explorer showing recommendation paths](docs/assets/graph.jpg)

The storefront hero was created with the built-in ImageGen tool. [Hero asset](frontend/public/store/hero.jpg)

<details>
<summary>Image generation prompt</summary>

Use case: product-mockup. Create one landscape 3:2 editorial still life for a boutique ecommerce homepage image. On a deep juniper green and teal backdrop (dark matte evergreen walls and floor), photograph a forest green over-ear wireless headphone pair with generous rounded ear cups, a small graphite smart watch with a subtle warm reflection, and a graphite compact portable speaker on simple moss-green and dark teal sculptural plinths. Crisp contemporary premium studio photography, directional softbox from upper left, subtle shadows and realistic texture, art directed composition with a prominent upright headphone silhouette center-right. Crop-safe objects mostly inside the middle 80 percent. Dark and sophisticated, bright enough to read at small sizes, gentle tonal variations, no text, no letters, no logos, no humans, no watermark. Full bleed studio photograph, no margin.

</details>

## Development and tests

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


## Known limitations

- The synthetic buying patterns and single temporal split limit how far the measured results can generalize.
- Recommendation ranking reads the purchase graph into memory for each request and is sized for demonstrations. Shoppers without purchase history receive popular products.
- The demonstration ledger uses single-document atomic updates with standalone MongoDB. MongoDB’s document size limit bounds the volume of live orders and overrides. [MongoDB atomicity documentation](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/)
- Demo graph updates may briefly be pending while the synchronizer retries. The academic graph continues to use the original explicit synchronization workflow.
- The default deployment binds to loopback and simulates payments and fulfillment. HTTPS deployments should enable secure session cookies and use deployment-specific database accounts.

## Author

**Moujtahid Adam** · Computer Science & Networks Engineering · École Marocaine des Sciences de l’Ingénieur. [GitHub](https://github.com/admoujta)
