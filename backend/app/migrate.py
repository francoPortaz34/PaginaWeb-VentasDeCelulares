"""Aplica en orden los archivos .sql de migrations/ que todavía no se aplicaron.

Uso: uv run python -m app.migrate
"""

from pathlib import Path

import psycopg

from app.config import BACKEND_DIR, get_settings

MIGRATIONS_DIR = BACKEND_DIR / "migrations"


def pending_migrations(conn: psycopg.Connection, directory: Path) -> list[Path]:
    applied = {row[0] for row in conn.execute("SELECT version FROM schema_migrations")}
    return [f for f in sorted(directory.glob("*.sql")) if f.stem not in applied]


def migrate(database_url: str, directory: Path = MIGRATIONS_DIR) -> list[str]:
    """Cada migración corre en su propia transacción: o se aplica entera o no se aplica."""
    applied: list[str] = []
    with psycopg.connect(database_url, autocommit=True) as conn:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS schema_migrations ("
            " version text PRIMARY KEY,"
            " applied_at timestamptz NOT NULL DEFAULT now())"
        )
        for file in pending_migrations(conn, directory):
            with conn.transaction():
                conn.execute(file.read_text(encoding="utf-8"))
                conn.execute("INSERT INTO schema_migrations (version) VALUES (%s)", (file.stem,))
            applied.append(file.stem)
    return applied


if __name__ == "__main__":
    url = get_settings().migrations_database_url
    if not url:
        raise SystemExit("Falta MIGRATIONS_DATABASE_URL")
    for version in migrate(url) or ["(nada pendiente)"]:
        print(version)
