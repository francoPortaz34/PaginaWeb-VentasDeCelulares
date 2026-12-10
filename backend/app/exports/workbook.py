"""Excel con todos los datos de un comercio: stock, ventas, gastos y clientes.

Los montos y las fechas van como números y fechas de verdad (se pueden sumar y
filtrar); el IMEI va como texto para que Excel no lo muestre en notación científica.
Incluye lo anulado, marcado en su columna.
"""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Font
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.worksheet import Worksheet

from app.customers.models import CustomerSummary
from app.devices.models import DeviceOut, DeviceStatus, Ownership
from app.expenses.models import ExpenseOut
from app.sales.models import SaleOut
from app.sales.receipt import PAYMENT_LABELS, device_description, format_storage

MONEY = "#,##0.00"
RATE = "#,##0.0000"
DATE = "DD/MM/YYYY"

STATUS_LABELS = {
    DeviceStatus.AVAILABLE: "Disponible",
    DeviceStatus.SOLD: "Vendido",
    DeviceStatus.RETIRED: "De baja",
}

OWNERSHIP_LABELS = {Ownership.OWN: "Propio", Ownership.CONSIGNMENT: "Consignación"}


@dataclass(frozen=True)
class Column:
    title: str
    width: int
    number_format: str | None = None


def _yes_no(value: object) -> str:
    return "Sí" if value else "No"


def _add_sheet(
    book: Workbook, title: str, columns: Sequence[Column], rows: Iterable[Sequence[object]]
) -> None:
    sheet: Worksheet = book.create_sheet(title)
    sheet.append([column.title for column in columns])
    for cell in sheet[1]:
        cell.font = Font(bold=True)
    for row in rows:
        sheet.append(list(row))

    for index, column in enumerate(columns, start=1):
        sheet.column_dimensions[get_column_letter(index)].width = column.width
        if column.number_format:
            for (cell,) in sheet.iter_rows(min_row=2, min_col=index, max_col=index):
                cell.number_format = column.number_format

    # Títulos fijos al bajar y filtros en cada columna.
    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = sheet.dimensions


STOCK_COLUMNS = (
    Column("Modelo", 22),
    Column("Capacidad", 11),
    Column("Color", 14),
    Column("IMEI", 18),
    Column("Batería (%)", 11),
    Column("Estado", 12),
    Column("Costo", 14, MONEY),
    Column("Moneda costo", 13),
    Column("Precio", 14, MONEY),
    Column("Moneda precio", 14),
    Column("Proveedor", 22),
    Column("Propiedad", 13),
    Column("Ingreso", 12, DATE),
    Column("Notas", 30),
)


def _stock_rows(devices: Iterable[DeviceOut]):
    for d in devices:
        yield (
            d.model,
            format_storage(d.storage_gb),
            d.color,
            d.imei,
            d.battery_health,
            STATUS_LABELS[d.status],
            d.cost,
            d.cost_currency,
            d.price,
            d.price_currency,
            d.supplier,
            OWNERSHIP_LABELS[d.ownership],
            d.received_on,
            d.notes,
        )


SALES_COLUMNS = (
    Column("Nº", 8),
    Column("Fecha", 12, DATE),
    Column("Cliente", 24),
    Column("Teléfono", 16),
    Column("Equipo", 40),
    Column("IMEI", 18),
    Column("Precio", 14, MONEY),
    Column("Moneda", 9),
    Column("Forma de pago", 16),
    Column("Cuotas", 8),
    Column("Parte de pago", 40),
    Column("Valor parte de pago", 18, MONEY),
    Column("Saldo abonado", 15, MONEY),
    Column("Costo", 14, MONEY),
    Column("Moneda costo", 13),
    Column("Cotización", 12, RATE),
    Column("Ganancia", 14, MONEY),
    Column("Garantía (meses)", 16),
    Column("Anulada", 9),
    Column("Motivo de anulación", 28),
    Column("Notas", 30),
)


def _sales_rows(sales: Iterable[SaleOut]):
    for s in sales:
        yield (
            s.number,
            s.sold_on,
            s.customer.full_name,
            s.customer.phone,
            device_description(s.device),
            s.device.imei,
            s.price,
            s.currency,
            PAYMENT_LABELS[s.payment_method],
            s.installments,
            device_description(s.trade_in) if s.trade_in else None,
            s.trade_in.value if s.trade_in else None,
            s.amount_paid,
            s.cost,
            s.cost_currency,
            s.exchange_rate,
            s.profit,
            s.warranty_months,
            _yes_no(s.voided_at),
            s.void_reason,
            s.notes,
        )


EXPENSES_COLUMNS = (
    Column("Fecha", 12, DATE),
    Column("Descripción", 36),
    Column("Monto", 14, MONEY),
    Column("Moneda", 9),
    Column("Cotización", 12, RATE),
    Column("Anulado", 9),
    Column("Motivo de anulación", 28),
)


def _expenses_rows(expenses: Iterable[ExpenseOut]):
    for e in expenses:
        yield (
            e.spent_on,
            e.description,
            e.amount,
            e.currency,
            e.exchange_rate,
            _yes_no(e.voided_at),
            e.void_reason,
        )


CUSTOMERS_COLUMNS = (
    Column("Nombre", 28),
    Column("Teléfono", 16),
    Column("Compras", 10),
    Column("Última compra", 14, DATE),
)


def _customers_rows(customers: Iterable[CustomerSummary]):
    for c in customers:
        yield (c.full_name, c.phone, c.purchases, c.last_purchase_on)


def build_workbook(
    devices: Iterable[DeviceOut],
    sales: Iterable[SaleOut],
    expenses: Iterable[ExpenseOut],
    customers: Iterable[CustomerSummary],
) -> bytes:
    book = Workbook()
    book.remove(book.active)
    _add_sheet(book, "Stock", STOCK_COLUMNS, _stock_rows(devices))
    _add_sheet(book, "Ventas", SALES_COLUMNS, _sales_rows(sales))
    _add_sheet(book, "Gastos", EXPENSES_COLUMNS, _expenses_rows(expenses))
    _add_sheet(book, "Clientes", CUSTOMERS_COLUMNS, _customers_rows(customers))

    output = BytesIO()
    book.save(output)
    return output.getvalue()
