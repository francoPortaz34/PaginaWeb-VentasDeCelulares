from datetime import date
from decimal import Decimal
from typing import Annotated

import psycopg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.db import get_connection
from app.exchange_rates import repository
from app.exchange_rates.models import BCRA

router = APIRouter(prefix="/exchange-rates", tags=["exchange-rates"])


class RateOut(BaseModel):
    source: str
    rate_date: date
    rate: Decimal


@router.get("/latest")
def latest(conn: Annotated[psycopg.Connection, Depends(get_connection)]) -> RateOut:
    rate = repository.latest_rate(conn, BCRA)
    if rate is None:
        raise HTTPException(status_code=404, detail="Todavía no hay cotizaciones")
    return RateOut(source=BCRA, rate_date=rate.rate_date, rate=rate.rate)
