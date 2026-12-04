from datetime import date
from decimal import Decimal
from uuid import UUID

import psycopg
from psycopg.rows import dict_row

from app.db import escape_like
from app.devices.models import DeviceOut
from app.sales.models import SaleIn, SaleOut

SELECT_SQL = """
    SELECT s.id, s.number, s.sold_on, s.price, s.currency, s.cost, s.cost_currency, s.exchange_rate,
           s.payment_method, s.installments, nullif(s.warranty_months, 0) AS warranty_months,
           s.notes, s.voided_at, s.void_reason,
           d.id AS device_id, d.brand, d.model, d.storage_gb, d.color, d.battery_health, d.imei,
           c.id AS customer_id, c.full_name, c.phone
    FROM sales s
    JOIN devices d ON d.id = s.device_id AND d.business_id = s.business_id
    JOIN customers c ON c.id = s.customer_id AND c.business_id = s.business_id
    WHERE s.business_id = %(business_id)s
"""
DEVICE_FIELDS = ("brand", "model", "storage_gb", "color", "battery_health", "imei")
ORDER_SQL = " ORDER BY s.sold_on DESC, s.created_at DESC"


def _to_sale(row: dict) -> SaleOut:
    return SaleOut(
        **row,
        device={
            "id": row["device_id"],
            **{k: row[k] for k in DEVICE_FIELDS},
        },
        customer={
            "id": row["customer_id"],
            "full_name": row["full_name"],
            "phone": row["phone"],
        },
    )


def list_sales(
    conn: psycopg.Connection,
    business_id: UUID,
    *,
    search: str | None = None,
    customer_id: UUID | None = None,
    since: date | None = None,
    until: date | None = None,
) -> list[SaleOut]:
    sql = SELECT_SQL
    params: dict[str, object] = {"business_id": business_id}
    if search:
        sql += (
            " AND (c.full_name ILIKE %(contains)s"
            " OR d.imei LIKE %(prefix)s OR (d.brand || ' ' || d.model) ILIKE %(contains)s)"
        )
        escaped = escape_like(search)
        params |= {"contains": f"%{escaped}%", "prefix": f"{escaped}%"}
    if customer_id:
        sql += " AND s.customer_id = %(customer_id)s"
        params["customer_id"] = customer_id
    if since:
        sql += " AND s.sold_on >= %(since)s"
        params["since"] = since
    if until:
        sql += " AND s.sold_on <= %(until)s"
        params["until"] = until

    with conn.cursor(row_factory=dict_row) as cur:
        return [_to_sale(row) for row in cur.execute(sql + ORDER_SQL, params)]


def get_sale(conn: psycopg.Connection, business_id: UUID, sale_id: UUID) -> SaleOut | None:
    with conn.cursor(row_factory=dict_row) as cur:
        row = cur.execute(
            SELECT_SQL + " AND s.id = %(id)s", {"business_id": business_id, "id": sale_id}
        ).fetchone()
    return _to_sale(row) if row else None


def insert_sale(
    conn: psycopg.Connection,
    business_id: UUID,
    data: SaleIn,
    device: DeviceOut,
    customer_id: UUID,
    exchange_rate: Decimal,
) -> UUID:
    """Guarda la venta copiando el costo del equipo y la cotización del momento."""
    return conn.execute(
        "INSERT INTO sales (business_id, device_id, customer_id, sold_on, price, currency,"
        " cost, cost_currency, exchange_rate, payment_method, installments,"
        " warranty_months, notes)"
        " VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id",
        (
            business_id,
            device.id,
            customer_id,
            data.sold_on,
            data.price,
            data.currency,
            device.cost,
            device.cost_currency,
            exchange_rate,
            data.payment_method,
            data.installments,
            data.warranty_months or 0,
            data.notes,
        ),
    ).fetchone()[0]


def mark_voided(
    conn: psycopg.Connection, business_id: UUID, sale_id: UUID, reason: str | None
) -> UUID | None:
    """Anula la venta si no estaba anulada. Devuelve el id del equipo vendido."""
    row = conn.execute(
        "UPDATE sales SET voided_at = now(), void_reason = %s"
        " WHERE business_id = %s AND id = %s AND voided_at IS NULL RETURNING device_id",
        (reason, business_id, sale_id),
    ).fetchone()
    return row[0] if row else None


def business_name(conn: psycopg.Connection, business_id: UUID) -> str:
    return conn.execute("SELECT name FROM businesses WHERE id = %s", (business_id,)).fetchone()[0]
