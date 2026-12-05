from datetime import date

import psycopg
import pytest

from app.subscriptions.billing import billing, month_end, today_in_argentina
from tests.test_auth import ADMIN, auth, client, owner  # noqa: F401 - fixtures
from tests.test_row_level_security import as_api

# Estado de pago -------------------------------------------------------------------


@pytest.mark.parametrize(
    ("paid_through", "today", "state"),
    [
        (date(2026, 12, 31), date(2026, 12, 20), "paid"),
        (date(2026, 11, 30), date(2026, 12, 1), "due"),
        (date(2026, 11, 30), date(2026, 12, 5), "due"),
        (date(2026, 11, 30), date(2026, 12, 6), "overdue"),
        (date(2026, 10, 31), date(2026, 12, 2), "overdue"),
        (None, date(2026, 12, 3), "due"),
    ],
    ids=["mes-pago", "dia-1", "dia-5", "dia-6", "debe-meses-anteriores", "sin-pagos"],
)
def test_billing_state(paid_through, today, state):
    assert billing(paid_through, today).state == state


def test_billing_points_to_the_first_unpaid_month():
    result = billing(date(2026, 12, 31), date(2026, 12, 20))

    assert (result.next_month, result.due_date) == (date(2027, 1, 1), date(2027, 1, 5))


@pytest.mark.parametrize(
    ("day", "end"),
    [(date(2026, 2, 10), date(2026, 2, 28)), (date(2028, 2, 1), date(2028, 2, 29))],
)
def test_month_end(day, end):
    assert month_end(day) == end


# Mi cuenta ---------------------------------------------------------------------------


def set_paid_through(db, business, value):
    db.execute("UPDATE businesses SET paid_through = %s WHERE id = %s", (value, business))


def test_account_shows_fee_due_date_and_how_to_pay(client, db, owner):  # noqa: F811
    db.execute("UPDATE businesses SET monthly_fee = 25000 WHERE id = %s", (owner["business"],))
    db.execute("UPDATE payment_settings SET alias = 'mi.alias.mp', whatsapp = '5491112345678'")
    set_paid_through(db, owner["business"], month_end(today_in_argentina()))

    account = client.get("/api/account", headers=auth(owner["token"])).json()

    assert account["business_name"] == "Celulares Centro"
    assert account["monthly_fee"] == "25000.00"
    assert account["billing"]["state"] == "paid"
    assert account["payment_settings"]["alias"] == "mi.alias.mp"
    assert account["payments"] == []


def test_suspended_business_only_sees_its_account(client, db, owner):  # noqa: F811
    db.execute("UPDATE businesses SET status = 'suspended' WHERE id = %s", (owner["business"],))

    assert client.get("/api/account", headers=auth(owner["token"])).status_code == 200
    assert client.get("/api/devices", headers=auth(owner["token"])).status_code == 403


def test_me_includes_the_billing_state(client, db, owner):  # noqa: F811
    set_paid_through(db, owner["business"], date(2020, 1, 31))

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


def test_new_business_starts_with_the_current_month_paid(client):  # noqa: F811
    from tests.test_auth import NEW_BUSINESS

    created = client.post("/api/admin/businesses", headers=ADMIN, json=NEW_BUSINESS).json()

    assert created["paid_through"] == month_end(today_in_argentina()).isoformat()
    assert created["billing"]["state"] == "paid"


def test_admin_registers_a_payment(client, db, owner):  # noqa: F811
    set_paid_through(db, owner["business"], date(2026, 11, 30))

    response = client.post(
        payments_url(owner),
        headers=ADMIN,
        json={"amount": "25000", "currency": "ARS", "month": "2026-12-17", "paid_on": "2026-12-03"},
    )

    assert response.status_code == 201
    assert response.json()["paid_through"] == "2026-12-31"
    payments = client.get("/api/account", headers=auth(owner["token"])).json()["payments"]
    assert [(p["month"], p["amount"]) for p in payments] == [("2026-12-01", "25000.00")]


def test_paying_an_old_month_does_not_move_the_due_date_back(client, db, owner):  # noqa: F811
    set_paid_through(db, owner["business"], date(2027, 2, 28))

    response = client.post(
        payments_url(owner),
        headers=ADMIN,
        json={"amount": "25000", "currency": "ARS", "month": "2026-12-01"},
    )

    assert response.json()["paid_through"] == "2027-02-28"


def test_payment_reactivates_a_suspended_business(client, db, owner):  # noqa: F811
    db.execute("UPDATE businesses SET status = 'suspended' WHERE id = %s", (owner["business"],))

    business = client.post(
        payments_url(owner),
        headers=ADMIN,
        json={"amount": "25000", "currency": "ARS", "month": today_in_argentina().isoformat()},
    ).json()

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


def test_owner_cannot_register_payments_or_change_settings_directly(db, owner):  # noqa: F811
    """Aunque la API tuviera un error, sin la marca de admin la base lo impide."""
    as_api(db, business_id=owner["business"], user_id=owner["user_id"])

    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        db.execute(
            "INSERT INTO subscription_payments (business_id, paid_on, amount, currency, month)"
            " VALUES (%s, current_date, 1, 'ARS', '2026-12-01')",
            (owner["business"],),
        )
    updated = db.execute("UPDATE payment_settings SET alias = 'robado' RETURNING id").fetchall()
    assert updated == []
