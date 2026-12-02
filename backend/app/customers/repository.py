from uuid import UUID

import psycopg
from psycopg.rows import class_row

from app.customers.models import CustomerIn, CustomerSummary
from app.db import escape_like

SUMMARY_SQL = """
    SELECT c.id, c.full_name, c.phone,
           count(s.id) AS purchases, max(s.sold_on) AS last_purchase_on
    FROM customers c
    LEFT JOIN sales s
        ON s.customer_id = c.id AND s.business_id = c.business_id AND s.voided_at IS NULL
    WHERE c.business_id = %(business_id)s
"""


def create_customer(conn: psycopg.Connection, business_id: UUID, data: CustomerIn) -> UUID:
    return conn.execute(
        "INSERT INTO customers (business_id, full_name, phone) VALUES (%s, %s, %s) RETURNING id",
        (business_id, data.full_name, data.phone),
    ).fetchone()[0]


def exists(conn: psycopg.Connection, business_id: UUID, customer_id: UUID) -> bool:
    row = conn.execute(
        "SELECT 1 FROM customers WHERE business_id = %s AND id = %s", (business_id, customer_id)
    ).fetchone()
    return row is not None


def list_customers(
    conn: psycopg.Connection, business_id: UUID, search: str | None = None
) -> list[CustomerSummary]:
    sql = SUMMARY_SQL
    params: dict[str, object] = {"business_id": business_id}
    if search:
        sql += " AND (c.full_name ILIKE %(contains)s OR c.phone LIKE %(contains)s)"
        params["contains"] = f"%{escape_like(search)}%"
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
