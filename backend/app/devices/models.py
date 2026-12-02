from datetime import date
from decimal import Decimal
from enum import StrEnum
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AfterValidator, BaseModel, Field, StringConstraints

from app.devices.imei import is_valid_imei

Currency = Literal["ARS", "USD"]
Money = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]
RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
OptionalText = Annotated[
    str | None,
    StringConstraints(strip_whitespace=True, max_length=500),
    AfterValidator(lambda value: value or None),  # "" o solo espacios se guarda como NULL
]


def _check_imei(value: str) -> str:
    if not is_valid_imei(value):
        raise ValueError("IMEI inválido: deben ser 15 dígitos con dígito verificador correcto")
    return value


Imei = Annotated[str, StringConstraints(strip_whitespace=True), AfterValidator(_check_imei)]


class DeviceStatus(StrEnum):
    AVAILABLE = "available"
    SOLD = "sold"
    RETIRED = "retired"


class DeviceIn(BaseModel):
    """Datos que carga el usuario. El estado cambia solo con acciones (vender, dar de baja)."""

    brand: RequiredText
    model: RequiredText
    storage_gb: Annotated[int, Field(gt=0, le=4096)]
    color: OptionalText = None
    imei: Imei
    cost: Money
    cost_currency: Currency
    price: Money
    price_currency: Currency
    received_on: date
    supplier: OptionalText = None
    notes: OptionalText = None


class DeviceOut(DeviceIn):
    id: UUID
    status: DeviceStatus
