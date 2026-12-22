"""Suscripción mensual: "Mi cuenta" para el comercio y la gestión de cobros para el
administrador (cuota, pagos y datos para cobrar)."""

from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field, StringConstraints, computed_field

from app.admin import repository as admin_repository
from app.admin.repository import BusinessOut
from app.subscriptions import repository
from app.subscriptions.billing import Billing, billing, today_in_argentina
from app.subscriptions.repository import Payment, PaymentSettings, Subscription
from app.tenancy import AccountTenant, AdminConnection
from app.types import Currency, Money, OptionalText, RequiredText

router = APIRouter(tags=["subscriptions"])

NOT_FOUND = "Comercio no encontrado"


class AccountOut(Subscription):
    payments: list[Payment]
    payment_settings: PaymentSettings

    @computed_field
    @property
    def billing(self) -> Billing:
        return billing(self.next_due_on, self.in_trial, today_in_argentina())


@router.get("/account")
def account(tenant: AccountTenant) -> AccountOut:
    """Cuota, vencimiento, pagos y cómo pagar. Lo ve también un comercio suspendido."""
    subscription = repository.get_subscription(tenant.conn, tenant.business_id)
    return AccountOut(
        **subscription.model_dump(),
        payments=repository.list_payments(tenant.conn, tenant.business_id),
        payment_settings=repository.get_payment_settings(tenant.conn),
    )


class BusinessNameIn(BaseModel):
    name: RequiredText


class BusinessNameOut(BaseModel):
    name: str


@router.put("/account/name")
def rename_business(data: BusinessNameIn, tenant: AccountTenant) -> BusinessNameOut:
    """Nombre del negocio: el que sale en los comprobantes."""
    return BusinessNameOut(name=repository.rename_current_business(tenant.conn, data.name))


# Administración -------------------------------------------------------------------


class PaymentIn(BaseModel):
    paid_on: date = Field(default_factory=today_in_argentina)
    amount: Money
    currency: Currency
    note: Annotated[OptionalText, StringConstraints(max_length=200)] = None


class DueDateIn(BaseModel):
    next_due_on: date


class FeeIn(BaseModel):
    monthly_fee: Money | None
    fee_currency: Currency = "ARS"


def _business(conn, business_id: UUID) -> BusinessOut:
    business = admin_repository.get_business(conn, business_id)
    if business is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND)
    return business


@router.get("/admin/businesses/{business_id}/payments")
def business_payments(business_id: UUID, conn: AdminConnection) -> list[Payment]:
    _business(conn, business_id)
    return repository.list_payments(conn, business_id)


@router.post("/admin/businesses/{business_id}/payments", status_code=status.HTTP_201_CREATED)
def register_payment(business_id: UUID, data: PaymentIn, conn: AdminConnection) -> BusinessOut:
    """Registra el pago del vencimiento actual y lo corre un mes. Si el comercio estaba
    suspendido, lo reactiva."""
    business = _business(conn, business_id)
    repository.insert_payment(
        conn,
        business_id,
        paid_on=data.paid_on,
        amount=data.amount,
        currency=data.currency,
        note=data.note,
    )
    if business.status == "suspended":
        admin_repository.set_status(conn, business_id, "active")
    return _business(conn, business_id)


@router.put("/admin/businesses/{business_id}/due-date")
def set_due_date(business_id: UUID, data: DueDateIn, conn: AdminConnection) -> BusinessOut:
    """Cambia el próximo vencimiento: extender la prueba, cambiar el día de cobro, etc."""
    if not repository.set_due_date(conn, business_id, data.next_due_on):
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND)
    return _business(conn, business_id)


@router.put("/admin/businesses/{business_id}/fee")
def set_fee(business_id: UUID, data: FeeIn, conn: AdminConnection) -> BusinessOut:
    if not repository.set_fee(conn, business_id, data.monthly_fee, data.fee_currency):
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND)
    return _business(conn, business_id)


Alias = Annotated[
    str | None, StringConstraints(strip_whitespace=True, pattern=r"^$|^[A-Za-z0-9.\-]{6,20}$")
]
Digits = Annotated[str | None, StringConstraints(strip_whitespace=True)]


class PaymentSettingsIn(BaseModel):
    alias: Alias = None
    cbu: Annotated[Digits, StringConstraints(pattern=r"^$|^\d{22}$")] = None
    holder: Annotated[OptionalText, StringConstraints(max_length=120)] = None
    whatsapp: Annotated[Digits, StringConstraints(pattern=r"^$|^\d{8,15}$")] = None


@router.get("/admin/payment-settings")
def payment_settings(conn: AdminConnection) -> PaymentSettings:
    return repository.get_payment_settings(conn)


@router.put("/admin/payment-settings")
def update_payment_settings(data: PaymentSettingsIn, conn: AdminConnection) -> PaymentSettings:
    """Alias, CBU, titular y WhatsApp que ven los comercios en "Mi cuenta"."""
    clean = PaymentSettings(**{key: value or None for key, value in data.model_dump().items()})
    return repository.update_payment_settings(conn, clean)
