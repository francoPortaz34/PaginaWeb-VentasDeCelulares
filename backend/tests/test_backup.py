"""El rol de backup (migración 0013) ve todo y no puede modificar nada."""

import psycopg
import pytest

from tests.test_schema import create_business, create_device


def as_backup(db):
    db.execute("SET ROLE app_backup")
    db.execute("SET row_security = on")


def test_every_table_with_rls_has_a_backup_policy(db):
    """Si se agrega una tabla nueva sin la política, el backup la saltearía."""
    missing = db.execute(
        """
        SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity
          AND NOT EXISTS (
              SELECT 1 FROM pg_policies p
              WHERE p.schemaname = 'public' AND p.tablename = c.relname
                AND p.policyname = 'backup_read'
          )
        """
    ).fetchall()

    assert missing == []


def test_backup_reads_every_business(db):
    for name, imei in (("Uno", "356938035643809"), ("Dos", "353918104588765")):
        create_device(db, create_business(db, name), imei)
    as_backup(db)

    assert db.execute("SELECT count(*) FROM businesses").fetchone()[0] == 2
    assert db.execute("SELECT count(*) FROM devices").fetchone()[0] == 2
    assert db.execute("SELECT count(*) FROM schema_migrations").fetchone()[0] > 0


@pytest.mark.parametrize(
    "sql",
    [
        "INSERT INTO businesses (name) VALUES ('intruso')",
        "UPDATE businesses SET name = 'otro'",
        "DELETE FROM devices",
    ],
    ids=["insert", "update", "delete"],
)
def test_backup_cannot_modify_anything(db, sql):
    create_business(db, "Uno")
    as_backup(db)

    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        db.execute(sql)
