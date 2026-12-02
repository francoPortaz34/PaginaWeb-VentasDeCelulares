from functools import lru_cache
from pathlib import Path
from uuid import UUID

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Configuración leída de variables de entorno (o de un .env local)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Gestión de Celulares"
    # Por defecto producción: lo inseguro (negocio de prueba) hay que activarlo a mano.
    environment: str = "production"
    frontend_dist: Path = BACKEND_DIR.parent / "frontend" / "dist"
    migrations_database_url: str | None = None
    database_url: str | None = None
    exchange_rate_sync_hours: float = 6
    # Negocio fijo mientras no exista el login. Solo se usa en desarrollo.
    dev_business_id: UUID | None = None

    @property
    def is_development(self) -> bool:
        return self.environment == "development"


@lru_cache
def get_settings() -> Settings:
    return Settings()
