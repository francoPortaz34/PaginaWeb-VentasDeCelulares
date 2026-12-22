from datetime import date, timedelta

import psycopg
import pytest

from app.subscriptions.billing import billing, first_due_date, today_in_argentina
from tests.test_auth import ADMIN, auth, client, owner  # noqa: F401 - fixtures
from tests.test_row_level_security import as_api

# Estado de pago -------------------------------------------------------------------


@pytest.mark.parametrize(
    ("due", "today", "state"),
    [
        (date(2026, 12, 22), date(2026, 12, 16), "paid"),
        (date(2026, 12, 22), date(2026, 12, 17), "due"),
        (date(2026, 12, 22), date(2026, 12, 22), "due"),
        (date(2026, 12, 22), date(2026, 12, 23), "overdue"),
    ],
    ids=["faltan-6-dias", "faltan-5-dias", "dia-del-vencimiento", "dia-siguiente"],
)
def test_billing_state(due, today, state):
    assert billing(due, False, today).state == state


def test_billing_tells_the_due_date_and_whether_it_is_a_trial():
    result = billing(date(2026, 12, 29), True, date(2026, 12, 22))

    assert (result.due_date, result.trial) == (date(2026, 12, 29), True)


def test_trial_lasts_a_week():
    assert first_due_date(date(2026, 12, 28)) == date(2027, 1, 4)


# Mi cuenta ---------------------------------------------------------------------------


def set_due_date(db, business, value):
    db.execute("UPDATE businesses SET next_due_on = %s WHERE id = %s", (value, business))


def test_account_shows_fee_due_date_and_how_to_pay(client, db, owner):  # noqa: F811
    db.execute("UPDATE businesses SET monthly_fee = 25000 WHERE id = %s", (owner["business"],))
    db.execute("UPDATE payment_settings SET alias = 'mi.alias.mp', whatsapp = '5491112345678'")
    due = today_in_argentina() + timedelta(days=20)
    set_due_date(db, owner["business"], due)

    account = client.get("/api/account", headers=auth(owner["token"])).json()

    assert account["business_name"] == "Celulares Centro"
    assert account["monthly_fee"] == "25000.00"
    assert account["billing"] == {"state": "paid", "due_date": due.isoformat(), "trial": True}
    assert account["payment_settings"]["alias"] == "mi.alias.mp"
    assert account["payments"] == []


def test_suspended_business_only_sees_its_account(client, db, owner):  # noqa: F811
    db.execute("UPDATE businesses SET status = 'suspended' WHERE id = %s", (owner["business"],))

    assert client.get("/api/account", headers=auth(owner["token"])).status_code == 200
    assert client.get("/api/devices", headers=auth(owner["token"])).status_code == 403


def test_me_includes_the_billing_state(client, db, owner):  # noqa: F811
    set_due_date(db, owner["business"], date(2020, 1, 31))

    me = client.get("/api/me", headers=auth(owner["token"])).json()

    assert me["business"]["billing"]["state"] == "overdue"


def test_owner_renames_the_business(client, owner):  # noqa: F811
    response = client.put(
        "/api/account/name", headers=auth(owner["token"]), json={"name": "  iPhone Store  "}
    )

    assert response.json() == {"name": "iPhone Store"}
    account = client.get("/api/account", headers=auth(owner["token"])).json()
    assert account["business_name"] == "iPhone Store"


def test_business_name_is_required(client, owner):  # noqa: F811
    response = client.put("/api/account/name", headers=auth(owner["token"]), json={"name": "  "})

    assert response.status_code == 422


def test_renaming_only_touches_the_own_business_name(db, owner):  # noqa: F811
    """La función no deja cambiar otro negocio ni nada más que el nombre."""
    from tests.test_schema import create_business

    other = create_business(db, "Otro")
    as_api(db, business_id=owner["business"], user_id=owner["user_id"])

    db.execute("SELECT rename_current_business('Nuevo')")

    db.execute("RESET ROLE")
    names = dict(db.execute("SELECT id, name FROM businesses").fetchall())
    assert names[owner["business"]] == "Nuevo"
    assert names[other] == "Otro"


# Administración ----------------------------------------------------------------------


def payments_url(owner):  # noqa: F811
    return f"/api/admin/businesses/{owner['business']}/payments"


def test_new_business_starts_with_a_week_of_trial(client):  # noqa: F811
    from tests.test_auth import NEW_BUSINESS

    created = client.post("/api/admin/businesses", headers=ADMIN, json=NEW_BUSINESS).json()

    assert created["next_due_on"] == first_due_date(today_in_argentina()).isoformat()
    assert created["billing"]["trial"] is True


def test_admin_chooses_when_the_trial_ends(client):  # noqa: F811
    from tests.test_auth import NEW_BUSINESS

    data = {**NEW_BUSINESS, "first_due_on": "2027-01-15"}
    created = client.post("/api/admin/businesses", headers=ADMIN, json=data).json()

    assert created["next_due_on"] == "2027-01-15"


PAYMENT = {"amount": "25000", "currency": "ARS"}


def test_payment_moves_the_due_date_a_month_and_ends_the_trial(client, db, owner):  # noqa: F811
    set_due_date(db, owner["business"], date(2026, 12, 22))

    response = client.post(
        payments_url(owner), headers=ADMIN, json={**PAYMENT, "paid_on": "2026-12-21"}
    )

    assert response.status_code == 201
    business = response.json()
    assert (business["next_due_on"], business["in_trial"]) == ("2027-01-22", False)
    payments = client.get("/api/account", headers=auth(owner["token"])).json()["payments"]
    assert [(p["covers_from"], p["amount"]) for p in payments] == [("2026-12-22", "25000.00")]


def test_due_date_on_the_31st_falls_on_the_last_day_of_a_short_month(client, db, owner):  # noqa: F811
    set_due_date(db, owner["business"], date(2027, 1, 31))

    business = client.post(payments_url(owner), headers=ADMIN, json=PAYMENT).json()

    assert business["next_due_on"] == "2027-02-28"


def test_two_payments_cover_two_months(client, db, owner):  # noqa: F811
    set_due_date(db, owner["business"], date(2026, 11, 10))

    client.post(payments_url(owner), headers=ADMIN, json=PAYMENT)
    business = client.post(payments_url(owner), headers=ADMIN, json=PAYMENT).json()

    assert business["next_due_on"] == "2027-01-10"


def test_admin_changes_the_due_date(client, owner):  # noqa: F811
    response = client.put(
        f"/api/admin/businesses/{owner['business']}/due-date",
        headers=ADMIN,
        json={"next_due_on": "2027-02-03"},
    )

    assert response.json()["next_due_on"] == "2027-02-03"


def test_payment_reactivates_a_suspended_business(client, db, owner):  # noqa: F811
    db.execute("UPDATE businesses SET status = 'suspended' WHERE id = %s", (owner["business"],))

    business = client.post(payments_url(owner), headers=ADMIN, json=PAYMENT).json()

    assert business["status"] == "active"
    assert client.get("/api/devices", headers=auth(owner["token"])).status_code == 200


def test_admin_sets_the_monthly_fee(client, owner):  # noqa: F811
    response = client.put(
        f"/api/admin/businesses/{owner['business']}/fee",
        headers=ADMIN,
        json={"monthly_fee": "30000", "fee_currency": "ARS"},
    )

    assert response.json()["monthly_fee"] == "30000.00"


def test_admin_updates_payment_settings(client):  # noqa: F811
    data = {
        "alias": "mi.alias.mp",
        "cbu": "",
        "holder": " Juan Pérez ",
        "whatsapp": "5491112345678",
    }

    saved = client.put("/api/admin/payment-settings", headers=ADMIN, json=data).json()

    assert saved == {
        "alias": "mi.alias.mp",
        "cbu": None,
        "holder": "Juan Pérez",
        "whatsapp": "5491112345678",
    }


@pytest.mark.parametrize(
    "data", [{"cbu": "123"}, {"whatsapp": "+54 11 1234"}, {"alias": "a b"}], ids=str
)
def test_payment_settings_are_validated(client, data):  # noqa: F811
    response = client.put("/api/admin/payment-settings", headers=ADMIN, json=data)

    assert response.status_code == 422


def test_owners_cannot_use_admin_payment_endpoints(client, owner):  # noqa: F811
    headers = auth(owner["token"])

    assert client.get(payments_url(owner), headers=headers).status_code == 403
    assert client.put("/api/admin/payment-settings", headers=headers, json={}).status_code == 403
    due_date_url = f"/api/admin/businesses/{owner['business']}/due-date"
    response = client.put(due_date_url, headers=headers, json={"next_due_on": "2030-01-01"})
    assert response.status_code == 403


def test_owner_cannot_register_payments_or_change_settings_directly(db, owner):  # noqa: F811
    """Aunque la API tuviera un error, sin la marca de admin la base lo impide."""
    as_api(db, business_id=owner["business"], user_id=owner["user_id"])

    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        db.execute(
            "INSERT INTO subscription_payments"
            " (business_id, paid_on, amount, currency, covers_from)"
            " VALUES (%s, current_date, 1, 'ARS', '2026-12-01')",
            (owner["business"],),
        )
    updated = db.execute("UPDATE payment_settings SET alias = 'robado' RETURNING id").fetchall()
    assert updated == []


# Migración 0016 ----------------------------------------------------------------------


def test_existing_businesses_keep_their_due_date(empty_database_url, tmp_path):
    """Antes vencían el 5 del mes siguiente al último mes pago: ese sigue siendo su
    vencimiento, y los que ya pagaron alguna vez no quedan en prueba."""
    import shutil

    from app.migrate import MIGRATIONS_DIR, migrate

    files = sorted(MIGRATIONS_DIR.glob("*.sql"))
    new = next(file for file in files if file.stem.startswith("0016"))
    for file in files:
        if file.stem < new.stem:
            shutil.copy(file, tmp_path)
    migrate(empty_database_url, tmp_path)

    with psycopg.connect(empty_database_url, autocommit=True) as conn:
        paid, trial = (
            conn.execute(
                "INSERT INTO businesses (name, paid_through)"
                " VALUES (%s, '2026-12-31') RETURNING id",
                (name,),
            ).fetchone()[0]
            for name in ("Pagó", "Prueba")
        )
        conn.execute(
            "INSERT INTO subscription_payments (business_id, paid_on, amount, currency, month)"
            " VALUES (%s, '2026-12-02', 25000, 'ARS', '2026-12-01')",
            (paid,),
        )

        shutil.copy(new, tmp_path)
        migrate(empty_database_url, tmp_path)

        rows = dict(
            (row[0], row[1:])
            for row in conn.execute("SELECT id, next_due_on, in_trial FROM businesses")
        )
        assert rows == {paid: (date(2027, 1, 5), False), trial: (date(2027, 1, 5), True)}
        covers = conn.execute("SELECT covers_from FROM subscription_payments").fetchone()[0]
        assert covers == date(2026, 12, 1)
