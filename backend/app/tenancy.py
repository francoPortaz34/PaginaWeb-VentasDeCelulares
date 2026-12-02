"""Quién consulta: el usuario del token, su negocio y la conexión limitada a ese negocio.

Cada conexión que se entrega a un endpoint ya tiene fijado, para RLS, el usuario
y su negocio (o la marca de administrador), dentro de la transacción del request.
"""

from collections.abc import Iterator
from dataclasses import dataclass
from typing import Annotated
from uuid import UUID

import psycopg
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from psycopg_pool import ConnectionPool

from app.auth.tokens import AuthUser, InvalidToken, TokenVerifier
from app.config import Settings

bearer = HTTPBearer(auto_error=False)

NOT_AUTHENTICATED = "Iniciá sesión para continuar"
NO_BUSINESS = "Tu usuario no está asociado a un comercio"
SUSPENDED = "La cuenta del comercio está suspendida"
NOT_ADMIN = "Acceso solo para administradores"


@dataclass(frozen=True)
class Membership:
    business_id: UUID
    display_name: str
    business_name: str
    business_status: str

    @property
    def is_suspended(self) -> bool:
        return self.business_status == "suspended"


def get_app_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_current_user(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> AuthUser:
    verifier: TokenVerifier | None = request.app.state.token_verifier
    if credentials is None or verifier is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, NOT_AUTHENTICATED)
    try:
        return verifier.verify(credentials.credentials)
    except InvalidToken:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, NOT_AUTHENTICATED) from None


CurrentUser = Annotated[AuthUser, Depends(get_current_user)]
AppSettings = Annotated[Settings, Depends(get_app_settings)]


def _set_user(conn: psycopg.Connection, user_id: UUID) -> None:
    conn.execute("SELECT set_config('app.user_id', %s, true)", (str(user_id),))


def find_membership(conn: psycopg.Connection, user_id: UUID) -> Membership | None:
    _set_user(conn, user_id)
    row = conn.execute(
        "SELECT m.business_id, m.display_name, b.name, b.status"
        " FROM members m JOIN businesses b ON b.id = m.business_id"
        " WHERE m.user_id = %s",
        (user_id,),
    ).fetchone()
    return Membership(*row) if row else None


def get_membership(request: Request, user: CurrentUser) -> Membership | None:
    pool: ConnectionPool = request.app.state.pool
    with pool.connection() as conn:
        return find_membership(conn, user.id)


def get_current_business_id(
    membership: Annotated[Membership | None, Depends(get_membership)],
) -> UUID:
    """Negocio del usuario. Rechaza usuarios sin negocio y negocios suspendidos."""
    if membership is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, NO_BUSINESS)
    if membership.is_suspended:
        raise HTTPException(status.HTTP_403_FORBIDDEN, SUSPENDED)
    return membership.business_id


def get_tenant_connection(
    request: Request,
    user: CurrentUser,
    business_id: Annotated[UUID, Depends(get_current_business_id)],
) -> Iterator[psycopg.Connection]:
    """Conexión en una transacción con el usuario y su negocio fijados para RLS."""
    pool: ConnectionPool = request.app.state.pool
    with pool.connection() as conn:
        _set_user(conn, user.id)
        conn.execute("SELECT set_config('app.business_id', %s, true)", (str(business_id),))
        yield conn


def get_admin_connection(
    request: Request, user: CurrentUser, settings: AppSettings
) -> Iterator[psycopg.Connection]:
    """Conexión con la marca de administrador, solo para los correos configurados."""
    if not settings.is_admin(user.email):
        raise HTTPException(status.HTTP_403_FORBIDDEN, NOT_ADMIN)
    pool: ConnectionPool = request.app.state.pool
    with pool.connection() as conn:
        _set_user(conn, user.id)
        conn.execute("SELECT set_config('app.is_admin', 'true', true)")
        yield conn


TenantConnection = Annotated[psycopg.Connection, Depends(get_tenant_connection)]
AdminConnection = Annotated[psycopg.Connection, Depends(get_admin_connection)]
BusinessId = Annotated[UUID, Depends(get_current_business_id)]
