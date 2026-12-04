"""Parte de pago: el cliente entrega un iPhone que entra al stock sin precio."""

import pytest

from tests.test_devices import OTHER_VALID_IMEI, VALID_IMEI, device_payload
from tests.test_receipt import pdf_text
from tests.test_sales import device, rate, sale_payload  # noqa: F401 - fixtures

TRADE_IN_IMEI = "351756051523993"


def trade_in(**overrides):
    return {
        "model": "iPhone 12",
        "storage_gb": 64,
        "color": "Negro",
        "battery_health": 81,
        "imei": TRADE_IN_IMEI,
        "value": "200",
        **overrides,
    }


def sell_with_trade_in(api, device_id, **overrides):
    return api.post(
        "/api/sales", json=sale_payload(device_id, price="530", trade_in=trade_in(**overrides))
    )


def test_trade_in_enters_stock_without_price(api, rate, device):  # noqa: F811
    response = sell_with_trade_in(api, device["id"])

    assert response.status_code == 201
    sale = response.json()
    assert sale["price"] == "530.00"
    assert sale["amount_paid"] == "330.00"
    assert sale["trade_in"]["value"] == "200.00"
    assert sale["trade_in"]["model"] == "iPhone 12"
    # La ganancia de esta venta no cambia: el usado se gana cuando se venda.
    assert sale["profit"] == "130.00"

    received = api.get(f"/api/devices/{sale['trade_in']['device_id']}").json()
    assert received["status"] == "available"
    assert received["price"] is None
    assert (received["cost"], received["cost_currency"]) == ("200.00", "USD")
    assert received["battery_health"] == 81
    assert received["received_on"] == "2026-11-29"
    assert received["supplier"] == "Ana Pérez"


def test_sale_without_trade_in(api, rate, device):  # noqa: F811
    sale = api.post("/api/sales", json=sale_payload(device["id"])).json()

    assert sale["trade_in"] is None
    assert sale["amount_paid"] == sale["price"]


def test_trade_in_cannot_exceed_the_price(api, rate, device):  # noqa: F811
    response = sell_with_trade_in(api, device["id"], value="531")

    assert response.status_code == 422


def test_trade_in_already_in_stock_conflicts(api, rate, device):  # noqa: F811
    api.post("/api/devices", json=device_payload(imei=TRADE_IN_IMEI))

    response = sell_with_trade_in(api, device["id"])

    assert response.status_code == 409
    assert "ya está en el stock" in response.json()["detail"]
    assert api.get(f"/api/devices/{device['id']}").json()["status"] == "available"


def test_trade_in_cannot_be_the_device_being_sold(api, rate, device):  # noqa: F811
    response = sell_with_trade_in(api, device["id"], imei=VALID_IMEI)

    assert response.status_code == 409


def test_a_device_sold_before_comes_back_as_trade_in(api, rate, device):  # noqa: F811
    api.post("/api/sales", json=sale_payload(device["id"]))
    other = api.post("/api/devices", json=device_payload(imei=OTHER_VALID_IMEI)).json()

    sale = sell_with_trade_in(api, other["id"], imei=VALID_IMEI, value="300").json()

    # Se reabre el mismo registro: el IMEI es único para siempre.
    assert sale["trade_in"]["device_id"] == device["id"]
    reopened = api.get(f"/api/devices/{device['id']}").json()
    assert reopened["status"] == "available"
    assert (reopened["cost"], reopened["price"]) == ("300.00", None)


def test_voiding_retires_the_trade_in(api, rate, device):  # noqa: F811
    sale = sell_with_trade_in(api, device["id"]).json()

    response = api.post(f"/api/sales/{sale['id']}/void", json={})

    assert response.status_code == 200
    assert api.get(f"/api/devices/{device['id']}").json()["status"] == "available"
    trade_in_id = sale["trade_in"]["device_id"]
    assert api.get(f"/api/devices/{trade_in_id}").json()["status"] == "retired"


def test_cannot_void_if_the_trade_in_was_sold(api, rate, device):  # noqa: F811
    sale = sell_with_trade_in(api, device["id"]).json()
    trade_in_id = sale["trade_in"]["device_id"]
    api.put(f"/api/devices/{trade_in_id}", json=device_payload(imei=TRADE_IN_IMEI, price="350"))
    api.post("/api/sales", json=sale_payload(trade_in_id, customer={"full_name": "Otro"}))

    response = api.post(f"/api/sales/{sale['id']}/void", json={})

    assert response.status_code == 409
    assert "anulá primero esa venta" in response.json()["detail"]
    assert api.get(f"/api/sales/{sale['id']}").json()["voided_at"] is None


def test_receipt_shows_the_trade_in(api, rate, device):  # noqa: F811
    sale = sell_with_trade_in(api, device["id"]).json()

    text = pdf_text(api.get(f"/api/sales/{sale['id']}/receipt.pdf").content)

    for expected in ["PARTE DE PAGO", "iPhone 12", TRADE_IN_IMEI, "US$ 200,00", "US$ 330,00"]:
        assert expected in text, expected


@pytest.mark.parametrize("field", ["imei", "model", "value"])
def test_trade_in_requires_its_data(api, rate, device, field):  # noqa: F811
    response = sell_with_trade_in(api, device["id"], **{field: None})

    assert response.status_code == 422
