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


@pytest.fixture
def business(db):
    from tests.test_schema import create_business

    return create_business(db, "Mío")


@pytest.fixture
def api(db, business, tmp_path):
    """API actuando como el negocio `business`, con el rol sujeto a RLS."""
    from fastapi.testclient import TestClient

    from app.config import Settings
    from app.main import create_app
    from app.tenancy import get_current_business_id, get_tenant_connection
    from tests.test_row_level_security import as_api

    as_api(db, business_id=business)
    app = create_app(Settings(frontend_dist=tmp_path))
    app.dependency_overrides[get_current_business_id] = lambda: business
    app.dependency_overrides[get_tenant_connection] = lambda: db
    return TestClient(app)
