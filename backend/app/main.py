import asyncio
import contextlib
from collections.abc import AsyncIterator

import httpx
from fastapi import FastAPI

from app.api import health
from app.config import Settings, get_settings
from app.customers import router as customers
from app.db import create_pool
from app.devices import router as devices
from app.exchange_rates import router as exchange_rates
from app.exchange_rates.bcra import BcraClient
from app.exchange_rates.scheduler import run_periodic_sync
from app.frontend import mount_frontend
from app.sales import router as sales


def build_lifespan(settings: Settings):
    @contextlib.asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        if not settings.database_url:
            raise RuntimeError("Falta DATABASE_URL")

        with create_pool(settings.database_url) as pool, httpx.Client(timeout=20) as http:
            app.state.pool = pool
            sync = asyncio.create_task(
                run_periodic_sync(pool, BcraClient(http), settings.exchange_rate_sync_hours)
            )
            try:
                yield
            finally:
                sync.cancel()

    return lifespan


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(title=settings.app_name, lifespan=build_lifespan(settings))
    app.include_router(health.router, prefix="/api")
    app.include_router(exchange_rates.router, prefix="/api")
    app.include_router(devices.router, prefix="/api")
    app.include_router(customers.router, prefix="/api")
    app.include_router(sales.router, prefix="/api")

    # En desarrollo el frontend lo sirve Vite; solo se monta si existe el build.
    if (settings.frontend_dist / "index.html").is_file():
        mount_frontend(app, settings.frontend_dist)

    return app


app = create_app()
