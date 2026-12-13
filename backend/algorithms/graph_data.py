
import os

from pathlib import Path
from typing import Any
from dotenv import load_dotenv
from neo4j import GraphDatabase, ManagedTransaction, unit_of_work


ROOT = Path(__file__).resolve().parents[2]

load_dotenv(ROOT / ".env")


type GraphData = tuple[dict[str, set[str]], dict[str, dict[str, Any]]]


def load_graph_data() -> GraphData:

    uri = os.getenv("NEO4J_URI")
    username = os.getenv("NEO4J_USERNAME", "neo4j")
    password = os.getenv("NEO4J_PASSWORD")
    database = os.getenv("NEO4J_DATABASE", "neo4j")

    if not uri or not password:
        raise RuntimeError("Missing Neo4j configuration")

    with GraphDatabase.driver(
        uri,
        auth=(username, password)
    ) as driver:

        driver.verify_connectivity()

        with driver.session(database=database) as session:

            return session.execute_read(read_graph_data)


@unit_of_work(timeout=8)
def read_graph_data(transaction: ManagedTransaction) -> GraphData:
    customer_query = """
    MATCH (c:Customer)
    OPTIONAL MATCH (c)-[:PURCHASED]->(p:Product)

    RETURN c.customer_id AS customer_id,
           collect(DISTINCT p.product_id) AS products
    """

    product_query = """
    MATCH (p:Product)

    RETURN p.product_id AS product_id,
           p.name AS name,
           p.price AS price,
           p.stock AS stock,
           p.category_id AS category_id
    """

    purchases = {
        record["customer_id"]: set(record["products"])
        for record in transaction.run(customer_query)
    }
    products = {
        record["product_id"]: dict(record)
        for record in transaction.run(product_query)
    }
    return purchases, products
