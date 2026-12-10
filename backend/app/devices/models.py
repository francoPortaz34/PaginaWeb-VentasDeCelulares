from datetime import date
from enum import StrEnum
from typing import Annotated, Self
from uuid import UUID

from pydantic import AfterValidator, BaseModel, Field, StringConstraints, model_validator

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


class Ownership(StrEnum):
    OWN = "own"
    # De un tercero que lo deja para vender. Solo es una marca: no cambia las cuentas.
    CONSIGNMENT = "consignment"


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
    # Sin precio, el equipo queda en stock pero no se puede vender.
    price: Money | None = None
    price_currency: Currency | None = None
    received_on: date
    supplier: OptionalText = None
    notes: OptionalText = None
    ownership: Ownership = Ownership.OWN

    @model_validator(mode="after")
    def _price_with_currency(self) -> Self:
        if self.price is None:
            self.price_currency = None
        elif self.price_currency is None:
            raise ValueError("Indicá la moneda del precio")
        return self


class DeviceOut(DeviceIn):
    id: UUID
    status: DeviceStatus
