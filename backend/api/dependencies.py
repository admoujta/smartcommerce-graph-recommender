from typing import Annotated

from fastapi import Depends, Request

from backend.repositories.connections import Connections
from backend.repositories.mongo import MongoRepository


def connections(request: Request) -> Connections:
    return request.app.state.connections


Databases = Annotated[Connections, Depends(connections)]


def mongo_repository(databases: Databases) -> MongoRepository:
    return MongoRepository(databases.documents)


Documents = Annotated[MongoRepository, Depends(mongo_repository)]
