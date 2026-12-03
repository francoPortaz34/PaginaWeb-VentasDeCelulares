from datetime import date, datetime
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, StringConstraints

from app.types import Currency, Money, OptionalText

Description = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class ExpenseIn(BaseModel):
    """Datos que carga el usuario. La cotización la pone la API según la fecha."""

    spent_on: date
    description: Description
    amount: Money
    currency: Currency


class VoidIn(BaseModel):
    reason: OptionalText = None


class ExpenseOut(ExpenseIn):
    id: UUID
    exchange_rate: Decimal
    voided_at: datetime | None
    void_reason: str | None
