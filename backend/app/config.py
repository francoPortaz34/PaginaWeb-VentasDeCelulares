from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Configuración leída de variables de entorno (o de un .env local)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Gestión de Celulares"
    environment: str = "production"
    frontend_dist: Path = BACKEND_DIR.parent / "frontend" / "dist"
    migrations_database_url: str | None = None
    database_url: str | None = None
    exchange_rate_sync_hours: float = 6

    # Supabase Auth: valida los tokens e invita usuarios desde el panel de administración.
    supabase_url: str | None = None
    supabase_secret_key: str | None = None
    # Dirección pública de la app, a la que vuelven los enlaces de los correos.
    app_url: str = "http://localhost:5173"
    # Correos de los administradores, separados por coma.
    admin_emails: str = ""

    @property
    def is_development(self) -> bool:
        return self.environment == "development"

    def is_admin(self, email: str) -> bool:
        admins = {e.strip().lower() for e in self.admin_emails.split(",") if e.strip()}
        return email.lower() in admins


@lru_cache
def get_settings() -> Settings:
    return Settings()
