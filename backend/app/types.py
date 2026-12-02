"""Tipos de validación compartidos por los módulos de la API."""

from decimal import ROUND_HALF_UP, Decimal
from typing import Annotated, Literal

from pydantic import AfterValidator, Field, StringConstraints

Currency = Literal["ARS", "USD"]
Money = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]
RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
OptionalText = Annotated[
    str | None,
    StringConstraints(strip_whitespace=True, max_length=500),
    AfterValidator(lambda value: value or None),  # "" o solo espacios se guarda como NULL
]

CENTS = Decimal("0.01")


def convert(amount: Decimal, source: Currency, target: Currency, rate: Decimal) -> Decimal:
    """Convierte entre ARS y USD con `rate` pesos por dólar, redondeado a centavos."""
    if source == target:
        return amount
    converted = amount * rate if source == "USD" else amount / rate
    return converted.quantize(CENTS, rounding=ROUND_HALF_UP)
