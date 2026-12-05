from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

import psycopg
from psycopg.rows import class_row
from pydantic import BaseModel, computed_field

from app.subscriptions.billing import Billing, billing, month_end, today_in_argentina
from app.types import Currency

BusinessStatus = Literal["active", "suspended"]


class BusinessOut(BaseModel):
    id: UUID
    name: str
    status: BusinessStatus
    created_at: datetime
    owner_name: str | None
    owner_email: str | None
    monthly_fee: Decimal | None
    fee_currency: Currency
    paid_through: date | None

    @computed_field
    @property
    def billing(self) -> Billing:
        return billing(self.paid_through, today_in_argentina())


SELECT_SQL = """
    SELECT b.id, b.name, b.status, b.created_at,
           m.display_name AS owner_name, m.email AS owner_email,
           b.monthly_fee, b.fee_currency, b.paid_through
    FROM businesses b
    LEFT JOIN members m ON m.business_id = b.id AND m.role = 'owner'
"""


def list_businesses(conn: psycopg.Connection) -> list[BusinessOut]:
    with conn.cursor(row_factory=class_row(BusinessOut)) as cur:
        return cur.execute(SELECT_SQL + " ORDER BY b.created_at DESC").fetchall()


def get_business(conn: psycopg.Connection, business_id: UUID) -> BusinessOut | None:
    with conn.cursor(row_factory=class_row(BusinessOut)) as cur:
        return cur.execute(SELECT_SQL + " WHERE b.id = %s", (business_id,)).fetchone()


def insert_business(conn: psycopg.Connection, name: str) -> UUID:
    """El mes del alta va incluido: el primer vencimiento es el del mes siguiente."""
    return conn.execute(
        "INSERT INTO businesses (name, paid_through) VALUES (%s, %s) RETURNING id",
        (name, month_end(today_in_argentina())),
    ).fetchone()[0]


def insert_owner(
    conn: psycopg.Connection, business_id: UUID, user_id: UUID, name: str, email: str
) -> None:
    conn.execute(
        "INSERT INTO members (user_id, business_id, display_name, email, role)"
        " VALUES (%s, %s, %s, %s, 'owner')",
        (user_id, business_id, name, email),
    )


def set_status(conn: psycopg.Connection, business_id: UUID, new_status: BusinessStatus) -> bool:
    """Cambia el estado. Los datos del negocio nunca se borran."""
    row = conn.execute(
        "UPDATE businesses SET status = %s WHERE id = %s RETURNING id", (new_status, business_id)
    ).fetchone()
    return row is not None
