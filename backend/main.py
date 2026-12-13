import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from neo4j.exceptions import DriverError, Neo4jError
from pymongo.errors import PyMongoError

from backend.api import catalog, commerce, graph, system
from backend.config.settings import Settings
from backend.repositories.connections import DatabaseUnavailable, connect

logger = logging.getLogger(__name__)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        with connect(settings) as databases:
            app.state.connections = databases
            yield

    app = FastAPI(
        title="SmartCommerce API",
        version="1.0.0",
        description="Read-only commerce analytics, graph exploration and explainable recommendations on synthetic data.",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware, allow_origins=list(settings.cors_origins),
        allow_methods=["GET", "OPTIONS"], allow_headers=["Accept", "Content-Type"],
    )

    @app.exception_handler(DatabaseUnavailable)
    @app.exception_handler(PyMongoError)
    @app.exception_handler(DriverError)
    @app.exception_handler(Neo4jError)
    async def database_error(request: Request, error: Exception) -> JSONResponse:
        if isinstance(error, DatabaseUnavailable):
            name = error.database
        else:
            name = "MongoDB" if isinstance(error, PyMongoError) else "Neo4j"
        route = request.scope.get("route")
        logger.warning("%s request failed (%s) at %s", name, type(error).__name__, getattr(route, "path", "unknown"))
        return JSONResponse(status_code=503, content={"detail": f"{name} could not complete the request"})

    for router in (catalog.router, commerce.router, graph.router, system.router):
        app.include_router(router, prefix="/api")
    return app


app = create_app()
