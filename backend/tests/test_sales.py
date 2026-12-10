from datetime import date
from decimal import Decimal

import pytest

from app.exchange_rates import repository as rates
from app.exchange_rates.models import BLUE, DailyRate
from app.types import convert
from tests.test_devices import OTHER_VALID_IMEI, device_payload

CUSTOMER = {"full_name": " Ana Pérez ", "phone": "11 5555-0000"}


@pytest.fixture
def rate(db):
    """Cotización del viernes 27/11: vale también para el fin de semana."""
    rates.save_rates(db, BLUE, [DailyRate(date(2026, 11, 27), Decimal("1600"))])


@pytest.fixture
def device(api):
    """Equipo disponible: costo USD 400, precio USD 550."""
    return api.post("/api/devices", json=device_payload()).json()


def sale_payload(device_id, **overrides):
    return {
        "device_id": device_id,
        "customer": CUSTOMER,
        "sold_on": "2026-11-29",
        "price": "530",
        "currency": "USD",
        "payment_method": "cash",
        **overrides,
    }


@pytest.mark.parametrize(
    ("amount", "source", "target", "expected"),
    [
        ("100", "USD", "ARS", "160000.00"),
        ("160000", "ARS", "USD", "100.00"),
        ("1000", "ARS", "USD", "0.63"),
        ("50", "USD", "USD", "50"),
    ],
)
def test_convert(amount, source, target, expected):
    assert convert(Decimal(amount), source, target, Decimal("1600")) == Decimal(expected)


def test_register_sale(api, rate, device):
    response = api.post("/api/sales", json=sale_payload(device["id"], warranty_months=3))

    assert response.status_code == 201
    sale = response.json()
    assert sale["profit"] == "130.00"
    assert sale["exchange_rate"] == "1600.0000"
    assert sale["warranty_months"] == 3
    assert sale["customer"]["full_name"] == "Ana Pérez"
    assert sale["device"]["imei"] == device["imei"]
    assert api.get(f"/api/devices/{device['id']}").json()["status"] == "sold"


def test_profit_in_pesos_converts_the_cost(api, rate, device):
    sale = api.post(
        "/api/sales", json=sale_payload(device["id"], price="900000", currency="ARS")
    ).json()

    # 900.000 - 400 USD x 1.600
    assert sale["profit"] == "260000.00"


def test_sale_without_warranty(api, rate, device):
    sale = api.post("/api/sales", json=sale_payload(device["id"])).json()

    assert sale["warranty_months"] is None


def test_cannot_sell_the_same_device_twice(api, rate, device):
    api.post("/api/sales", json=sale_payload(device["id"]))

    response = api.post("/api/sales", json=sale_payload(device["id"]))

    assert response.status_code == 409
    assert response.json()["detail"] == "El equipo no está disponible para la venta"


def test_cannot_sell_a_device_without_price(api, rate):
    unpriced = api.post("/api/devices", json=device_payload(price=None)).json()

    response = api.post("/api/sales", json=sale_payload(unpriced["id"]))

    assert response.status_code == 409
    assert "no tiene precio" in response.json()["detail"]
    assert api.get(f"/api/devices/{unpriced['id']}").json()["status"] == "available"


def test_requires_an_exchange_rate(api, device):
    response = api.post("/api/sales", json=sale_payload(device["id"]))

    assert response.status_code == 422
    assert "cotización" in response.json()["detail"]
    assert api.get(f"/api/devices/{device['id']}").json()["status"] == "available"


@pytest.mark.parametrize(
    "overrides",
    [
        {"payment_method": "card"},
        {"payment_method": "cash", "installments": 3},
        {"customer": {**CUSTOMER, "full_name": "  "}},
        {"customer": {**CUSTOMER, "phone": "abc"}},
        {"customer": None},
        {"customer_id": "00000000-0000-4000-8000-00000000ffff"},
        {"warranty_months": 0},
    ],
)
def test_rejects_invalid_sale(api, rate, device, overrides):
    assert api.post("/api/sales", json=sale_payload(device["id"], **overrides)).status_code == 422


def test_card_sale_with_installments(api, rate, device):
    response = api.post(
        "/api/sales", json=sale_payload(device["id"], payment_method="card", installments=6)
    )

    assert response.json()["installments"] == 6


def test_new_customer_without_phone(api, rate, device):
    sale = api.post(
        "/api/sales", json=sale_payload(device["id"], customer={"full_name": "Juan"})
    ).json()

    assert sale["customer"]["phone"] is None


def test_existing_customer_accumulates_purchases(api, rate, device):
    other = api.post("/api/devices", json=device_payload(imei=OTHER_VALID_IMEI)).json()
    first = api.post("/api/sales", json=sale_payload(device["id"])).json()
    customer_id = first["customer"]["id"]
    api.post("/api/sales", json=sale_payload(other["id"], customer=None, customer_id=customer_id))

    customers = api.get("/api/customers").json()

    assert len(customers) == 1
    assert customers[0]["purchases"] == 2


def test_void_sale_returns_the_device_to_stock(api, rate, device):
    sale = api.post("/api/sales", json=sale_payload(device["id"])).json()

    voided = api.post(f"/api/sales/{sale['id']}/void", json={"reason": "Devolución"})

    assert voided.status_code == 200
    assert voided.json()["void_reason"] == "Devolución"
    assert voided.json()["voided_at"] is not None
    assert api.get(f"/api/devices/{device['id']}").json()["status"] == "available"
    assert api.get("/api/customers").json()[0]["purchases"] == 0
    assert api.post(f"/api/sales/{sale['id']}/void", json={}).status_code == 409


def test_device_can_be_sold_again_after_voiding(api, rate, device):
    sale = api.post("/api/sales", json=sale_payload(device["id"])).json()
    api.post(f"/api/sales/{sale['id']}/void", json={})

    assert api.post("/api/sales", json=sale_payload(device["id"])).status_code == 201


def test_void_unknown_sale_returns_404(api):
    missing = "00000000-0000-4000-8000-00000000ffff"

    assert api.post(f"/api/sales/{missing}/void", json={}).status_code == 404


def test_list_and_search_sales(api, rate, device):
    api.post("/api/sales", json=sale_payload(device["id"]))

    def count(**params):
        return len(api.get("/api/sales", params=params).json())

    assert count() == 1
    assert count(q="ana") == 1
    assert count(q="iphone") == 1
    assert count(q="samsung") == 0
    assert count(since="2026-11-30") == 0
    assert count(until="2026-11-29") == 1


def test_customer_search_detail_and_history(api, rate, device):
    api.post("/api/sales", json=sale_payload(device["id"]))
    customer = api.get("/api/customers").json()[0]

    assert api.get(f"/api/customers/{customer['id']}").json()["purchases"] == 1
    assert len(api.get("/api/customers", params={"q": "pér"}).json()) == 1
    assert len(api.get("/api/customers", params={"q": "5555"}).json()) == 1
    assert api.get("/api/customers", params={"q": "zzz"}).json() == []
    history = api.get(f"/api/customers/{customer['id']}/sales").json()
    assert [s["device"]["imei"] for s in history] == [device["imei"]]


def test_sales_are_numbered_per_business(api, rate, device):
    other = api.post("/api/devices", json=device_payload(imei=OTHER_VALID_IMEI)).json()

    first = api.post("/api/sales", json=sale_payload(device["id"])).json()
    api.post(f"/api/sales/{first['id']}/void", json={})
    second = api.post("/api/sales", json=sale_payload(other["id"])).json()

    # La anulada conserva su número y no se reutiliza.
    assert (first["number"], second["number"]) == (1, 2)
