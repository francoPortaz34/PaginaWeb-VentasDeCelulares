from datetime import date
from decimal import Decimal
from uuid import UUID

import psycopg
from psycopg.rows import class_row

from app.db import escape_like
from app.expenses.models import ExpenseIn, ExpenseOut

SELECT_SQL = """
    SELECT id, spent_on, description, amount, currency, exchange_rate, voided_at, void_reason
    FROM expenses
    WHERE business_id = %(business_id)s
"""
ORDER_SQL = " ORDER BY spent_on DESC, created_at DESC"


def list_expenses(
    conn: psycopg.Connection,
    business_id: UUID,
    *,
    search: str | None = None,
    since: date | None = None,
    until: date | None = None,
) -> list[ExpenseOut]:
    sql = SELECT_SQL
    params: dict[str, object] = {"business_id": business_id}
    if search:
        sql += " AND description ILIKE %(contains)s"
        params["contains"] = f"%{escape_like(search)}%"
    if since:
        sql += " AND spent_on >= %(since)s"
        params["since"] = since
    if until:
        sql += " AND spent_on <= %(until)s"
        params["until"] = until

    with conn.cursor(row_factory=class_row(ExpenseOut)) as cur:
        return cur.execute(sql + ORDER_SQL, params).fetchall()


def get_expense(conn: psycopg.Connection, business_id: UUID, expense_id: UUID) -> ExpenseOut | None:
    with conn.cursor(row_factory=class_row(ExpenseOut)) as cur:
        return cur.execute(
            SELECT_SQL + " AND id = %(id)s", {"business_id": business_id, "id": expense_id}
        ).fetchone()


def insert_expense(
    conn: psycopg.Connection, business_id: UUID, data: ExpenseIn, exchange_rate: Decimal
) -> UUID:
    return conn.execute(
        "INSERT INTO expenses (business_id, spent_on, description, amount, currency,"
        " exchange_rate) VALUES (%s, %s, %s, %s, %s, %s) RETURNING id",
        (business_id, data.spent_on, data.description, data.amount, data.currency, exchange_rate),
    ).fetchone()[0]


def update_expense(
    conn: psycopg.Connection,
    business_id: UUID,
    expense_id: UUID,
    data: ExpenseIn,
    exchange_rate: Decimal,
) -> bool:
    """Modifica un gasto no anulado. False si no existe o está anulado."""
    row = conn.execute(
        "UPDATE expenses SET spent_on = %s, description = %s, amount = %s, currency = %s,"
        " exchange_rate = %s"
        " WHERE business_id = %s AND id = %s AND voided_at IS NULL RETURNING id",
        (
            data.spent_on,
            data.description,
            data.amount,
            data.currency,
            exchange_rate,
            business_id,
            expense_id,
        ),
    ).fetchone()
    return row is not None


def mark_voided(
    conn: psycopg.Connection, business_id: UUID, expense_id: UUID, reason: str | None
) -> bool:
    """Anula el gasto si no estaba anulado."""
    row = conn.execute(
        "UPDATE expenses SET voided_at = now(), void_reason = %s"
        " WHERE business_id = %s AND id = %s AND voided_at IS NULL RETURNING id",
        (reason, business_id, expense_id),
    ).fetchone()
    return row is not None
