"""Estado de la suscripción mensual: todos los comercios pagan el mismo día.

Cada mes vence el día 5. Desde el 6, si el mes no está pago, el comercio figura
como "suspendido temporalmente". Es solo una marca: puede seguir operando hasta
que el administrador lo suspenda.
"""

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Literal
from zoneinfo import ZoneInfo

DUE_DAY = 5
ARGENTINA = ZoneInfo("America/Argentina/Buenos_Aires")

# paid: el mes en curso está pago. due: falta pagarlo y todavía no pasó el 5.
# overdue: pasó el 5 (o se deben meses anteriores) y no está pago.
BillingState = Literal["paid", "due", "overdue"]


@dataclass(frozen=True)
class Billing:
    state: BillingState
    # Primer mes sin pagar (primer día del mes).
    next_month: date
    # Día en que vence ese mes.
    due_date: date


def today_in_argentina() -> date:
    """La fecha de hoy en Argentina, sin importar la zona horaria del servidor."""
    return datetime.now(ARGENTINA).date()


def month_start(day: date) -> date:
    return day.replace(day=1)


def month_end(day: date) -> date:
    """Último día del mes de `day`."""
    next_month = (day.replace(day=28) + timedelta(days=4)).replace(day=1)
    return next_month - timedelta(days=1)


def billing(paid_through: date | None, today: date) -> Billing:
    """Estado de pago a `today`. `paid_through` es el último día del último mes pago."""
    first_unpaid = paid_through + timedelta(days=1) if paid_through else today
    next_month = month_start(first_unpaid)
    due_date = next_month.replace(day=DUE_DAY)
    current = month_start(today)

    if next_month > current:
        state: BillingState = "paid"
    elif next_month == current and today.day <= DUE_DAY:
        state = "due"
    else:
        state = "overdue"
    return Billing(state=state, next_month=next_month, due_date=due_date)
