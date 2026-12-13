import logging
from threading import Lock

from neo4j import ManagedTransaction, Query, unit_of_work
from neo4j.exceptions import DriverError, Neo4jError
from pymongo.errors import PyMongoError

from backend.models.schemas import Graph, GraphEdge, GraphNode
from backend.repositories.connections import Connections, DatabaseUnavailable
from backend.repositories.mongo import Document
from backend.shop.ledger import STATE, ShopLedger

logger = logging.getLogger(__name__)

GRAPH_CONSTRAINTS = {
    "sc_shopper_id": ("SCShopper", "account_id"),
    "sc_order_id": ("SCOrder", "order_id"),
    "sc_item_key": ("SCItem", "item_key"),
}
PROJECT_ORDER = """
MERGE (customer:SCShopper {account_id: $account_id})
SET customer.namespace = $namespace
MERGE (order:SCOrder {order_id: $order_id})
SET order.revision = coalesce(order.revision, 0)
WITH customer, order WHERE order.revision <= $revision
SET order.revision = $revision, order.namespace = $namespace, order.status = $status,
    order.fulfillment = $fulfillment, order.total_minor = $total,
    order.created_at = datetime($created)
MERGE (customer)-[:SC_PLACED]->(order)
WITH order
UNWIND $items AS line
MERGE (product:SCItem {item_key: $namespace + ':' + line.product_id})
SET product.product_id = line.product_id, product.namespace = $namespace
MERGE (order)-[relationship:SC_CONTAINS]->(product)
SET relationship.quantity = line.quantity, relationship.unit_price_minor = line.unit_price_minor
"""


@unit_of_work(timeout=5)
def project(tx: ManagedTransaction, namespace: str, order: Document) -> None:
    tx.run(
        PROJECT_ORDER, namespace=namespace, account_id=order["account_id"], order_id=order["order_id"],
        revision=order["revision"], status=order["status"], fulfillment=order["fulfillment"],
        total=order["total_minor"], created=order["created_at"].isoformat(), items=order["items"],
    ).consume()


class Projection:
    def __init__(self, connections: Connections):
        self.connections = connections
        self.initialized = False
        self.lock = Lock()

    def initialize(self) -> None:
        if self.initialized:
            return
        with self.lock:
            if self.initialized:
                return
            db = self.connections.shop_documents
            db.accounts.create_index("account_id", unique=True)
            db.reviews.create_index("product_id")
            with self.connections.graph_session(write=True) as session:
                for name, (label, key) in GRAPH_CONSTRAINTS.items():
                    session.run(Query(
                        f"CREATE CONSTRAINT {name} IF NOT EXISTS FOR (n:{label}) REQUIRE n.{key} IS UNIQUE",
                        timeout=8,
                    )).consume()
            self.initialized = True

    def sync(self, order: Document) -> Document:
        if order.get("synced_revision", 0) == order["revision"]:
            return order
        try:
            self.initialize()
            db = self.connections.shop_documents
            with self.connections.graph_session(write=True) as session:
                session.execute_write(project, db.name, order)
            db.ledger.update_one(
                {"_id": STATE, "orders": {"$elemMatch": {"order_id": order["order_id"], "revision": order["revision"]}}},
                {"$set": {"orders.$.synced_revision": order["revision"]}},
            )
        except (DatabaseUnavailable, DriverError, Neo4jError, PyMongoError) as error:
            logger.warning("Demo order projection will retry (%s)", type(error).__name__)
            return order
        return ShopLedger(self.connections).order(order["order_id"])

    def process_pending(self) -> None:
        ledger = ShopLedger(self.connections)
        for row in [item for item in reversed(ledger.orders()) if item.get("synced_revision", 0) != item["revision"]][:25]:
            outcome = self.sync(row)
            if outcome.get("synced_revision") != outcome["revision"]:
                break

    def overview(self, order_id: str) -> Graph:
        namespace = self.connections.shop_documents.name
        query = """
        MATCH (a:SCShopper)-[:SC_PLACED]->(o:SCOrder {order_id: $order_id, namespace: $namespace})
        MATCH (o)-[line:SC_CONTAINS]->(p:SCItem)
        RETURN a.account_id AS shopper_id, o.order_id AS order_id, o.status AS status,
               o.fulfillment AS fulfillment, o.total_minor AS total_minor,
               collect({id: p.product_id, quantity: line.quantity, price: line.unit_price_minor}) AS items
        """
        with self.connections.graph_session() as session:
            row = session.run(Query(query, timeout=5), order_id=order_id, namespace=namespace).single()
        if not row:
            return Graph(root_id=order_id, nodes=[], edges=[])
        shopper = row["shopper_id"]
        nodes = [
            GraphNode(id=shopper, type="Customer", label=shopper, properties={"demo": True}),
            GraphNode(id=order_id, type="Order", label=order_id, properties={
                "demo": True, "status": row["status"], "fulfillment": row["fulfillment"], "total_mad": row["total_minor"] / 100,
            }),
        ]
        edges = [GraphEdge(id=f"{order_id}:placed", source=shopper, target=order_id, type="PLACED", properties={})]
        ledger = ShopLedger(self.connections)
        orders = ledger.order(order_id)
        names = {line["product_id"]: line["name"] for line in orders["items"]}
        for item in row["items"]:
            identifier = item["id"]
            nodes.append(GraphNode(id=identifier, type="Product", label=names[identifier], properties={"demo": True}))
            edges.append(GraphEdge(
                id=f"{order_id}:{identifier}", source=order_id, target=identifier, type="CONTAINS",
                properties={"quantity": item["quantity"], "unit_price_mad": item["price"] / 100},
            ))
        return Graph(root_id=order_id, nodes=nodes, edges=edges)
