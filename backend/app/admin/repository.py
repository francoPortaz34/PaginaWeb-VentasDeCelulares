from datetime import datetime
from typing import Literal
from uuid import UUID

import psycopg
from psycopg.rows import class_row
from pydantic import BaseModel

BusinessStatus = Literal["active", "suspended"]


class BusinessOut(BaseModel):
    id: UUID
    name: str
    status: BusinessStatus
    created_at: datetime
    owner_name: str | None
    owner_email: str | None


SELECT_SQL = """
    SELECT b.id, b.name, b.status, b.created_at,
           m.display_name AS owner_name, m.email AS owner_email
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
    return conn.execute(
        "INSERT INTO businesses (name) VALUES (%s) RETURNING id", (name,)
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
