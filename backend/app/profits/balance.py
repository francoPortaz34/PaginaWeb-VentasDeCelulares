"""Balance del período, día por día: lo cobrado por ventas contra lo invertido en
equipos que ingresaron y lo pagado en gastos."""

from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal
from uuid import UUID

import psycopg
from pydantic import BaseModel

from app.exchange_rates.models import BCRA
from app.types import Currency, convert

# Cotización para convertir el costo de un equipo: la vigente el día que ingresó
# o, si no hay cotizaciones tan viejas, la más cercana posterior.
NEAREST_RATE = """
    SELECT rate FROM exchange_rates
    WHERE source = %(source)s
    ORDER BY (rate_date > {day}), abs(rate_date - {day})
    LIMIT 1
"""

INVESTED_SQL = f"""
    SELECT d.received_on, d.cost, d.cost_currency, r.rate
    FROM devices d
    LEFT JOIN LATERAL ({NEAREST_RATE.format(day="d.received_on")}) r ON true
    WHERE d.business_id = %(business_id)s AND d.received_on BETWEEN %(since)s AND %(until)s
"""  # noqa: S608 - solo se interpola SQL constante

COLLECTED_SQL = """
    SELECT sold_on, price, currency, exchange_rate
    FROM sales
    WHERE business_id = %(business_id)s AND voided_at IS NULL
      AND sold_on BETWEEN %(since)s AND %(until)s
"""

SPENT_SQL = """
    SELECT spent_on, amount, currency, exchange_rate
    FROM expenses
    WHERE business_id = %(business_id)s AND voided_at IS NULL
      AND spent_on BETWEEN %(since)s AND %(until)s
"""


@dataclass(frozen=True)
class Movement:
    day: date
    amount: Decimal
    currency: Currency
    rate: Decimal | None


class BalanceDay(BaseModel):
    day: date
    invested: Decimal
    collected: Decimal
    spent: Decimal


class NoRateToConvert(Exception):
    """Hay que convertir un monto y todavía no hay ninguna cotización guardada."""


def _movements(conn: psycopg.Connection, sql: str, params: dict) -> list[Movement]:
    return [Movement(*row) for row in conn.execute(sql, params)]


def _in(movement: Movement, currency: Currency) -> Decimal:
    if movement.currency == currency:
        return movement.amount
    if movement.rate is None:
        raise NoRateToConvert
    return convert(movement.amount, movement.currency, currency, movement.rate)


def daily_balance(
    invested: list[Movement],
    collected: list[Movement],
    spent: list[Movement],
    since: date,
    until: date,
    currency: Currency,
) -> list[BalanceDay]:
    """Totales por día (sin acumular) en `currency`, con todos los días del rango."""
    days = {
        since + timedelta(n): [Decimal(0), Decimal(0), Decimal(0)]
        for n in range((until - since).days + 1)
    }
    for column, movements in enumerate((invested, collected, spent)):
        for movement in movements:
            days[movement.day][column] += _in(movement, currency)
    return [BalanceDay(day=d, invested=i, collected=c, spent=s) for d, (i, c, s) in days.items()]


def load_balance(
    conn: psycopg.Connection, business_id: UUID, since: date, until: date, currency: Currency
) -> list[BalanceDay]:
    params = {"business_id": business_id, "since": since, "until": until, "source": BCRA}
    return daily_balance(
        _movements(conn, INVESTED_SQL, params),
        _movements(conn, COLLECTED_SQL, params),
        _movements(conn, SPENT_SQL, params),
        since,
        until,
        currency,
    )
