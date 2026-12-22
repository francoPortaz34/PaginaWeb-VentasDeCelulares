"""Panel de administración: alta, suspensión y reactivación de comercios.

Es la única vía para crear cuentas: el registro público está desactivado en
Supabase y el backend no expone ningún otro endpoint de alta.
"""

import logging
from datetime import date
from typing import Annotated
from uuid import UUID

import psycopg
from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, StringConstraints

from app.admin import repository
from app.admin.repository import BusinessOut, BusinessStatus
from app.auth.supabase_admin import InviteFailed, SupabaseAdmin, UserAlreadyExists
from app.subscriptions.billing import first_due_date, today_in_argentina
from app.tenancy import AdminConnection, AppSettings
from app.types import RequiredText

router = APIRouter(prefix="/admin", tags=["admin"])
logger = logging.getLogger(__name__)

NOT_FOUND = "Comercio no encontrado"


class BusinessIn(BaseModel):
    business_name: RequiredText
    owner_name: RequiredText
    owner_email: Annotated[EmailStr, StringConstraints(to_lower=True)]
    # Fin de la prueba gratis. Sin fecha, la prueba dura TRIAL_DAYS desde hoy.
    first_due_on: date | None = None


@router.get("/businesses")
def list_businesses(conn: AdminConnection) -> list[BusinessOut]:
    return repository.list_businesses(conn)


@router.post("/businesses", status_code=status.HTTP_201_CREATED)
def create_business(
    data: BusinessIn, conn: AdminConnection, settings: AppSettings, request: Request
) -> BusinessOut:
    """Crea el comercio e invita al dueño por correo para que defina su contraseña.
    Si la invitación falla, la transacción se revierte y no queda el comercio."""
    supabase: SupabaseAdmin | None = request.app.state.supabase_admin
    if supabase is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Falta configurar Supabase")

    first_due_on = data.first_due_on or first_due_date(today_in_argentina())
    business_id = repository.insert_business(conn, data.business_name, first_due_on)
    try:
        user_id = supabase.invite(
            data.owner_email, data.owner_name, redirect_to=f"{settings.app_url}/definir-clave"
        )
    except UserAlreadyExists:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Ya existe un usuario con ese correo"
        ) from None
    except InviteFailed as error:
        logger.error("Supabase rechazó la invitación: %s", error)
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            f"No se pudo enviar la invitación ({error}). Revisá la configuración de correo.",
        ) from None
    repository.insert_owner(conn, business_id, user_id, data.owner_name, data.owner_email)
    return repository.get_business(conn, business_id)


@router.post("/businesses/{business_id}/suspend")
def suspend(business_id: UUID, conn: AdminConnection) -> BusinessOut:
    return _change_status(conn, business_id, "suspended")


@router.post("/businesses/{business_id}/reactivate")
def reactivate(business_id: UUID, conn: AdminConnection) -> BusinessOut:
    return _change_status(conn, business_id, "active")


def _change_status(
    conn: psycopg.Connection, business_id: UUID, new_status: BusinessStatus
) -> BusinessOut:
    if not repository.set_status(conn, business_id, new_status):
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND)
    return repository.get_business(conn, business_id)
