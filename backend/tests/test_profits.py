from datetime import date
from decimal import Decimal

import pytest

from app.exchange_rates import repository as rates
from app.exchange_rates.models import BLUE, DailyRate
from tests.test_devices import OTHER_VALID_IMEI, device_payload
from tests.test_expenses import expense_payload
from tests.test_sales import sale_payload


@pytest.fixture
def rate(db):
    rates.save_rates(
        db,
        BLUE,
        [
            DailyRate(date(2026, 11, 27), Decimal("1600")),
            DailyRate(date(2026, 12, 1), Decimal("1700")),
        ],
    )


def balance(api, since="2026-11-28", until="2026-11-30", currency="ARS"):
    response = api.get(
        "/api/profits/balance", params={"since": since, "until": until, "currency": currency}
    )
    assert response.status_code == 200, response.text
    return {d["day"]: (d["invested"], d["collected"]) for d in response.json()}


def spent(api, **params):
    params = {"since": "2026-11-28", "until": "2026-11-30", **params}
    response = api.get("/api/profits/balance", params=params)
    assert response.status_code == 200, response.text
    return {d["day"]: d["spent"] for d in response.json()}


def test_balance_by_day_in_pesos(api, rate):
    # Ingresa el 28/11 con costo USD 400 (dólar vigente: 1.600 del 27/11).
    device = api.post("/api/devices", json=device_payload(received_on="2026-11-28")).json()
    # Se vende el 29/11 en USD 530, con el dólar guardado en la venta (1.600).
    api.post("/api/sales", json=sale_payload(device["id"]))

    assert balance(api) == {
        "2026-11-28": ("640000.00", "0"),
        "2026-11-29": ("0", "848000.00"),
        "2026-11-30": ("0", "0"),
    }


def test_balance_in_dollars(api, rate):
    device = api.post("/api/devices", json=device_payload(received_on="2026-11-28")).json()
    api.post("/api/sales", json=sale_payload(device["id"], price="900000", currency="ARS"))

    days = balance(api, currency="USD")

    assert days["2026-11-28"] == ("400.00", "0")
    assert days["2026-11-29"] == ("0", "562.50")


def test_voided_sales_do_not_count(api, rate):
    device = api.post("/api/devices", json=device_payload(received_on="2026-11-28")).json()
    sale = api.post("/api/sales", json=sale_payload(device["id"])).json()
    api.post(f"/api/sales/{sale['id']}/void", json={})

    assert balance(api)["2026-11-29"] == ("0", "0")


def test_old_device_uses_the_nearest_later_rate(api, rate):
    api.post("/api/devices", json=device_payload(received_on="2026-11-01"))

    days = balance(api, since="2026-11-01", until="2026-11-01")

    assert days == {"2026-11-01": ("640000.00", "0")}


def test_only_devices_received_in_the_period(api, rate):
    api.post("/api/devices", json=device_payload(received_on="2026-11-28"))
    api.post("/api/devices", json=device_payload(imei=OTHER_VALID_IMEI, received_on="2026-12-01"))

    assert sum(Decimal(i) for i, _ in balance(api).values()) == Decimal("640000.00")


def test_expenses_count_on_their_day(api, rate):
    api.post("/api/expenses", json=expense_payload(spent_on="2026-11-29", amount="800000"))
    api.post(
        "/api/expenses", json=expense_payload(spent_on="2026-11-29", amount="50", currency="USD")
    )

    assert spent(api) == {"2026-11-28": "0", "2026-11-29": "880000.00", "2026-11-30": "0"}
    assert spent(api, currency="USD")["2026-11-29"] == "550.00"


def test_voided_expenses_do_not_count(api, rate):
    expense = api.post("/api/expenses", json=expense_payload(spent_on="2026-11-29")).json()
    api.post(f"/api/expenses/{expense['id']}/void", json={})

    assert spent(api)["2026-11-29"] == "0"


@pytest.mark.parametrize(
    ("since", "until"), [("2026-11-30", "2026-11-01"), ("2025-01-01", "2026-12-31")]
)
def test_rejects_invalid_ranges(api, since, until):
    response = api.get("/api/profits/balance", params={"since": since, "until": until})

    assert response.status_code == 422
