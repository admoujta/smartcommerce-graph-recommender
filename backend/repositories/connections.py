import logging
from collections.abc import Iterator
from contextlib import ExitStack, contextmanager
from dataclasses import dataclass
from typing import Any

from neo4j import Driver, GraphDatabase, READ_ACCESS, WRITE_ACCESS, Session
from neo4j.exceptions import DriverError
from pymongo import MongoClient
from pymongo.database import Database
from pymongo.errors import PyMongoError

from backend.config.settings import Settings

logger = logging.getLogger(__name__)


class DatabaseUnavailable(Exception):
    def __init__(self, database: str):
        self.database = database


@dataclass
class Connections:
    mongo: MongoClient[dict[str, Any]] | None
    neo4j: Driver | None
    settings: Settings

    @property
    def documents(self) -> Database[dict[str, Any]]:
        if self.mongo is None:
            raise DatabaseUnavailable("MongoDB")
        return self.mongo[self.settings.mongo_database]

    @property
    def shop_documents(self) -> Database[dict[str, Any]]:
        if self.mongo is None:
            raise DatabaseUnavailable("MongoDB")
        name = self.settings.shop_database or f"{self.settings.mongo_database}_demo"
        if name == self.settings.mongo_database:
            raise RuntimeError("The storefront database must differ from the academic database")
        return self.mongo[name]

    def graph_session(self, *, write: bool = False) -> Session:
        if self.neo4j is None:
            raise DatabaseUnavailable("Neo4j")
        return self.neo4j.session(database=self.settings.neo4j_database, default_access_mode=WRITE_ACCESS if write else READ_ACCESS)


@contextmanager
def connect(settings: Settings) -> Iterator[Connections]:
    with ExitStack() as stack:
        mongo = None
        neo4j = None
        if settings.mongo_uri:
            try:
                mongo = stack.enter_context(
                    MongoClient(
                        settings.mongo_uri,
                        serverSelectionTimeoutMS=3000,
                        timeoutMS=8000,
                        tz_aware=True,
                    )
                )
            except (PyMongoError, ValueError) as error:
                logger.warning("MongoDB client could not initialize (%s)", type(error).__name__)
        if settings.neo4j_uri and settings.neo4j_password:
            try:
                neo4j = stack.enter_context(
                    GraphDatabase.driver(
                        settings.neo4j_uri,
                        auth=(settings.neo4j_user, settings.neo4j_password),
                        connection_timeout=3,
                        connection_acquisition_timeout=5,
                        max_transaction_retry_time=3,
                    )
                )
            except (DriverError, ValueError) as error:
                logger.warning("Neo4j client could not initialize (%s)", type(error).__name__)
        yield Connections(mongo, neo4j, settings)
