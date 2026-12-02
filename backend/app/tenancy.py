"""Quién consulta: el negocio del usuario y la conexión limitada a ese negocio."""

from collections.abc import Iterator
from typing import Annotated
from uuid import UUID

import psycopg
from fastapi import Depends, HTTPException, Request, status
from psycopg_pool import ConnectionPool

from app.config import Settings, get_settings


def get_current_business_id(settings: Annotated[Settings, Depends(get_settings)]) -> UUID:
    """Negocio del usuario autenticado.

    Provisorio: hasta integrar Supabase Auth se usa DEV_BUSINESS_ID, y solo en
    desarrollo. En cualquier otro entorno la API rechaza el pedido.
    """
    if settings.is_development and settings.dev_business_id:
        return settings.dev_business_id
    raise HTTPException(status.HTTP_401_UNAUTHORIZED, "No autenticado")


def get_tenant_connection(
    request: Request,
    business_id: Annotated[UUID, Depends(get_current_business_id)],
) -> Iterator[psycopg.Connection]:
    """Conexión en una transacción con el negocio fijado para RLS."""
    pool: ConnectionPool = request.app.state.pool
    with pool.connection() as conn:
        conn.execute("SELECT set_config('app.business_id', %s, true)", (str(business_id),))
        yield conn


TenantConnection = Annotated[psycopg.Connection, Depends(get_tenant_connection)]
BusinessId = Annotated[UUID, Depends(get_current_business_id)]
