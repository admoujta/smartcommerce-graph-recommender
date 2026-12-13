<a id="top"></a>

<div align="center">

<img src="docs/assets/smartcommerce-banner.svg" alt="SmartCommerce — Graph-based recommendation engine" width="100%">

<br>

[![MongoDB](https://img.shields.io/badge/MongoDB-8.0-00684A?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Neo4j](https://img.shields.io/badge/Neo4j-5.26-018BFF?style=for-the-badge&logo=neo4j&logoColor=white)](https://neo4j.com/)
[![Python](https://img.shields.io/badge/Python-Planned-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

![Development](https://img.shields.io/badge/STATUS-ACTIVE%20DEVELOPMENT-16A34A?style=flat-square)
![Architecture](https://img.shields.io/badge/ARCHITECTURE-HYBRID%20NOSQL-0891B2?style=flat-square)
![Domain](https://img.shields.io/badge/DOMAIN-DATA%20ENGINEERING-64748B?style=flat-square)

**From disconnected data to connected intelligence.**

[Overview](#01--overview) &nbsp;·&nbsp; [Architecture](#02--architecture) &nbsp;·&nbsp; [Data Model](#03--data-modeling) &nbsp;·&nbsp; [Quickstart](#05--quickstart) &nbsp;·&nbsp; [Roadmap](#08--roadmap)

</div>

---

<table>
<tr>
<td width="33%" valign="top">

**01 — STORE**

MongoDB for flexible, document-oriented operational data.

</td>
<td width="33%" valign="top">

**02 — CONNECT**

Neo4j for modeling and traversing meaningful relationships.

</td>
<td width="33%" valign="top">

**03 — RECOMMEND**

Planned Python-powered ranking and explainable suggestions.

</td>
</tr>
</table>

## 01 / Overview

SmartCommerce is an engineering project exploring how document-oriented and graph databases can work together to deliver personalized, explainable e-commerce recommendations.

Traditional product catalogs are effective at storing product information, but recommendations also depend on the relationships between customers, products and interactions. SmartCommerce is designed to combine the flexibility of MongoDB with the relationship traversal capabilities of Neo4j.

The objective is to move beyond isolated product records and discover meaningful connections in customer behavior.

> **Project status:** The Docker-based database infrastructure is established. The Python data pipeline, recommendation engine and application layer are planned; this repository is not yet a complete recommendation service.

| Engineering objective | Intended outcome |
| :--- | :--- |
| Polyglot persistence | Select the appropriate database for each workload |
| Behavioral modeling | Represent customer interactions as graph relationships |
| Personalization | Discover relevant products from shared purchasing patterns |
| Explainability | Expose the relationships behind a recommendation |
| Reproducibility | Run the database environment consistently with Docker Compose |

## 02 / Architecture

The target architecture separates operational data storage, graph projection and recommendation logic. Implementation status is documented in the [roadmap](#08--roadmap); the diagram below describes the intended system, not a deployed application.

```mermaid
flowchart LR
    A["E-commerce events<br/>and product catalog"] --> B["Python ingestion<br/>and validation"]
    B --> M[("MongoDB<br/>Document storage")]
    M --> S["Graph projection<br/>and synchronization"]
    S --> N[("Neo4j<br/>Relationship graph")]
    N --> R["Recommendation<br/>and ranking engine"]
    M --> R
    R --> O["Ranked products<br/>and explanations"]
    classDef database fill:#123c4a,stroke:#38bdf8,color:#fff
    class M,N database
```

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| Document database | MongoDB 8.0 | Product metadata, customer records and interaction events |
| Graph database | Neo4j 5.26 Community | Customer-product relationships and graph traversal |
| Processing | Python (planned) | Data validation, ingestion, projection and ranking |
| Infrastructure | Docker Compose | Service isolation, networking and persistent volumes |
| Query languages | MongoDB Query API / Cypher | Document queries, aggregations and relationship traversal |

**Design decision:** MongoDB is intended to hold the canonical operational records. Neo4j is intended to contain a derived graph projection, linked by stable business identifiers. Keeping these responsibilities separate avoids treating two databases as independent sources of truth.

## 03 / Data modeling

### MongoDB — proposed document structure

The following is an illustrative product document, not a record already seeded in the repository.

```json
{
  "productId": "P001",
  "name": "Mechanical Keyboard",
  "categoryId": "electronics",
  "price": 89.99,
  "currency": "USD",
  "active": true
}
```

Proposed collections include `users`, `products`, and `interactions`. Unique business identifiers and indexes will support lookups and graph synchronization.

### Neo4j — proposed property graph

```mermaid
flowchart LR
    U1(("User A")) -->|PURCHASED| P1(("Product A"))
    U2(("User B")) -->|PURCHASED| P1
    U2 -->|PURCHASED| P2(("Product B"))
    U1 -. "Candidate recommendation" .-> P2
    P1 -->|BELONGS_TO| C(("Category"))
    P2 -->|BELONGS_TO| C
```

| Graph element | Purpose |
| :--- | :--- |
| `User` | Customer identity |
| `Product` | Catalog item |
| `Category` | Product classification |
| `PURCHASED` | Observed purchase behavior |
| `VIEWED` | Observed browsing behavior |
| `BELONGS_TO` | Product categorization |

The initial graph model is a proposal. Constraints, indexes, relationship properties and synchronization rules will be introduced alongside the data pipeline.

## 04 / Recommendation strategy

The first planned algorithm is a graph-based collaborative filtering baseline. Customers who purchased common products are used to identify candidate products that the target customer has not purchased.

```cypher
MATCH (u:User {userId: $userId})-[:PURCHASED]->(shared:Product)
      <-[:PURCHASED]-(peer:User)-[:PURCHASED]->(candidate:Product)
WHERE peer <> u
  AND NOT EXISTS {
    MATCH (u)-[:PURCHASED]->(candidate)
  }
RETURN candidate.productId AS productId,
       count(DISTINCT peer) AS score,
       collect(DISTINCT shared.productId) AS sharedProducts
ORDER BY score DESC, productId ASC
LIMIT 10;
```

This illustrative query assumes the proposed labels, relationships and properties have been created and populated. It ranks candidates by the number of distinct supporting peers and returns shared product identifiers as evidence for an explanation.

Later iterations can incorporate interaction weighting, recency, product availability and cold-start strategies. Recommendation quality should be evaluated with a time-aware holdout and metrics such as Precision@K, Recall@K and NDCG@K. No benchmark results are claimed at this stage.

## 05 / Quickstart

### Prerequisites

- Git
- Docker Engine or Docker Desktop
- Docker Compose v2
- Available local ports: `27018`, `7474`, `7687`

### 1. Clone the repository

```bash
git clone https://github.com/admoujta/smartcommerce-graph-recommender.git
cd smartcommerce-graph-recommender
```

### 2. Configure the environment

Create a local `.env` file in the repository root. Replace the example values with strong, unique passwords before starting the services.

```dotenv
MONGO_USERNAME=smartcommerce_admin
MONGO_PASSWORD=replace_with_a_strong_password
NEO4J_PASSWORD=replace_with_another_strong_password
```

The existing `.gitignore` excludes `.env` files. Do not commit real credentials.

### 3. Start the infrastructure

```bash
docker compose up -d
docker compose ps
```

### 4. Connect to the databases

| Service | Local endpoint | Authentication |
| :--- | :--- | :--- |
| MongoDB | `127.0.0.1:27018` | Configured MongoDB username/password; auth source `admin` |
| Neo4j Browser | http://localhost:7474 | User `neo4j` and configured password |
| Neo4j Bolt | `bolt://localhost:7687` | User `neo4j` and configured password |

MongoDB shell:

```bash
docker compose exec mongodb mongosh --authenticationDatabase admin --username smartcommerce_admin --password
```

Enter the MongoDB password when prompted, then run:

```javascript
use smartcommerce
db.runCommand({ ping: 1 })
```

Neo4j shell:

```bash
docker compose exec neo4j cypher-shell -u neo4j
```

Enter the Neo4j password when prompted, then run:

```cypher
RETURN 1 AS connection_check;
```

### 5. Manage the environment

```bash
# Inspect service logs
docker compose logs --tail=100

# Stop services and preserve data
docker compose down
```

> **Data persistence:** MongoDB and Neo4j use named Docker volumes. Running `docker compose down -v` removes these volumes and deletes stored database data. Use that command only for an intentional reset.

## 06 / Repository essentials

```text
smartcommerce-graph-recommender/
├── docs/
│   └── assets/
│       └── smartcommerce-banner.svg  # Project visual identity
├── docker-compose.yml   # MongoDB and Neo4j infrastructure
├── requirements.txt     # Reserved for Python dependencies
├── .gitignore           # Local secrets and generated files
└── README.md            # Technical documentation
```

The infrastructure can be started independently of the future Python application. The requirements file is currently empty; no Python entry point is documented until one is available.

## 07 / Security & reliability

The existing Compose configuration binds database ports to the loopback interface and configures database authentication through environment variables. Data is persisted using named volumes.

For future deployment, the project should introduce least-privilege application accounts, secret management, encrypted database connections, automated backups, health checks and integration testing. The local Compose environment is not presented as production hardened.

Database initialization credentials are generally applied on first initialization. Changing the environment file alone may not rotate credentials in existing persistent volumes.

## 08 / Roadmap

| Milestone | Status |
| :--- | :--- |
| Docker Compose infrastructure | Complete |
| MongoDB and Neo4j service configuration | Complete |
| Environment variable and Git ignore configuration | Complete |
| Document schemas and graph constraints | Planned |
| Dataset ingestion and graph synchronization | Planned |
| Collaborative filtering and explanation engine | Planned |
| Cold-start and ranking improvements | Planned |
| API, tests and recommendation evaluation | Planned |

## 09 / Author

**Moujtahid Adam**  
Engineering student — Computer Science & Networks  
École Marocaine des Sciences de l'Ingénieur (EMSI)

[![GitHub](https://img.shields.io/badge/GitHub-admoujta-181717?style=flat-square&logo=github)](https://github.com/admoujta)

This project is part of an academic exploration of Big Data, NoSQL systems and graph-based recommendation techniques.

---

<div align="center">

**SMARTCOMMERCE**

*Designed to turn relationships into relevant recommendations.*

[Back to top](#top) &nbsp;·&nbsp; [GitHub profile](https://github.com/admoujta)

</div>
