"""Comprobante de venta en PDF (A4) para entregar al cliente.

No muestra costo, ganancia ni cotización: solo lo que el cliente necesita.
No es una factura: lo aclara al pie.
"""

import calendar
from datetime import date
from decimal import ROUND_HALF_UP, Decimal

from fpdf import FPDF

from app.sales.models import PaymentMethod, SaleDevice, SaleOut, SaleTradeIn
from app.types import Currency

PAYMENT_LABELS = {
    PaymentMethod.CASH: "Efectivo",
    PaymentMethod.TRANSFER: "Transferencia",
    PaymentMethod.MERCADO_PAGO: "Mercado Pago",
    PaymentMethod.CARD: "Tarjeta",
}
CURRENCY_SYMBOLS: dict[Currency, str] = {"ARS": "$", "USD": "US$"}
NOT_AN_INVOICE = "Documento no válido como factura."

GOLD = (184, 148, 72)
MUTED = (110, 110, 110)
LINE = (220, 220, 220)


def format_number(number: int) -> str:
    """Nº 0001."""
    return f"Nº {number:04d}"


def format_money(amount: Decimal, currency: Currency) -> str:
    """Formato argentino: "$ 1.200.000,00" o "US$ 1.050,00"."""
    rounded = amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    text = f"{rounded:,.2f}".replace(",", "_").replace(".", ",").replace("_", ".")
    return f"{CURRENCY_SYMBOLS[currency]} {text}"


def format_date(day: date) -> str:
    return day.strftime("%d/%m/%Y")


def add_months(day: date, months: int) -> date:
    """Misma fecha `months` meses después; si ese día no existe, el último del mes."""
    month_index = day.month - 1 + months
    year, month = day.year + month_index // 12, month_index % 12 + 1
    return date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


def format_storage(gb: int) -> str:
    return f"{gb // 1024} TB" if gb >= 1024 and gb % 1024 == 0 else f"{gb} GB"


def payment_description(sale: SaleOut) -> str:
    label = PAYMENT_LABELS[sale.payment_method]
    if not sale.installments:
        return label
    return f"{label} · {sale.installments} {'cuota' if sale.installments == 1 else 'cuotas'}"


def warranty_description(sale: SaleOut) -> str | None:
    if not sale.warranty_months:
        return None
    months = sale.warranty_months
    until = add_months(sale.sold_on, months)
    return f"{months} {'mes' if months == 1 else 'meses'}, hasta el {format_date(until)}"


class _Receipt(FPDF):
    MARGIN = 20

    def __init__(self) -> None:
        super().__init__(format="A4")
        self.set_margins(self.MARGIN, self.MARGIN)
        self.set_auto_page_break(auto=False)
        self.add_page()

    @property
    def width(self) -> float:
        return self.w - 2 * self.MARGIN

    def divider(self, gap: float = 6) -> None:
        self.ln(gap)
        self.set_draw_color(*LINE)
        self.line(self.MARGIN, self.get_y(), self.w - self.MARGIN, self.get_y())
        self.ln(gap)

    def row(self, label: str, value: str, *, bold: bool = False, size: float = 11) -> None:
        self.set_font("Helvetica", "", 9)
        self.set_text_color(*MUTED)
        self.cell(40, 7, label.upper())
        self.set_font("Helvetica", "B" if bold else "", size)
        self.set_text_color(0, 0, 0)
        self.multi_cell(self.width - 40, 7, value, new_x="LMARGIN", new_y="NEXT")


def device_description(device: SaleDevice | SaleTradeIn) -> str:
    """Ej.: Apple iPhone 13 · 128 GB · Azul · Batería 87%"""
    specs = [
        f"{device.brand} {device.model}",
        format_storage(device.storage_gb),
        device.color,
        device.battery_health and f"Batería {device.battery_health}%",
    ]
    return " · ".join(filter(None, specs))


def build_receipt(sale: SaleOut, business_name: str) -> bytes:
    pdf = _Receipt()
    pdf.set_title(f"Comprobante {format_number(sale.number)}")
    pdf.set_author(business_name)

    # Encabezado: negocio a la izquierda; número y fecha a la derecha.
    top = pdf.get_y()
    pdf.set_font("Helvetica", "B", 18)
    pdf.multi_cell(pdf.width * 0.6, 9, business_name)
    pdf.set_xy(pdf.MARGIN, top)
    pdf.set_font("Helvetica", "B", 10)
    pdf.set_text_color(*GOLD)
    pdf.cell(pdf.width, 6, "COMPROBANTE DE VENTA", align="R", new_x="LMARGIN", new_y="NEXT")
    pdf.set_text_color(0, 0, 0)
    pdf.set_font("Helvetica", "B", 14)
    pdf.cell(pdf.width, 8, format_number(sale.number), align="R", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 10)
    pdf.cell(pdf.width, 6, format_date(sale.sold_on), align="R", new_x="LMARGIN", new_y="NEXT")
    pdf.set_y(max(pdf.get_y(), top + 20))
    pdf.set_draw_color(*GOLD)
    pdf.set_line_width(0.6)
    pdf.line(pdf.MARGIN, pdf.get_y() + 4, pdf.w - pdf.MARGIN, pdf.get_y() + 4)
    pdf.set_line_width(0.2)
    pdf.ln(10)

    customer = sale.customer.full_name
    if sale.customer.phone:
        customer += f" · {sale.customer.phone}"
    pdf.row("Cliente", customer)
    pdf.divider()

    pdf.row("Equipo", device_description(sale.device))
    pdf.row("IMEI", sale.device.imei)
    pdf.divider()

    if sale.trade_in:
        # Constancia de que el negocio recibió el equipo del cliente.
        pdf.row("Parte de pago", device_description(sale.trade_in))
        pdf.row("IMEI", sale.trade_in.imei)
        pdf.row("Valor reconocido", format_money(sale.trade_in.value, sale.currency))
        pdf.divider()

    pdf.row("Forma de pago", payment_description(sale))
    pdf.ln(2)
    pdf.row("Total", format_money(sale.price, sale.currency), bold=True, size=16)
    if sale.trade_in:
        pdf.row("Saldo abonado", format_money(sale.amount_paid, sale.currency), bold=True)

    warranty = warranty_description(sale)
    if warranty:
        pdf.divider()
        pdf.row("Garantía", warranty, bold=True)

    if sale.notes:
        pdf.divider()
        pdf.row("Observaciones", sale.notes)

    # Pie: firma y aclaración legal.
    pdf.set_y(-60)
    signature_x = pdf.w - pdf.MARGIN - 70
    pdf.set_draw_color(0, 0, 0)
    pdf.line(signature_x, pdf.get_y(), pdf.w - pdf.MARGIN, pdf.get_y())
    pdf.set_x(signature_x)
    pdf.set_font("Helvetica", "", 9)
    pdf.set_text_color(*MUTED)
    pdf.cell(70, 6, "Firma del cliente", align="C", new_x="LMARGIN", new_y="NEXT")
    pdf.set_y(-32)
    pdf.set_draw_color(*LINE)
    pdf.line(pdf.MARGIN, pdf.get_y(), pdf.w - pdf.MARGIN, pdf.get_y())
    pdf.ln(4)
    pdf.cell(pdf.width, 5, NOT_AN_INVOICE, align="C")

    return bytes(pdf.output())
