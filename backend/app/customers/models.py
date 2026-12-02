from datetime import date
from typing import Annotated
from uuid import UUID

from pydantic import AfterValidator, BaseModel, StringConstraints

from app.types import RequiredText

Phone = Annotated[
    str | None,
    StringConstraints(strip_whitespace=True, max_length=30, pattern=r"^[\d\s()+-]*$"),
    AfterValidator(lambda value: value or None),  # vacío se guarda como NULL
]


class CustomerIn(BaseModel):
    full_name: RequiredText
    phone: Phone = None


class CustomerOut(CustomerIn):
    id: UUID


class CustomerSummary(CustomerOut):
    """Cliente con el resumen de sus compras (sin contar ventas anuladas)."""

    purchases: int
    last_purchase_on: date | None
