"""Initialize the shipped dataset using the existing import and graph scripts."""

import os
import re
from time import monotonic, sleep

from neo4j import GraphDatabase
from neo4j.exceptions import ServiceUnavailable, SessionExpired

from backend.config.settings import ROOT, Settings


def prepare_graph(settings: Settings) -> None:
    if not settings.neo4j_uri or not settings.neo4j_password:
        raise RuntimeError("Neo4j configuration is missing")
    graph_files = ROOT / "database/neo4j"
    constraints = re.sub(r"(?m)^//.*$", "", (graph_files / "constraints.cypher").read_text())
    indexes = re.findall(r"^CREATE RANGE INDEX\b[^;]+", (graph_files / "benchmark.cypher").read_text(), re.MULTILINE)
    with GraphDatabase.driver(
        settings.neo4j_uri, auth=(settings.neo4j_user, settings.neo4j_password), connection_timeout=3,
    ) as driver:
        deadline = monotonic() + 60
        while True:
            try:
                driver.verify_connectivity()
                break
            except (ServiceUnavailable, SessionExpired):
                if monotonic() >= deadline:
                    raise RuntimeError("Neo4j did not become ready") from None
                sleep(2)
        with driver.session(database=settings.neo4j_database) as session:
            for statement in (*constraints.split(";"), *indexes):
                if statement.strip():
                    session.run(statement).consume()
            session.run("CALL db.awaitIndexes(60)").consume()


def main() -> None:
    settings = Settings.from_env()
    if not settings.mongo_uri:
        raise RuntimeError("MongoDB configuration is missing")
    os.environ["MONGO_URI"] = settings.mongo_uri

    # These legacy entry points read their configuration at import time.
    from scripts import import_mongodb, sync_neo4j

    prepare_graph(settings)
    import_mongodb.main()
    sync_neo4j.main()


if __name__ == "__main__":
    main()
