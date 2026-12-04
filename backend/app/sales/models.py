from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum
from typing import Annotated, Self
from uuid import UUID

from pydantic import BaseModel, Field, computed_field, model_validator

from app.customers.models import CustomerIn
from app.types import Currency, Money, OptionalText, convert


class PaymentMethod(StrEnum):
    CASH = "cash"
    TRANSFER = "transfer"
    MERCADO_PAGO = "mercado_pago"
    CARD = "card"


class SaleIn(BaseModel):
    """Cliente existente (`customer_id`) o nuevo (`customer`), uno de los dos."""

    device_id: UUID
    customer_id: UUID | None = None
    customer: CustomerIn | None = None
    sold_on: date
    price: Money
    currency: Currency
    payment_method: PaymentMethod
    installments: Annotated[int, Field(ge=1, le=48)] | None = None
    warranty_months: Annotated[int, Field(ge=1, le=120)] | None = None
    notes: OptionalText = None

    @model_validator(mode="after")
    def _one_customer(self) -> Self:
        if (self.customer_id is None) == (self.customer is None):
            raise ValueError("Indicá un cliente existente o los datos de uno nuevo")
        return self

    @model_validator(mode="after")
    def _installments_only_with_card(self) -> Self:
        if self.payment_method == PaymentMethod.CARD and self.installments is None:
            raise ValueError("Indicá la cantidad de cuotas")
        if self.payment_method != PaymentMethod.CARD and self.installments is not None:
            raise ValueError("Las cuotas solo aplican al pago con tarjeta")
        return self


class VoidIn(BaseModel):
    reason: OptionalText = None


class SaleDevice(BaseModel):
    id: UUID
    brand: str
    model: str
    storage_gb: int
    color: str | None
    battery_health: int | None = None
    imei: str


class SaleCustomer(BaseModel):
    id: UUID
    full_name: str
    phone: str | None


class SaleOut(BaseModel):
    id: UUID
    number: int
    sold_on: date
    price: Decimal
    currency: Currency
    cost: Decimal
    cost_currency: Currency
    exchange_rate: Decimal
    payment_method: PaymentMethod
    installments: int | None
    warranty_months: int | None
    notes: str | None
    voided_at: datetime | None
    void_reason: str | None
    device: SaleDevice
    customer: SaleCustomer

    @computed_field
    @property
    def profit(self) -> Decimal:
        """Ganancia en la moneda de la venta, con la cotización del momento de vender."""
        return self.price - convert(
            self.cost, self.cost_currency, self.currency, self.exchange_rate
        )
