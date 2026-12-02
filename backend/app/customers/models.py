from datetime import date
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, BeforeValidator, StringConstraints

from app.types import RequiredText


def _digits_only(value: object) -> object:
    """Acepta el DNI con puntos o espacios ("30.123.456") y guarda solo los dígitos."""
    return "".join(ch for ch in value if ch.isdigit()) if isinstance(value, str) else value


DocumentId = Annotated[str, BeforeValidator(_digits_only), StringConstraints(pattern=r"^\d{7,8}$")]
Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, to_lower=True, max_length=120, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
    ),
]
Phone = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=6, max_length=30, pattern=r"^[\d\s()+-]+$"),
]


class CustomerIn(BaseModel):
    full_name: RequiredText
    document_id: DocumentId
    email: Email
    phone: Phone


class CustomerOut(CustomerIn):
    id: UUID


class CustomerSummary(CustomerOut):
    """Cliente con el resumen de sus compras (sin contar ventas anuladas)."""

    purchases: int
    last_purchase_on: date | None
