import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from neo4j.exceptions import DriverError, Neo4jError
from pymongo.errors import PyMongoError

from backend.api import catalog, commerce, graph, system
from backend.config.settings import Settings
from backend.repositories.connections import DatabaseUnavailable, connect
from backend.shop import routes as shop_routes
from backend.shop.auth import administrator
from backend.shop.projection import Projection

logger = logging.getLogger(__name__)


async def retry_projections(projection: Projection, stop: asyncio.Event) -> None:
    while not stop.is_set():
        try:
            await asyncio.to_thread(projection.process_pending)
        except (DatabaseUnavailable, DriverError, Neo4jError, PyMongoError) as error:
            logger.debug("Demo projection unavailable (%s)", type(error).__name__)
        with suppress(TimeoutError):
            await asyncio.wait_for(stop.wait(), timeout=5)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        with connect(settings) as databases:
            app.state.connections = databases
            app.state.projection = Projection(databases)
            stop = asyncio.Event()
            worker = asyncio.create_task(retry_projections(app.state.projection, stop))
            try:
                yield
            finally:
                stop.set()
                await worker

    app = FastAPI(
        title="SmartCommerce API",
        version="2.0.0",
        description="Simulated commerce, graph recommendations and reproducible academic experiments.",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware, allow_origins=list(settings.cors_origins), allow_credentials=True,
        allow_methods=["GET", "OPTIONS", "POST", "PUT", "PATCH"],
        allow_headers=["Accept", "Content-Type", "X-SmartCommerce-Action"],
    )

    @app.exception_handler(RequestValidationError)
    async def invalid_input(_: Request, error: RequestValidationError) -> JSONResponse:
        details = [{key: problem[key] for key in ("type", "loc", "msg")} for problem in error.errors()]
        return JSONResponse(status_code=422, content={"detail": details})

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

    for router in (catalog.router, commerce.router, graph.router):
        app.include_router(router, prefix="/api", dependencies=[Depends(administrator)])
    for router in (system.router, shop_routes.sessions, shop_routes.store, shop_routes.admin):
        app.include_router(router, prefix="/api")
    return app


app = create_app()
