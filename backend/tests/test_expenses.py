from datetime import date
from decimal import Decimal
from uuid import uuid4

import pytest

from app.exchange_rates import repository as rates
from app.exchange_rates.models import BCRA, DailyRate


@pytest.fixture
def rate(db):
    rates.save_rates(
        db,
        BCRA,
        [
            DailyRate(date(2026, 11, 27), Decimal("1600")),
            DailyRate(date(2026, 12, 1), Decimal("1650")),
        ],
    )


def expense_payload(**overrides):
    return {
        "spent_on": "2026-11-29",
        "description": " Alquiler del local ",
        "amount": "800000",
        "currency": "ARS",
        **overrides,
    }


def test_register_expense_with_the_rate_of_its_date(api, rate):
    response = api.post("/api/expenses", json=expense_payload())

    assert response.status_code == 201
    expense = response.json()
    assert expense["description"] == "Alquiler del local"
    assert expense["exchange_rate"] == "1600.0000"
    assert expense["voided_at"] is None


def test_expense_requires_an_exchange_rate(api):
    response = api.post("/api/expenses", json=expense_payload())

    assert response.status_code == 422
    assert response.json()["detail"] == "No hay cotización del dólar para esa fecha"


@pytest.mark.parametrize(
    "overrides",
    [{"description": "  "}, {"description": "x" * 121}, {"amount": "-1"}, {"currency": "EUR"}],
)
def test_rejects_invalid_expense(api, rate, overrides):
    assert api.post("/api/expenses", json=expense_payload(**overrides)).status_code == 422


def test_list_expenses_by_date_and_text(api, rate):
    api.post("/api/expenses", json=expense_payload())
    api.post("/api/expenses", json=expense_payload(spent_on="2026-12-02", description="Luz"))

    december = api.get("/api/expenses", params={"since": "2026-12-01"}).json()
    by_text = api.get("/api/expenses", params={"q": "alqui"}).json()

    assert [e["description"] for e in december] == ["Luz"]
    assert [e["description"] for e in by_text] == ["Alquiler del local"]


def test_update_expense_takes_the_rate_of_the_new_date(api, rate):
    expense = api.post("/api/expenses", json=expense_payload()).json()

    response = api.put(
        f"/api/expenses/{expense['id']}",
        json=expense_payload(spent_on="2026-12-02", amount="150", currency="USD"),
    )

    assert response.status_code == 200
    updated = response.json()
    assert updated["amount"] == "150.00"
    assert updated["currency"] == "USD"
    assert updated["exchange_rate"] == "1650.0000"


def test_void_expense(api, rate):
    expense = api.post("/api/expenses", json=expense_payload()).json()

    voided = api.post(f"/api/expenses/{expense['id']}/void", json={"reason": "Duplicado"})

    assert voided.status_code == 200
    assert voided.json()["voided_at"] is not None
    assert voided.json()["void_reason"] == "Duplicado"
    # Queda guardado: se sigue listando, marcado como anulado.
    assert len(api.get("/api/expenses").json()) == 1


def test_voided_expense_cannot_be_voided_or_edited(api, rate):
    expense = api.post("/api/expenses", json=expense_payload()).json()
    api.post(f"/api/expenses/{expense['id']}/void", json={})

    again = api.post(f"/api/expenses/{expense['id']}/void", json={})
    edit = api.put(f"/api/expenses/{expense['id']}", json=expense_payload())

    assert again.status_code == edit.status_code == 409


def test_unknown_expense(api, rate):
    missing = uuid4()
    assert api.get(f"/api/expenses/{missing}").status_code == 404
    assert api.put(f"/api/expenses/{missing}", json=expense_payload()).status_code == 404
    assert api.post(f"/api/expenses/{missing}/void", json={}).status_code == 404
