from fastapi import FastAPI

from app.api import health
from app.config import get_settings
from app.frontend import mount_frontend


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title=settings.app_name)
    app.include_router(health.router, prefix="/api")

    # En desarrollo el frontend lo sirve Vite; solo se monta si existe el build.
    if (settings.frontend_dist / "index.html").is_file():
        mount_frontend(app, settings.frontend_dist)

    return app


app = create_app()
