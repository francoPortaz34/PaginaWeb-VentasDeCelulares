from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuración leída de variables de entorno (o de un .env local)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Gestión de Celulares"
    environment: str = "development"


@lru_cache
def get_settings() -> Settings:
    return Settings()
