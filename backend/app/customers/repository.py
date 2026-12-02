from uuid import UUID

import psycopg
from psycopg.rows import class_row

from app.customers.models import CustomerIn, CustomerOut, CustomerSummary
from app.db import escape_like

SUMMARY_SQL = """
    SELECT c.id, c.full_name, c.document_id, c.email, c.phone,
           count(s.id) AS purchases, max(s.sold_on) AS last_purchase_on
    FROM customers c
    LEFT JOIN sales s
        ON s.customer_id = c.id AND s.business_id = c.business_id AND s.voided_at IS NULL
    WHERE c.business_id = %(business_id)s
"""


def upsert_by_document(conn: psycopg.Connection, business_id: UUID, data: CustomerIn) -> UUID:
    """Registra el cliente o, si el DNI ya existe, actualiza sus datos con los últimos."""
    return conn.execute(
        "INSERT INTO customers (business_id, full_name, document_id, email, phone)"
        " VALUES (%(business_id)s, %(full_name)s, %(document_id)s, %(email)s, %(phone)s)"
        " ON CONFLICT (business_id, document_id) DO UPDATE SET"
        " full_name = EXCLUDED.full_name, email = EXCLUDED.email, phone = EXCLUDED.phone"
        " RETURNING id",
        {"business_id": business_id, **data.model_dump()},
    ).fetchone()[0]


def find_by_document(
    conn: psycopg.Connection, business_id: UUID, document_id: str
) -> CustomerOut | None:
    with conn.cursor(row_factory=class_row(CustomerOut)) as cur:
        return cur.execute(
            "SELECT id, full_name, document_id, email, phone FROM customers"
            " WHERE business_id = %s AND document_id = %s",
            (business_id, document_id),
        ).fetchone()


def list_customers(
    conn: psycopg.Connection, business_id: UUID, search: str | None = None
) -> list[CustomerSummary]:
    sql = SUMMARY_SQL
    params: dict[str, object] = {"business_id": business_id}
    if search:
        sql += (
            " AND (c.full_name ILIKE %(contains)s OR c.document_id LIKE %(prefix)s"
            " OR c.email ILIKE %(contains)s OR c.phone LIKE %(contains)s)"
        )
        escaped = escape_like(search)
        params |= {"contains": f"%{escaped}%", "prefix": f"{escaped}%"}
    sql += " GROUP BY c.id ORDER BY lower(c.full_name)"

    with conn.cursor(row_factory=class_row(CustomerSummary)) as cur:
        return cur.execute(sql, params).fetchall()


def get_customer(
    conn: psycopg.Connection, business_id: UUID, customer_id: UUID
) -> CustomerSummary | None:
    with conn.cursor(row_factory=class_row(CustomerSummary)) as cur:
        return cur.execute(
            SUMMARY_SQL + " AND c.id = %(id)s GROUP BY c.id",
            {"business_id": business_id, "id": customer_id},
        ).fetchone()
