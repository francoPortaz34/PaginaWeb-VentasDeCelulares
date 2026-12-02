from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Configuración leída de variables de entorno (o de un .env local)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Gestión de Celulares"
    environment: str = "development"
    frontend_dist: Path = BACKEND_DIR.parent / "frontend" / "dist"
    migrations_database_url: str | None = None
    database_url: str | None = None
    exchange_rate_sync_hours: float = 6


@lru_cache
def get_settings() -> Settings:
    return Settings()
