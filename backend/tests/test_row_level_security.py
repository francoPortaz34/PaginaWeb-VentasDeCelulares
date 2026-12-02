import uuid

import psycopg
import pytest

from tests.test_schema import create_business, create_customer, create_device


def as_api(db, *, business_id=None, user_id=None):
    """Pasa a actuar como la API: rol app_api y negocio/usuario fijados."""
    db.execute("SET ROLE app_api")
    db.execute("SELECT set_config('app.business_id', %s, false)", (str(business_id or ""),))
    db.execute("SELECT set_config('app.user_id', %s, false)", (str(user_id or ""),))


def count(db, table):
    return db.execute(f"SELECT count(*) FROM {table}").fetchone()[0]  # noqa: S608


@pytest.fixture
def two_businesses(db):
    mine, other = create_business(db, "Mío"), create_business(db, "Otro")
    for business in (mine, other):
        create_device(db, business)
        create_customer(db, business)
    return mine, other


@pytest.mark.parametrize("table", ["devices", "customers"])
def test_only_sees_rows_of_its_business(db, two_businesses, table):
    mine, _ = two_businesses
    as_api(db, business_id=mine)

    rows = db.execute(f"SELECT business_id FROM {table}").fetchall()  # noqa: S608

    assert rows == [(mine,)]


def test_without_business_sees_nothing(db, two_businesses):
    as_api(db)

    assert count(db, "devices") == 0
    assert count(db, "businesses") == 0


def test_cannot_insert_into_another_business(db, two_businesses):
    mine, other = two_businesses
    as_api(db, business_id=mine)

    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        create_customer(db, other)


def test_cannot_move_a_row_to_another_business(db, two_businesses):
    mine, other = two_businesses
    as_api(db, business_id=mine)

    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        db.execute("UPDATE customers SET business_id = %s", (other,))


def test_cannot_delete_rows(db, two_businesses):
    mine, _ = two_businesses
    as_api(db, business_id=mine)

    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        db.execute("DELETE FROM devices")


def test_finds_own_membership_by_user_id(db, two_businesses):
    mine, other = two_businesses
    user = uuid.uuid4()
    db.execute(
        "INSERT INTO members (user_id, business_id, display_name) VALUES (%s, %s, 'Franco')",
        (user, mine),
    )
    db.execute(
        "INSERT INTO members (user_id, business_id, display_name) VALUES (%s, %s, 'Otro')",
        (uuid.uuid4(), other),
    )
    as_api(db, user_id=user)

    assert db.execute("SELECT business_id FROM members").fetchall() == [(mine,)]


def test_cannot_read_migrations_table(db):
    as_api(db)

    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        count(db, "schema_migrations")
