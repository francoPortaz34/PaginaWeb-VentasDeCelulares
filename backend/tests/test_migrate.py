import psycopg
import pytest

from app.migrate import migrate


def test_applies_pending_migrations_once(empty_database_url, tmp_path):
    (tmp_path / "0001_a.sql").write_text("CREATE TABLE a (id int);")
    (tmp_path / "0002_b.sql").write_text("CREATE TABLE b (id int);")

    assert migrate(empty_database_url, tmp_path) == ["0001_a", "0002_b"]
    assert migrate(empty_database_url, tmp_path) == []


def test_failed_migration_is_rolled_back(empty_database_url, tmp_path):
    (tmp_path / "0001_bad.sql").write_text("CREATE TABLE c (id int); SELECT * FROM missing;")

    with pytest.raises(psycopg.errors.UndefinedTable):
        migrate(empty_database_url, tmp_path)

    with psycopg.connect(empty_database_url) as conn:
        assert conn.execute("SELECT to_regclass('c')").fetchone() == (None,)
        assert conn.execute("SELECT count(*) FROM schema_migrations").fetchone() == (0,)
