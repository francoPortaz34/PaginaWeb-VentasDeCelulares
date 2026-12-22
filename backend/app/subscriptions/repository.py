"""SQL de la suscripción: cuota y pagos de cada comercio, y datos para cobrar."""

from datetime import date
from decimal import Decimal
from uuid import UUID

import psycopg
from psycopg.rows import class_row
from pydantic import BaseModel

from app.types import Currency


class Subscription(BaseModel):
    business_name: str
    status: str
    monthly_fee: Decimal | None
    fee_currency: Currency
    next_due_on: date
    in_trial: bool


class Payment(BaseModel):
    id: UUID
    paid_on: date
    amount: Decimal
    currency: Currency
    # Vencimiento que pagó: cubre desde ese día hasta el mismo día del mes siguiente.
    covers_from: date
    note: str | None


class PaymentSettings(BaseModel):
    alias: str | None
    cbu: str | None
    holder: str | None
    whatsapp: str | None


def get_subscription(conn: psycopg.Connection, business_id: UUID) -> Subscription | None:
    with conn.cursor(row_factory=class_row(Subscription)) as cur:
        return cur.execute(
            "SELECT name AS business_name, status, monthly_fee, fee_currency, next_due_on,"
            " in_trial FROM businesses WHERE id = %s",
            (business_id,),
        ).fetchone()


def list_payments(conn: psycopg.Connection, business_id: UUID) -> list[Payment]:
    with conn.cursor(row_factory=class_row(Payment)) as cur:
        return cur.execute(
            "SELECT id, paid_on, amount, currency, covers_from, note FROM subscription_payments"
            " WHERE business_id = %s ORDER BY covers_from DESC, created_at DESC",
            (business_id,),
        ).fetchall()


def insert_payment(
    conn: psycopg.Connection,
    business_id: UUID,
    *,
    paid_on: date,
    amount: Decimal,
    currency: Currency,
    note: str | None,
) -> date:
    """Registra el pago del vencimiento actual y corre el vencimiento un mes: el mismo
    día del mes siguiente o, si ese mes no lo tiene, su último día (31/1 → 28/2).
    Termina la prueba gratis. Devuelve el vencimiento que quedó pago."""
    due = conn.execute(
        "SELECT next_due_on FROM businesses WHERE id = %s FOR UPDATE", (business_id,)
    ).fetchone()[0]
    conn.execute(
        "INSERT INTO subscription_payments"
        " (business_id, paid_on, amount, currency, covers_from, note)"
        " VALUES (%s, %s, %s, %s, %s, %s)",
        (business_id, paid_on, amount, currency, due, note),
    )
    conn.execute(
        "UPDATE businesses SET next_due_on = (next_due_on + interval '1 month')::date,"
        " in_trial = false WHERE id = %s",
        (business_id,),
    )
    return due


def set_due_date(conn: psycopg.Connection, business_id: UUID, due: date) -> bool:
    row = conn.execute(
        "UPDATE businesses SET next_due_on = %s WHERE id = %s RETURNING id", (due, business_id)
    ).fetchone()
    return row is not None


def set_fee(
    conn: psycopg.Connection, business_id: UUID, fee: Decimal | None, currency: Currency
) -> bool:
    row = conn.execute(
        "UPDATE businesses SET monthly_fee = %s, fee_currency = %s WHERE id = %s RETURNING id",
        (fee, currency, business_id),
    ).fetchone()
    return row is not None


def get_payment_settings(conn: psycopg.Connection) -> PaymentSettings:
    with conn.cursor(row_factory=class_row(PaymentSettings)) as cur:
        return cur.execute("SELECT alias, cbu, holder, whatsapp FROM payment_settings").fetchone()


def update_payment_settings(conn: psycopg.Connection, data: PaymentSettings) -> PaymentSettings:
    with conn.cursor(row_factory=class_row(PaymentSettings)) as cur:
        return cur.execute(
            "UPDATE payment_settings SET alias = %(alias)s, cbu = %(cbu)s,"
            " holder = %(holder)s, whatsapp = %(whatsapp)s"
            " RETURNING alias, cbu, holder, whatsapp",
            data.model_dump(),
        ).fetchone()


def rename_current_business(conn: psycopg.Connection, name: str) -> str:
    """Cambia el nombre del negocio fijado en la transacción (ver migración 0012)."""
    return conn.execute("SELECT rename_current_business(%s)", (name,)).fetchone()[0]
