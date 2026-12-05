from datetime import date
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status

from app.profits.balance import BalanceDay, NoRateToConvert, load_balance
from app.tenancy import BusinessId, TenantConnection
from app.types import Currency

router = APIRouter(prefix="/profits", tags=["profits"])

MAX_DAYS = 366


@router.get("/balance")
def balance(
    conn: TenantConnection,
    business_id: BusinessId,
    since: date,
    until: date,
    currency: Annotated[Currency, Query()] = "ARS",
) -> list[BalanceDay]:
    """Invertido en equipos, cobrado por ventas y gastos, día por día, en la moneda pedida."""
    if until < since or (until - since).days >= MAX_DAYS:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Rango de fechas inválido")
    try:
        return load_balance(conn, business_id, since, until, currency)
    except NoRateToConvert:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Todavía no hay cotización del dólar"
        ) from None
