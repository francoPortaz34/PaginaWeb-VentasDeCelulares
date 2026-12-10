import asyncio
import contextlib
from collections.abc import AsyncIterator

import httpx
from fastapi import FastAPI

from app.admin import router as admin
from app.api import health
from app.auth import router as auth
from app.auth.supabase_admin import SupabaseAdmin
from app.auth.tokens import TokenVerifier, jwks_resolver
from app.config import Settings, get_settings
from app.customers import router as customers
from app.db import create_pool
from app.devices import router as devices
from app.exchange_rates import router as exchange_rates
from app.exchange_rates.argentina_datos import ArgentinaDatosClient
from app.exchange_rates.bcra import BcraClient
from app.exchange_rates.scheduler import run_periodic_sync
from app.expenses import router as expenses
from app.exports import router as exports
from app.frontend import mount_frontend
from app.profits import router as profits
from app.sales import router as sales
from app.subscriptions import router as subscriptions
from app.suppliers import router as suppliers


def build_lifespan(settings: Settings):
    @contextlib.asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        if not settings.database_url:
            raise RuntimeError("Falta DATABASE_URL")

        with create_pool(settings.database_url) as pool, httpx.Client(timeout=20) as http:
            app.state.pool = pool
            if settings.supabase_url and settings.supabase_secret_key:
                app.state.supabase_admin = SupabaseAdmin(
                    settings.supabase_url, settings.supabase_secret_key, http
                )
            sync = asyncio.create_task(
                run_periodic_sync(
                    pool,
                    BcraClient(http),
                    ArgentinaDatosClient(http),
                    settings.exchange_rate_sync_hours,
                )
            )
            try:
                yield
            finally:
                sync.cancel()

    return lifespan


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(title=settings.app_name, lifespan=build_lifespan(settings))
    app.state.settings = settings
    # Sin Supabase configurado no hay forma de autenticarse: la API responde 401.
    app.state.token_verifier = (
        TokenVerifier(settings.supabase_url, jwks_resolver(settings.supabase_url))
        if settings.supabase_url
        else None
    )
    app.state.supabase_admin = None

    app.include_router(health.router, prefix="/api")
    app.include_router(auth.router, prefix="/api")
    app.include_router(admin.router, prefix="/api")
    app.include_router(exchange_rates.router, prefix="/api")
    app.include_router(devices.router, prefix="/api")
    app.include_router(customers.router, prefix="/api")
    app.include_router(sales.router, prefix="/api")
    app.include_router(expenses.router, prefix="/api")
    app.include_router(suppliers.router, prefix="/api")
    app.include_router(profits.router, prefix="/api")
    app.include_router(subscriptions.router, prefix="/api")
    app.include_router(exports.router, prefix="/api")

    # En desarrollo el frontend lo sirve Vite; solo se monta si existe el build.
    if (settings.frontend_dist / "index.html").is_file():
        mount_frontend(app, settings.frontend_dist)

    return app


app = create_app()
