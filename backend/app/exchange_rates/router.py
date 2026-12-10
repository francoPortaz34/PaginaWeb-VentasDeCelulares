from datetime import date
from decimal import Decimal
from typing import Annotated

import psycopg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.db import get_connection
from app.exchange_rates import repository
from app.exchange_rates.models import BCRA, BLUE, DailyRate

router = APIRouter(prefix="/exchange-rates", tags=["exchange-rates"])


class RateOut(BaseModel):
    source: str
    rate_date: date
    rate: Decimal


class LatestRatesOut(BaseModel):
    blue: RateOut
    """El que se usa para convertir montos."""
    official: RateOut | None
    """Solo informativo."""


def _out(source: str, rate: DailyRate | None) -> RateOut | None:
    return RateOut(source=source, rate_date=rate.rate_date, rate=rate.rate) if rate else None


@router.get("/latest")
def latest(conn: Annotated[psycopg.Connection, Depends(get_connection)]) -> LatestRatesOut:
    blue = _out(BLUE, repository.latest_rate(conn, BLUE))
    if blue is None:
        raise HTTPException(status_code=404, detail="Todavía no hay cotizaciones")
    return LatestRatesOut(blue=blue, official=_out(BCRA, repository.latest_rate(conn, BCRA)))
