"""Excel con todos los datos del comercio (Mi cuenta)."""

from datetime import datetime
from decimal import Decimal
from io import BytesIO

from openpyxl import load_workbook

from tests.test_auth import auth, client, owner  # noqa: F401 - fixtures
from tests.test_devices import OTHER_VALID_IMEI
from tests.test_expenses import expense_payload
from tests.test_sales import rate, sale_payload  # noqa: F401 - fixtures
from tests.test_schema import IMEI, create_business, create_device
from tests.test_trade_ins import TRADE_IN_IMEI, trade_in

URL = "/api/account/export.xlsx"


def export(client, owner):  # noqa: F811
    response = client.get(URL, headers=auth(owner["token"]))
    assert response.status_code == 200
    return response, load_workbook(BytesIO(response.content))


def rows(sheet):
    """Filas como diccionarios {título de columna: valor}."""
    values = list(sheet.iter_rows(values_only=True))
    return [dict(zip(values[0], row, strict=True)) for row in values[1:]]


def test_export_has_every_section(client, db, owner, rate):  # noqa: F811
    headers = auth(owner["token"])
    device_id = db.execute("SELECT id FROM devices WHERE imei = %s", (IMEI,)).fetchone()[0]
    sale = client.post(
        "/api/sales", headers=headers, json=sale_payload(str(device_id), trade_in=trade_in())
    ).json()
    expense = client.post("/api/expenses", headers=headers, json=expense_payload()).json()
    client.post(f"/api/expenses/{expense['id']}/void", headers=headers, json={"reason": "Error"})

    response, book = export(client, owner)

    assert book.sheetnames == ["Stock", "Ventas", "Gastos", "Clientes"]
    stock = {row["IMEI"]: row for row in rows(book["Stock"])}
    assert stock[IMEI]["Estado"] == "Vendido"
    assert stock[TRADE_IN_IMEI]["Estado"] == "Disponible"
    assert stock[TRADE_IN_IMEI]["Precio"] is None

    [sold] = rows(book["Ventas"])
    assert sold["Nº"] == sale["number"]
    assert isinstance(sold["Fecha"], datetime)
    assert sold["Cliente"] == "Ana Pérez"
    assert sold["IMEI"] == IMEI
    assert (sold["Precio"], sold["Saldo abonado"], sold["Ganancia"]) == (530, 330, 130)
    assert sold["Forma de pago"] == "Efectivo"
    assert sold["Anulada"] == "No"

    [spent] = rows(book["Gastos"])
    assert Decimal(str(spent["Monto"])) == Decimal("800000")
    assert (spent["Anulado"], spent["Motivo de anulación"]) == ("Sí", "Error")

    [customer] = rows(book["Clientes"])
    assert (customer["Nombre"], customer["Compras"]) == ("Ana Pérez", 1)

    disposition = response.headers["content-disposition"]
    assert "filename*=UTF-8''Celulares%20Centro%20-%20" in disposition


def test_imei_stays_as_text(client, owner):  # noqa: F811
    """Como número, Excel lo mostraría como 3,57E+14."""
    _, book = export(client, owner)

    cell = book["Stock"]["D2"]
    assert (cell.value, cell.data_type) == (IMEI, "s")


def test_export_includes_only_the_own_business(client, db, owner):  # noqa: F811
    create_device(db, create_business(db, "Otro"), OTHER_VALID_IMEI)

    _, book = export(client, owner)

    assert [row["IMEI"] for row in rows(book["Stock"])] == [IMEI]


def test_suspended_business_can_download_its_data(client, db, owner):  # noqa: F811
    db.execute("UPDATE businesses SET status = 'suspended' WHERE id = %s", (owner["business"],))

    _, book = export(client, owner)

    assert len(rows(book["Stock"])) == 1


def test_export_requires_a_session(client):  # noqa: F811
    assert client.get(URL).status_code == 401
