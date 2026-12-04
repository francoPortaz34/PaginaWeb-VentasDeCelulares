from datetime import date
from decimal import Decimal
from io import BytesIO

import pytest
from pypdf import PdfReader

from app.sales.receipt import add_months, format_money
from tests.test_devices import device_payload
from tests.test_sales import device, rate, sale_payload  # noqa: F401 - fixtures


def pdf_text(content: bytes) -> str:
    return "\n".join(page.extract_text() for page in PdfReader(BytesIO(content)).pages)


@pytest.mark.parametrize(
    ("amount", "currency", "expected"),
    [
        ("1050", "USD", "US$ 1.050,00"),
        ("1200000.5", "ARS", "$ 1.200.000,50"),
        ("0", "ARS", "$ 0,00"),
    ],
)
def test_format_money(amount, currency, expected):
    assert format_money(Decimal(amount), currency) == expected


@pytest.mark.parametrize(
    ("day", "months", "expected"),
    [
        (date(2026, 12, 3), 3, date(2027, 3, 3)),
        (date(2026, 11, 30), 3, date(2027, 2, 28)),
        (date(2026, 1, 31), 1, date(2026, 2, 28)),
        (date(2026, 5, 15), 12, date(2027, 5, 15)),
    ],
)
def test_add_months(day, months, expected):
    assert add_months(day, months) == expected


def test_receipt_pdf(api, rate, device):  # noqa: F811
    sale = api.post(
        "/api/sales",
        json=sale_payload(
            device["id"], payment_method="card", installments=6, warranty_months=3, price="530"
        ),
    ).json()

    response = api.get(f"/api/sales/{sale['id']}/receipt.pdf")

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert 'filename="comprobante-0001.pdf"' in response.headers["content-disposition"]
    text = pdf_text(response.content)
    for expected in [
        "Mío",
        "Nº 0001",
        "29/11/2026",
        "Ana Pérez",
        device["imei"],
        "Tarjeta · 6 cuotas",
        "US$ 530,00",
        "3 meses, hasta el 28/02/2027",
        "no válido como factura",
    ]:
        assert expected in text, expected
    # Es para el cliente: nada de costos.
    assert "400" not in text


def test_receipt_shows_battery_health(api, rate):  # noqa: F811
    with_battery = api.post("/api/devices", json=device_payload(battery_health=87)).json()
    sale = api.post("/api/sales", json=sale_payload(with_battery["id"])).json()

    text = pdf_text(api.get(f"/api/sales/{sale['id']}/receipt.pdf").content)

    assert "Batería 87%" in text


def test_receipt_without_warranty(api, rate, device):  # noqa: F811
    sale = api.post("/api/sales", json=sale_payload(device["id"])).json()

    text = pdf_text(api.get(f"/api/sales/{sale['id']}/receipt.pdf").content)

    assert "Garantía" not in text


def test_voided_sale_has_no_receipt(api, rate, device):  # noqa: F811
    sale = api.post("/api/sales", json=sale_payload(device["id"])).json()
    api.post(f"/api/sales/{sale['id']}/void", json={})

    assert api.get(f"/api/sales/{sale['id']}/receipt.pdf").status_code == 409
