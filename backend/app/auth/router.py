from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.tenancy import AppSettings, CurrentUser, Membership, get_membership

router = APIRouter(tags=["auth"])


class BusinessInfo(BaseModel):
    name: str
    status: Literal["active", "suspended"]


class MeOut(BaseModel):
    email: str
    name: str
    is_admin: bool
    business: BusinessInfo | None


@router.get("/me")
def me(
    user: CurrentUser,
    settings: AppSettings,
    membership: Annotated[Membership | None, Depends(get_membership)],
) -> MeOut:
    """Datos para el saludo y para decidir qué ve el usuario (negocio, suspensión, admin)."""
    return MeOut(
        email=user.email,
        name=membership.display_name if membership else user.email.split("@")[0],
        is_admin=settings.is_admin(user.email),
        business=BusinessInfo(name=membership.business_name, status=membership.business_status)
        if membership
        else None,
    )
