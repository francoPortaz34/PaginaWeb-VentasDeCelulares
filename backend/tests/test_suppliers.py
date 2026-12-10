from datetime import date
from decimal import Decimal
from uuid import uuid4

import pytest

from app.exchange_rates import repository as rates
from app.exchange_rates.models import BLUE, DailyRate
from tests.test_row_level_security import as_api, two_businesses  # noqa: F401


@pytest.fixture
def rate(db):
    rates.save_rates(db, BLUE, [DailyRate(date(2026, 12, 1), Decimal("1650"))])


def debt_payload(**overrides):
    return {"incurred_on": "2026-12-02", "amount": "1500", "currency": "USD", **overrides}


def create(api, **overrides):
    payload = {"name": " Importadora Sur ", "phone": "11 5555-0000", **overrides}
    response = api.post("/api/suppliers", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_create_supplier_without_debt(api):
    supplier = create(api, notes=" Entrega los martes ")

    assert supplier["name"] == "Importadora Sur"
    assert supplier["notes"] == "Entrega los martes"
    assert supplier["pending_ars"] == "0"
    assert supplier["pending_usd"] == "0"
    assert supplier["pending_debts"] == 0


def test_create_supplier_with_an_initial_debt(api):
    supplier = create(api, debt=debt_payload(detail="Pedido de 3 iPhone 15"))

    assert supplier["pending_usd"] == "1500.00"
    assert supplier["pending_debts"] == 1
    debts = api.get(f"/api/suppliers/{supplier['id']}/debts").json()
    assert [(d["detail"], d["paid_on"]) for d in debts] == [("Pedido de 3 iPhone 15", None)]


def test_a_pending_debt_is_not_an_expense(api):
    create(api, debt=debt_payload())

    assert api.get("/api/expenses").json() == []


@pytest.mark.parametrize(
    "payload",
    [
        {"name": "  "},
        {"name": "x" * 81},
        {"name": "Sur", "phone": "abc"},
        {"name": "Sur", "debt": debt_payload(amount="0")},
        {"name": "Sur", "debt": debt_payload(currency="EUR")},
    ],
)
def test_rejects_invalid_supplier(api, payload):
    assert api.post("/api/suppliers", json=payload).status_code == 422


def test_list_suppliers_by_name_or_phone_with_totals_per_currency(api):
    sur = create(api, debt=debt_payload())
    api.post(
        f"/api/suppliers/{sur['id']}/debts", json=debt_payload(amount="200000", currency="ARS")
    )
    create(api, name="Celulares Norte", phone="351 444")

    everyone = api.get("/api/suppliers").json()
    by_phone = api.get("/api/suppliers", params={"q": "351"}).json()

    assert [(s["name"], s["pending_ars"], s["pending_usd"]) for s in everyone] == [
        ("Celulares Norte", "0", "0"),
        ("Importadora Sur", "200000.00", "1500.00"),
    ]
    assert [s["name"] for s in by_phone] == ["Celulares Norte"]


def test_update_supplier(api):
    supplier = create(api)

    response = api.put(f"/api/suppliers/{supplier['id']}", json={"name": "Sur SRL", "phone": ""})

    assert response.status_code == 200
    assert (response.json()["name"], response.json()["phone"]) == ("Sur SRL", None)


def test_unknown_supplier_is_404(api):
    assert api.get(f"/api/suppliers/{uuid4()}").status_code == 404
    assert api.post(f"/api/suppliers/{uuid4()}/debts", json=debt_payload()).status_code == 404


def test_remove_supplier_hides_it(api):
    supplier = create(api)

    assert api.post(f"/api/suppliers/{supplier['id']}/remove").status_code == 204
    assert api.get("/api/suppliers").json() == []
    assert api.get(f"/api/suppliers/{supplier['id']}").status_code == 404


def test_cannot_remove_a_supplier_with_pending_debts(api):
    supplier = create(api, debt=debt_payload())

    response = api.post(f"/api/suppliers/{supplier['id']}/remove")

    assert response.status_code == 409
    assert "deudas pendientes" in response.json()["detail"]


def test_add_debt_to_an_existing_supplier(api):
    supplier = create(api, debt=debt_payload())

    response = api.post(f"/api/suppliers/{supplier['id']}/debts", json=debt_payload(amount="500"))

    assert response.status_code == 201
    assert api.get(f"/api/suppliers/{supplier['id']}").json()["pending_usd"] == "2000.00"


def pending_debt(api, supplier):
    return api.get(f"/api/suppliers/{supplier['id']}/debts").json()[0]


def test_pay_debt_registers_an_expense_with_the_rate_of_the_payment_date(api, rate):
    supplier = create(api, debt=debt_payload(detail="Pedido 3 iPhone"))
    debt = pending_debt(api, supplier)

    response = api.post(
        f"/api/suppliers/{supplier['id']}/debts/{debt['id']}/pay", json={"paid_on": "2026-12-05"}
    )

    assert response.status_code == 200
    paid = response.json()
    assert paid["paid_on"] == "2026-12-05"
    expense = api.get(f"/api/expenses/{paid['expense_id']}").json()
    assert expense["description"] == "Pago a Importadora Sur: Pedido 3 iPhone"
    assert (expense["amount"], expense["currency"]) == ("1500.00", "USD")
    assert (expense["spent_on"], expense["exchange_rate"]) == ("2026-12-05", "1650.0000")
    assert api.get(f"/api/suppliers/{supplier['id']}").json()["pending_debts"] == 0


def test_paid_debt_counts_in_the_profit_balance(api, rate):
    supplier = create(api, debt=debt_payload(amount="100", currency="USD"))
    debt = pending_debt(api, supplier)
    balance = {"since": "2026-12-05", "until": "2026-12-05", "currency": "USD"}

    assert api.get("/api/profits/balance", params=balance).json()[0]["spent"] == "0"
    api.post(
        f"/api/suppliers/{supplier['id']}/debts/{debt['id']}/pay", json={"paid_on": "2026-12-05"}
    )
    assert api.get("/api/profits/balance", params=balance).json()[0]["spent"] == "100.00"


def test_pay_debt_without_registering_an_expense(api):
    supplier = create(api, debt=debt_payload())
    debt = pending_debt(api, supplier)

    response = api.post(
        f"/api/suppliers/{supplier['id']}/debts/{debt['id']}/pay",
        json={"paid_on": "2026-12-05", "register_expense": False},
    )

    assert response.status_code == 200
    assert response.json()["expense_id"] is None
    assert api.get("/api/expenses").json() == []


def test_pay_debt_requires_an_exchange_rate_and_changes_nothing(api):
    supplier = create(api, debt=debt_payload())
    debt = pending_debt(api, supplier)

    response = api.post(
        f"/api/suppliers/{supplier['id']}/debts/{debt['id']}/pay", json={"paid_on": "2026-12-05"}
    )

    assert response.status_code == 422
    assert pending_debt(api, supplier)["paid_on"] is None


def test_a_paid_debt_cannot_be_paid_edited_or_voided(api, rate):
    supplier = create(api, debt=debt_payload())
    url = f"/api/suppliers/{supplier['id']}/debts/{pending_debt(api, supplier)['id']}"
    api.post(f"{url}/pay", json={"paid_on": "2026-12-05"})

    assert api.post(f"{url}/pay", json={"paid_on": "2026-12-05"}).status_code == 409
    assert api.put(url, json=debt_payload()).status_code == 409
    assert api.post(f"{url}/void").status_code == 409
    assert len(api.get("/api/expenses").json()) == 1


def test_update_pending_debt(api):
    supplier = create(api, debt=debt_payload())
    url = f"/api/suppliers/{supplier['id']}/debts/{pending_debt(api, supplier)['id']}"

    response = api.put(url, json=debt_payload(amount="1200", detail="Pagué una parte"))

    assert response.status_code == 200
    assert (response.json()["amount"], response.json()["detail"]) == ("1200.00", "Pagué una parte")


def test_void_pending_debt_removes_it_from_the_totals(api):
    supplier = create(api, debt=debt_payload())
    url = f"/api/suppliers/{supplier['id']}/debts/{pending_debt(api, supplier)['id']}"

    assert api.post(f"{url}/void").status_code == 204
    assert api.get(f"/api/suppliers/{supplier['id']}/debts").json() == []
    assert api.get(f"/api/suppliers/{supplier['id']}").json()["pending_usd"] == "0"


def test_debt_of_another_supplier_is_404(api):
    first = create(api, debt=debt_payload())
    second = create(api, name="Otro")
    debt = pending_debt(api, first)

    assert api.post(f"/api/suppliers/{second['id']}/debts/{debt['id']}/void").status_code == 404


@pytest.mark.parametrize("table", ["suppliers", "supplier_debts"])
def test_only_sees_rows_of_its_business(db, two_businesses, table):  # noqa: F811
    mine, other = two_businesses
    for business in (mine, other):
        supplier_id = db.execute(
            "INSERT INTO suppliers (business_id, name) VALUES (%s, 'Sur') RETURNING id",
            (business,),
        ).fetchone()[0]
        db.execute(
            "INSERT INTO supplier_debts (business_id, supplier_id, incurred_on, amount, currency)"
            " VALUES (%s, %s, current_date, 10, 'ARS')",
            (business, supplier_id),
        )

    as_api(db, business_id=mine)

    assert db.execute(f"SELECT count(*) FROM {table}").fetchone() == (1,)  # noqa: S608
