from datetime import date
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from pydantic import AfterValidator, BaseModel, Field, StringConstraints

from app.customers.models import Phone
from app.types import Currency, Money, OptionalText, RequiredText

Detail = Annotated[
    str | None,
    StringConstraints(strip_whitespace=True, max_length=120),
    AfterValidator(lambda value: value or None),
]


class DebtIn(BaseModel):
    """Lo que se le debe al proveedor por un pedido."""

    incurred_on: date
    amount: Annotated[Money, Field(gt=0)]
    currency: Currency
    detail: Detail = None


class DebtOut(DebtIn):
    id: UUID
    supplier_id: UUID
    paid_on: date | None
    # Gasto registrado al pagarla (si se eligió registrarlo).
    expense_id: UUID | None


class PayDebtIn(BaseModel):
    paid_on: date
    # Si la deuda es por equipos cargados en Stock con su costo, ese costo ya se
    # descuenta de la ganancia: registrar además el gasto lo descontaría dos veces.
    register_expense: bool = True


class SupplierIn(BaseModel):
    name: RequiredText
    phone: Phone = None
    notes: OptionalText = None


class SupplierCreate(SupplierIn):
    """Alta de proveedor, opcionalmente con lo que ya se le debe."""

    debt: DebtIn | None = None


class SupplierOut(SupplierIn):
    """Proveedor con el total pendiente de pago en cada moneda."""

    id: UUID
    pending_ars: Decimal
    pending_usd: Decimal
    pending_debts: int
