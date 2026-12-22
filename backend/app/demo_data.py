"""Carga datos de ejemplo en un negocio vacío, para mostrar la app (video, demo).

Uso (desde backend/):
    uv run --env-file .env.supabase python -m app.demo_data --business "Nombre" [--dry-run]

El negocio se crea antes desde el panel Admin. Solo se carga si está vacío (sin
equipos, ventas, gastos, clientes ni proveedores), así nunca se mezcla con datos
reales. Las fechas son relativas a hoy: stock, ventas y gastos de las últimas
semanas, para que Inicio y Ganancias tengan movimiento. Todo pasa por los mismos
servicios que la API, con sus reglas (cotización del día, parte de pago, números
de venta). Con --dry-run se hace todo y al final se deshace.
"""

import argparse
import random
from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal
from uuid import UUID

import psycopg

from app.config import get_settings
from app.customers.models import CustomerIn
from app.devices import repository as devices
from app.devices.iphones import IPHONE_BRAND
from app.devices.models import DeviceIn, Ownership
from app.expenses.models import ExpenseIn
from app.expenses.service import register_expense
from app.sales.models import PaymentMethod, SaleIn, TradeInIn
from app.sales.service import register_sale
from app.suppliers.models import DebtIn, PayDebtIn, SupplierCreate
from app.suppliers.service import add_debt, create_supplier, pay_debt

TABLES = ("devices", "sales", "expenses", "customers", "suppliers")


@dataclass(frozen=True)
class Phone:
    """Un iPhone del ejemplo. `price` None: queda en stock sin precio."""

    model: str
    storage_gb: int
    color: str
    battery: int | None
    cost: str
    price: str | None
    currency: str
    received_ago: int
    supplier: str
    ownership: Ownership = Ownership.OWN


@dataclass(frozen=True)
class TradeIn:
    """iPhone que entrega el cliente. El valor va en la moneda de la venta."""

    model: str
    storage_gb: int
    color: str
    battery: int
    value: str


@dataclass(frozen=True)
class Sale:
    phone: Phone
    sold_ago: int
    customer: str
    payment: PaymentMethod
    installments: int | None = None
    warranty: int | None = 3
    trade_in: TradeIn | None = None


SUR, NORTE, CENTRO = "Importadora Sur", "Distribuidora Norte", "Mayorista Centro"
CONSIGNMENT = Ownership.CONSIGNMENT
Pay = PaymentMethod

# Disponibles: lo que se ve en Stock.
STOCK = [
    Phone("iPhone 17 Pro Max", 256, "Naranja cósmico", None, "1350", "1590", "USD", 6, SUR),
    Phone("iPhone 17 Pro", 256, "Azul profundo", None, "1180", "1390", "USD", 6, SUR),
    Phone("iPhone Air", 256, "Azul cielo", None, "950", "1150", "USD", 6, SUR),
    Phone("iPhone 17", 256, "Lavanda", None, "820", "990", "USD", 9, NORTE),
    Phone("iPhone 16 Pro Max", 256, "Titanio desierto", 92, "980", "1180", "USD", 20, NORTE),
    Phone("iPhone 16 Pro", 128, "Titanio negro", 89, "820", "990", "USD", 20, NORTE),
    Phone("iPhone 16", 128, "Ultramarino", 95, "600", "740", "USD", 15, NORTE),
    Phone("iPhone 15 Pro", 256, "Titanio natural", 86, "640", "790", "USD", 11,
          "Martín Sosa", CONSIGNMENT),
    Phone("iPhone 15", 128, "Rosa", 88, "470", "590", "USD", 25, CENTRO),
    Phone("iPhone 14", 128, "Medianoche", 84, "360", "460", "USD", 8,
          "Lucía Herrera", CONSIGNMENT),
    Phone("iPhone 13", 128, "Blanco estelar", 81, "430000", "560000", "ARS", 30, CENTRO),
]  # fmt: skip

# Vendidos, en orden de fecha: arman el historial de Ventas, Clientes y Ganancias.
SALES = [
    Sale(Phone("iPhone 16 Pro Max", 256, "Titanio blanco", 94, "970", "1170", "USD", 42, NORTE),
         38, "Valentina Gómez", Pay.CASH),
    Sale(Phone("iPhone 15", 128, "Negro", 90, "480", "600", "USD", 40, CENTRO),
         35, "Matías Fernández", Pay.TRANSFER),
    Sale(Phone("iPhone 16", 128, "Negro", 97, "610", "750", "USD", 36, NORTE),
         31, "Camila Rodríguez", Pay.CARD, installments=6, warranty=6,
         trade_in=TradeIn("iPhone 12", 64, "Negro", 78, "180")),
    Sale(Phone("iPhone 14 Pro", 256, "Morado oscuro", 85, "520", "650", "USD", 33, CENTRO),
         27, "Nicolás Álvarez", Pay.MERCADO_PAGO),
    Sale(Phone("iPhone 17", 256, "Negro", None, "830", "1000", "USD", 25, NORTE),
         20, "Valentina Gómez", Pay.TRANSFER, warranty=6),
    Sale(Phone("iPhone 13", 128, "Medianoche", 83, "410000", "540000", "ARS", 28, CENTRO),
         16, "Sofía Martínez", Pay.CASH),
    Sale(Phone("iPhone 16 Pro", 256, "Titanio natural", 91, "860", "1040", "USD", 18, NORTE),
         12, "Tomás Romero", Pay.CARD, installments=3,
         trade_in=TradeIn("iPhone 13", 128, "Azul", 80, "300")),
    Sale(Phone("iPhone 15 Pro Max", 256, "Titanio azul", 87, "720", "880", "USD", 14, CENTRO),
         8, "Julieta Díaz", Pay.CASH),
    Sale(Phone("iPhone 17 Pro", 256, "Plata", None, "1170", "1380", "USD", 10, SUR),
         4, "Agustín Torres", Pay.TRANSFER, warranty=6),
    Sale(Phone("iPhone 15 Plus", 128, "Amarillo", 89, "500", "620", "USD", 9, CENTRO),
         2, "Florencia Ruiz", Pay.MERCADO_PAGO),
]  # fmt: skip

# Teléfonos ficticios (no son de nadie): se ven en Clientes.
CUSTOMER_PHONES = {
    "Valentina Gómez": "11 5823-4417",
    "Matías Fernández": "11 6390-2154",
    "Camila Rodríguez": "11 4478-9032",
    "Nicolás Álvarez": None,
    "Sofía Martínez": "11 3967-5521",
    "Tomás Romero": "11 5102-7786",
    "Julieta Díaz": "11 6645-0398",
    "Agustín Torres": None,
    "Florencia Ruiz": "11 4219-6673",
}

# (hace cuántos días, descripción, monto, moneda)
EXPENSES = [
    (50, "Alquiler del local", "450000", "ARS"),
    (26, "Cambio de módulo a iPhone en garantía", "45", "USD"),
    (20, "Alquiler del local", "450000", "ARS"),
    (18, "Internet y teléfono", "38000", "ARS"),
    (14, "Fundas y vidrios templados para regalar", "85000", "ARS"),
    (10, "Publicidad en Instagram", "60000", "ARS"),
    (5, "Envíos por moto", "22000", "ARS"),
]


def make_imei(rng: random.Random) -> str:
    """IMEI ficticio con dígito verificador (Luhn) correcto."""
    body = "35" + "".join(str(rng.randint(0, 9)) for _ in range(12))
    total = 0
    for position, char in enumerate(reversed(body)):
        digit = int(char)
        if position % 2 == 0:  # al sumar el verificador, estas posiciones quedan impares
            digit *= 2
            if digit > 9:
                digit -= 9
        total += digit
    return body + str((10 - total % 10) % 10)


def find_business(conn: psycopg.Connection, name: str) -> UUID:
    rows = conn.execute(
        "SELECT id FROM businesses WHERE lower(btrim(name)) = lower(btrim(%s))", (name,)
    ).fetchall()
    if len(rows) != 1:
        found = "ninguno" if not rows else f"{len(rows)}"
        raise SystemExit(f'Negocios con el nombre "{name}": {found}. Debe haber exactamente uno.')
    return rows[0][0]


def ensure_empty(conn: psycopg.Connection, business_id: UUID) -> None:
    for table in TABLES:
        sql = f"SELECT EXISTS (SELECT 1 FROM {table} WHERE business_id = %s)"  # noqa: S608
        if conn.execute(sql, (business_id,)).fetchone()[0]:
            raise SystemExit(f"El negocio ya tiene datos en {table}: no se carga nada.")


def _receive(
    conn: psycopg.Connection, business_id: UUID, phone: Phone, imei: str, today: date
) -> UUID:
    data = DeviceIn(
        brand=IPHONE_BRAND,
        model=phone.model,
        storage_gb=phone.storage_gb,
        color=phone.color,
        battery_health=phone.battery,
        imei=imei,
        cost=Decimal(phone.cost),
        cost_currency=phone.currency,
        price=Decimal(phone.price) if phone.price else None,
        price_currency=phone.currency if phone.price else None,
        received_on=today - timedelta(days=phone.received_ago),
        supplier=phone.supplier,
        ownership=phone.ownership,
    )
    return devices.create_device(conn, business_id, data).id


def load(conn: psycopg.Connection, business_id: UUID, today: date) -> dict[str, int]:
    """Carga todo el ejemplo en `business_id`. Devuelve cuántos registros creó."""
    # Solo para IMEI de ejemplo, siempre los mismos; no es nada de seguridad.
    rng = random.Random(2026)  # noqa: S311

    for phone in STOCK:
        _receive(conn, business_id, phone, make_imei(rng), today)

    customers: dict[str, UUID] = {}
    for sale in SALES:
        device_id = _receive(conn, business_id, sale.phone, make_imei(rng), today)
        known = customers.get(sale.customer)
        trade_in = sale.trade_in and TradeInIn(
            model=sale.trade_in.model,
            storage_gb=sale.trade_in.storage_gb,
            color=sale.trade_in.color,
            battery_health=sale.trade_in.battery,
            imei=make_imei(rng),
            value=Decimal(sale.trade_in.value),
        )
        out = register_sale(
            conn,
            business_id,
            SaleIn(
                device_id=device_id,
                customer_id=known,
                customer=None
                if known
                else CustomerIn(full_name=sale.customer, phone=CUSTOMER_PHONES[sale.customer]),
                sold_on=today - timedelta(days=sale.sold_ago),
                price=Decimal(sale.phone.price),
                currency=sale.phone.currency,
                payment_method=sale.payment,
                installments=sale.installments,
                warranty_months=sale.warranty,
                trade_in=trade_in,
            ),
        )
        customers[sale.customer] = out.customer.id

    for days_ago, description, amount, currency in EXPENSES:
        register_expense(
            conn,
            business_id,
            ExpenseIn(
                spent_on=today - timedelta(days=days_ago),
                description=description,
                amount=Decimal(amount),
                currency=currency,
            ),
        )

    _load_suppliers(conn, business_id, today)
    return {
        "equipos": len(STOCK) + len(SALES) + sum(1 for sale in SALES if sale.trade_in),
        "ventas": len(SALES),
        "clientes": len(customers),
        "gastos": len(EXPENSES),
        "proveedores": 3,
    }


def _load_suppliers(conn: psycopg.Connection, business_id: UUID, today: date) -> None:
    def day(days_ago: int) -> date:
        return today - timedelta(days=days_ago)

    create_supplier(
        conn,
        business_id,
        SupplierCreate(
            name="Importadora Sur",
            phone="11 4002-8830",
            notes="Equipos nuevos sellados. Entrega en 48 h.",
            debt=DebtIn(
                incurred_on=day(6),
                amount=Decimal("3480"),
                currency="USD",
                detail="17 Pro Max, 17 Pro y Air",
            ),
        ),
    )

    norte = create_supplier(
        conn,
        business_id,
        SupplierCreate(name="Distribuidora Norte", phone="11 4785-1290", notes="Usados premium"),
    )
    paid = add_debt(
        conn,
        business_id,
        norte.id,
        DebtIn(
            incurred_on=day(20),
            amount=Decimal("1800"),
            currency="USD",
            detail="16 Pro y 16 Pro Max",
        ),
    )
    # Equipos ya cargados con su costo: el pago no se registra como gasto.
    pay_debt(
        conn, business_id, norte.id, paid.id, PayDebtIn(paid_on=day(10), register_expense=False)
    )
    add_debt(
        conn,
        business_id,
        norte.id,
        DebtIn(
            incurred_on=day(9), amount=Decimal("820"), currency="USD", detail="iPhone 17 Lavanda"
        ),
    )

    create_supplier(
        conn, business_id, SupplierCreate(name="Mayorista Centro", phone="11 5530-6612")
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--business", required=True, help="Nombre del negocio, como en Admin")
    parser.add_argument("--dry-run", action="store_true", help="Probar sin guardar nada")
    args = parser.parse_args()

    url = get_settings().migrations_database_url
    if not url:
        raise SystemExit("Falta MIGRATIONS_DATABASE_URL")
    with psycopg.connect(url) as conn:
        business_id = find_business(conn, args.business)
        ensure_empty(conn, business_id)
        counts = load(conn, business_id, date.today())
        summary = ", ".join(f"{count} {name}" for name, count in counts.items())
        if args.dry_run:
            conn.rollback()
            print(f"Prueba correcta, no se guardó nada: {summary}")
        else:
            print(f'Datos de ejemplo cargados en "{args.business}": {summary}')
