"""Quién consulta: el usuario del token, su negocio y la conexión limitada a ese negocio.

Cada conexión que se entrega a un endpoint ya tiene fijado, para RLS, el usuario
y su negocio (o la marca de administrador), dentro de la transacción del request.
"""

from collections.abc import Iterator
from dataclasses import dataclass
from datetime import date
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
    # Próximo vencimiento de la suscripción y si todavía está en la prueba gratis.
    next_due_on: date
    in_trial: bool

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


# Además fija el negocio para RLS (solo si el usuario es miembro de uno). La base
# está lejos (~200 ms por viaje): todo se resuelve en un único viaje, ver find_membership.
MEMBERSHIP_SQL = """
    SELECT m.business_id, m.display_name, b.name, b.status, b.next_due_on, b.in_trial,
           set_config('app.business_id', m.business_id::text, true)
    FROM members m JOIN businesses b ON b.id = m.business_id
    WHERE m.user_id = %s
"""


def find_membership(conn: psycopg.Connection, user_id: UUID) -> Membership | None:
    """Negocio del usuario. Deja fijados en la transacción el usuario y su negocio.

    Las dos consultas van juntas en un pipeline (un solo viaje a la base); la
    segunda ya corre con el usuario fijado, que es lo que pide RLS en members.
    """
    with conn.pipeline():
        _set_user(conn, user_id)
        cursor = conn.execute(MEMBERSHIP_SQL, (user_id,))
    row = cursor.fetchone()
    return Membership(*row[:6]) if row else None


def get_membership(request: Request, user: CurrentUser) -> Membership | None:
    pool: ConnectionPool = request.app.state.pool
    with pool.connection() as conn:
        return find_membership(conn, user.id)


@dataclass(frozen=True)
class Tenant:
    conn: psycopg.Connection
    business_id: UUID


def _tenant(request: Request, user: AuthUser, *, allow_suspended: bool) -> Iterator[Tenant]:
    pool: ConnectionPool = request.app.state.pool
    with pool.connection() as conn:
        membership = find_membership(conn, user.id)
        if membership is None:
            raise HTTPException(status.HTTP_403_FORBIDDEN, NO_BUSINESS)
        if membership.is_suspended and not allow_suspended:
            raise HTTPException(status.HTTP_403_FORBIDDEN, SUSPENDED)
        yield Tenant(conn, membership.business_id)


def get_tenant(request: Request, user: CurrentUser) -> Iterator[Tenant]:
    """Una sola conexión por request: en una transacción, con el usuario y su negocio
    fijados para RLS. Rechaza usuarios sin negocio y negocios suspendidos."""
    yield from _tenant(request, user, allow_suspended=False)


def get_account_tenant(request: Request, user: CurrentUser) -> Iterator[Tenant]:
    """Como get_tenant, pero deja pasar al negocio suspendido: es lo único que puede
    ver, para saber cuánto debe y cómo pagar ("Mi cuenta")."""
    yield from _tenant(request, user, allow_suspended=True)


def get_current_business_id(tenant: Annotated[Tenant, Depends(get_tenant)]) -> UUID:
    return tenant.business_id


def get_tenant_connection(tenant: Annotated[Tenant, Depends(get_tenant)]) -> psycopg.Connection:
    """Conexión de la transacción del request (FastAPI resuelve get_tenant una sola vez)."""
    return tenant.conn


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
AccountTenant = Annotated[Tenant, Depends(get_account_tenant)]
