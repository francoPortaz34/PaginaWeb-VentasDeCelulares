"""Consultas de equipos.

RLS ya limita todo al negocio fijado en la conexión; además cada consulta filtra
por business_id de forma explícita. Los nombres de columna que se interpolan son
constantes del código, nunca datos del usuario.
"""

from uuid import UUID

import psycopg
from psycopg.rows import class_row

from app.db import escape_like
from app.devices.models import DeviceIn, DeviceOut, DeviceStatus

COLUMNS = (
    "id, brand, model, storage_gb, color, battery_health, imei, cost, cost_currency,"
    " price, price_currency, received_on, supplier, notes, ownership, status"
)
WRITABLE = list(DeviceIn.model_fields)


def list_devices(
    conn: psycopg.Connection,
    business_id: UUID,
    status: DeviceStatus | None = None,
    search: str | None = None,
) -> list[DeviceOut]:
    sql = f"SELECT {COLUMNS} FROM devices WHERE business_id = %(business_id)s"  # noqa: S608
    params: dict[str, object] = {"business_id": business_id}
    if status:
        sql += " AND status = %(status)s"
        params["status"] = status
    if search:
        sql += (
            " AND (imei LIKE %(prefix)s"
            " OR (brand || ' ' || model) ILIKE %(contains)s"
            " OR supplier ILIKE %(contains)s)"
        )
        escaped = escape_like(search)
        params |= {"prefix": f"{escaped}%", "contains": f"%{escaped}%"}
    sql += " ORDER BY created_at DESC, id"

    with conn.cursor(row_factory=class_row(DeviceOut)) as cur:
        return cur.execute(sql, params).fetchall()


def get_device(conn: psycopg.Connection, business_id: UUID, device_id: UUID) -> DeviceOut | None:
    with conn.cursor(row_factory=class_row(DeviceOut)) as cur:
        return cur.execute(
            f"SELECT {COLUMNS} FROM devices WHERE business_id = %s AND id = %s",  # noqa: S608
            (business_id, device_id),
        ).fetchone()


def find_by_imei(conn: psycopg.Connection, business_id: UUID, imei: str) -> DeviceOut | None:
    with conn.cursor(row_factory=class_row(DeviceOut)) as cur:
        return cur.execute(
            f"SELECT {COLUMNS} FROM devices WHERE business_id = %s AND imei = %s",  # noqa: S608
            (business_id, imei),
        ).fetchone()


def reopen_device(
    conn: psycopg.Connection, business_id: UUID, device_id: UUID, data: DeviceIn
) -> DeviceOut:
    """Vuelve a poner en stock un equipo vendido o dado de baja, con datos nuevos."""
    assignments = ", ".join(f"{name} = %({name})s" for name in WRITABLE)
    with conn.cursor(row_factory=class_row(DeviceOut)) as cur:
        return cur.execute(
            f"UPDATE devices SET {assignments}, status = 'available'"  # noqa: S608
            f" WHERE business_id = %(business_id)s AND id = %(id)s RETURNING {COLUMNS}",
            {"business_id": business_id, "id": device_id, **data.model_dump()},
        ).fetchone()


def create_device(conn: psycopg.Connection, business_id: UUID, data: DeviceIn) -> DeviceOut:
    columns = ", ".join(WRITABLE)
    values = ", ".join(f"%({name})s" for name in WRITABLE)
    with conn.cursor(row_factory=class_row(DeviceOut)) as cur:
        return cur.execute(
            f"INSERT INTO devices (business_id, {columns})"  # noqa: S608
            f" VALUES (%(business_id)s, {values}) RETURNING {COLUMNS}",
            {"business_id": business_id, **data.model_dump()},
        ).fetchone()


def update_device(
    conn: psycopg.Connection, business_id: UUID, device_id: UUID, data: DeviceIn
) -> DeviceOut | None:
    assignments = ", ".join(f"{name} = %({name})s" for name in WRITABLE)
    with conn.cursor(row_factory=class_row(DeviceOut)) as cur:
        return cur.execute(
            f"UPDATE devices SET {assignments}"  # noqa: S608
            f" WHERE business_id = %(business_id)s AND id = %(id)s RETURNING {COLUMNS}",
            {"business_id": business_id, "id": device_id, **data.model_dump()},
        ).fetchone()


def mark_sold(conn: psycopg.Connection, business_id: UUID, device_id: UUID) -> DeviceOut | None:
    """Pasa a vendido un equipo disponible y con precio; si no, no cambia nada."""
    with conn.cursor(row_factory=class_row(DeviceOut)) as cur:
        return cur.execute(
            f"UPDATE devices SET status = 'sold'"  # noqa: S608
            f" WHERE business_id = %s AND id = %s AND status = 'available'"
            f" AND price IS NOT NULL RETURNING {COLUMNS}",
            (business_id, device_id),
        ).fetchone()


def change_status(
    conn: psycopg.Connection,
    business_id: UUID,
    device_id: UUID,
    from_status: DeviceStatus,
    to_status: DeviceStatus,
) -> DeviceOut | None:
    """Cambia el estado solo si el equipo está en `from_status` (evita carreras)."""
    with conn.cursor(row_factory=class_row(DeviceOut)) as cur:
        return cur.execute(
            f"UPDATE devices SET status = %s"  # noqa: S608
            f" WHERE business_id = %s AND id = %s AND status = %s RETURNING {COLUMNS}",
            (to_status, business_id, device_id, from_status),
        ).fetchone()
