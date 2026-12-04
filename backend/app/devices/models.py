from datetime import date
from enum import StrEnum
from typing import Annotated
from uuid import UUID

from pydantic import AfterValidator, BaseModel, Field, StringConstraints

from app.devices.imei import is_valid_imei
from app.types import Currency, Money, OptionalText, RequiredText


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
    battery_health: Annotated[int, Field(ge=1, le=100)] | None = None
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
