from datetime import date
from uuid import UUID

import psycopg
from psycopg.rows import class_row

from app.db import escape_like
from app.suppliers.models import DebtIn, DebtOut, SupplierIn, SupplierOut

SUPPLIER_SQL = """
    SELECT s.id, s.name, s.phone, s.notes,
           coalesce(sum(d.amount) FILTER (WHERE d.currency = 'ARS'), 0) AS pending_ars,
           coalesce(sum(d.amount) FILTER (WHERE d.currency = 'USD'), 0) AS pending_usd,
           count(d.id)::int AS pending_debts
    FROM suppliers s
    LEFT JOIN supplier_debts d
        ON d.supplier_id = s.id AND d.paid_on IS NULL AND d.voided_at IS NULL
    WHERE s.business_id = %(business_id)s AND s.removed_at IS NULL
"""
GROUP_SQL = " GROUP BY s.id"

DEBT_SQL = """
    SELECT id, supplier_id, incurred_on, amount, currency, detail, paid_on, expense_id
    FROM supplier_debts
    WHERE business_id = %(business_id)s AND voided_at IS NULL
"""


def list_suppliers(
    conn: psycopg.Connection, business_id: UUID, search: str | None = None
) -> list[SupplierOut]:
    sql = SUPPLIER_SQL
    params: dict[str, object] = {"business_id": business_id}
    if search:
        sql += " AND (s.name ILIKE %(contains)s OR s.phone ILIKE %(contains)s)"
        params["contains"] = f"%{escape_like(search)}%"
    with conn.cursor(row_factory=class_row(SupplierOut)) as cur:
        return cur.execute(sql + GROUP_SQL + " ORDER BY lower(s.name)", params).fetchall()


def get_supplier(
    conn: psycopg.Connection, business_id: UUID, supplier_id: UUID
) -> SupplierOut | None:
    with conn.cursor(row_factory=class_row(SupplierOut)) as cur:
        return cur.execute(
            SUPPLIER_SQL + " AND s.id = %(id)s" + GROUP_SQL,
            {"business_id": business_id, "id": supplier_id},
        ).fetchone()


def insert_supplier(conn: psycopg.Connection, business_id: UUID, data: SupplierIn) -> UUID:
    return conn.execute(
        "INSERT INTO suppliers (business_id, name, phone, notes) VALUES (%s, %s, %s, %s)"
        " RETURNING id",
        (business_id, data.name, data.phone, data.notes),
    ).fetchone()[0]


def update_supplier(
    conn: psycopg.Connection, business_id: UUID, supplier_id: UUID, data: SupplierIn
) -> bool:
    row = conn.execute(
        "UPDATE suppliers SET name = %s, phone = %s, notes = %s"
        " WHERE business_id = %s AND id = %s AND removed_at IS NULL RETURNING id",
        (data.name, data.phone, data.notes, business_id, supplier_id),
    ).fetchone()
    return row is not None


def mark_removed(conn: psycopg.Connection, business_id: UUID, supplier_id: UUID) -> None:
    conn.execute(
        "UPDATE suppliers SET removed_at = now() WHERE business_id = %s AND id = %s",
        (business_id, supplier_id),
    )


def list_debts(conn: psycopg.Connection, business_id: UUID, supplier_id: UUID) -> list[DebtOut]:
    """Pendientes primero; después, las pagadas. Las más recientes arriba."""
    with conn.cursor(row_factory=class_row(DebtOut)) as cur:
        return cur.execute(
            DEBT_SQL + " AND supplier_id = %(supplier_id)s"
            " ORDER BY paid_on IS NOT NULL, coalesce(paid_on, incurred_on) DESC, created_at DESC",
            {"business_id": business_id, "supplier_id": supplier_id},
        ).fetchall()


def get_debt(
    conn: psycopg.Connection,
    business_id: UUID,
    supplier_id: UUID,
    debt_id: UUID,
    *,
    for_update: bool = False,
) -> DebtOut | None:
    """Con `for_update`, bloquea la deuda hasta el fin de la transacción: dos pagos
    simultáneos de la misma deuda no registran dos gastos."""
    lock = " FOR UPDATE" if for_update else ""
    with conn.cursor(row_factory=class_row(DebtOut)) as cur:
        return cur.execute(
            DEBT_SQL + " AND supplier_id = %(supplier_id)s AND id = %(id)s" + lock,
            {"business_id": business_id, "supplier_id": supplier_id, "id": debt_id},
        ).fetchone()


def insert_debt(
    conn: psycopg.Connection, business_id: UUID, supplier_id: UUID, data: DebtIn
) -> UUID:
    return conn.execute(
        "INSERT INTO supplier_debts (business_id, supplier_id, incurred_on, amount, currency,"
        " detail) VALUES (%s, %s, %s, %s, %s, %s) RETURNING id",
        (business_id, supplier_id, data.incurred_on, data.amount, data.currency, data.detail),
    ).fetchone()[0]


def update_debt(conn: psycopg.Connection, business_id: UUID, debt_id: UUID, data: DebtIn) -> None:
    conn.execute(
        "UPDATE supplier_debts SET incurred_on = %s, amount = %s, currency = %s, detail = %s"
        " WHERE business_id = %s AND id = %s",
        (data.incurred_on, data.amount, data.currency, data.detail, business_id, debt_id),
    )


def mark_paid(
    conn: psycopg.Connection,
    business_id: UUID,
    debt_id: UUID,
    paid_on: date,
    expense_id: UUID | None,
) -> None:
    conn.execute(
        "UPDATE supplier_debts SET paid_on = %s, expense_id = %s"
        " WHERE business_id = %s AND id = %s",
        (paid_on, expense_id, business_id, debt_id),
    )


def mark_voided(conn: psycopg.Connection, business_id: UUID, debt_id: UUID) -> None:
    conn.execute(
        "UPDATE supplier_debts SET voided_at = now() WHERE business_id = %s AND id = %s",
        (business_id, debt_id),
    )
