"""SQL de la suscripción: cuota y pagos de cada comercio, y datos para cobrar."""

from datetime import date
from decimal import Decimal
from uuid import UUID

import psycopg
from psycopg.rows import class_row
from pydantic import BaseModel

from app.subscriptions.billing import month_end
from app.types import Currency


class Subscription(BaseModel):
    business_name: str
    status: str
    monthly_fee: Decimal | None
    fee_currency: Currency
    paid_through: date | None


class Payment(BaseModel):
    id: UUID
    paid_on: date
    amount: Decimal
    currency: Currency
    month: date
    note: str | None


class PaymentSettings(BaseModel):
    alias: str | None
    cbu: str | None
    holder: str | None
    whatsapp: str | None


def get_subscription(conn: psycopg.Connection, business_id: UUID) -> Subscription | None:
    with conn.cursor(row_factory=class_row(Subscription)) as cur:
        return cur.execute(
            "SELECT name AS business_name, status, monthly_fee, fee_currency, paid_through"
            " FROM businesses WHERE id = %s",
            (business_id,),
        ).fetchone()


def list_payments(conn: psycopg.Connection, business_id: UUID) -> list[Payment]:
    with conn.cursor(row_factory=class_row(Payment)) as cur:
        return cur.execute(
            "SELECT id, paid_on, amount, currency, month, note FROM subscription_payments"
            " WHERE business_id = %s ORDER BY month DESC, created_at DESC",
            (business_id,),
        ).fetchall()


def insert_payment(
    conn: psycopg.Connection,
    business_id: UUID,
    *,
    paid_on: date,
    amount: Decimal,
    currency: Currency,
    month: date,
    note: str | None,
) -> None:
    """Registra el pago y corre el vencimiento hasta el fin del mes que cubre (nunca
    para atrás: pagar un mes viejo no borra meses ya cubiertos)."""
    conn.execute(
        "INSERT INTO subscription_payments (business_id, paid_on, amount, currency, month, note)"
        " VALUES (%s, %s, %s, %s, %s, %s)",
        (business_id, paid_on, amount, currency, month, note),
    )
    conn.execute(
        "UPDATE businesses SET paid_through = greatest(coalesce(paid_through, %(end)s), %(end)s)"
        " WHERE id = %(id)s",
        {"end": month_end(month), "id": business_id},
    )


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
