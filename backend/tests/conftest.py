import uuid

import psycopg
import pytest
from psycopg.conninfo import make_conninfo

from app.config import get_settings


@pytest.fixture
def empty_database_url():
    """Crea una base vacía y descartable en el Postgres de desarrollo."""
    admin_url = get_settings().migrations_database_url
    if not admin_url:
        pytest.skip("MIGRATIONS_DATABASE_URL no configurada")

    name = f"test_{uuid.uuid4().hex[:12]}"
    try:
        admin = psycopg.connect(admin_url, autocommit=True)
    except psycopg.OperationalError:
        pytest.skip("Postgres de desarrollo no disponible (docker compose up -d)")

    with admin:
        admin.execute(f'CREATE DATABASE "{name}"')
        try:
            yield make_conninfo(admin_url, dbname=name)
        finally:
            admin.execute(f'DROP DATABASE "{name}" WITH (FORCE)')


@pytest.fixture
def db(empty_database_url):
    """Conexión a una base temporal con todas las migraciones aplicadas."""
    from app.migrate import migrate

    migrate(empty_database_url)
    with psycopg.connect(empty_database_url, autocommit=True) as conn:
        yield conn
