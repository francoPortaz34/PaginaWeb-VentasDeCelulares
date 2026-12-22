"""Estado de la suscripción mensual: cada comercio tiene su propio vencimiento.

El administrador pone el primer vencimiento al dar de alta el comercio (el fin de
la prueba gratis) y cada pago lo corre un mes. Desde el día siguiente al
vencimiento, sin pago, el comercio figura como "suspendido temporalmente". Es
solo una marca: puede seguir operando hasta que el administrador lo suspenda.
"""

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Literal
from zoneinfo import ZoneInfo

ARGENTINA = ZoneInfo("America/Argentina/Buenos_Aires")
# Días antes del vencimiento en que se empieza a avisar.
NOTICE_DAYS = 5
# Duración de la prueba gratis que se sugiere al dar de alta un comercio.
TRIAL_DAYS = 7

# paid: falta para el vencimiento. due: vence en NOTICE_DAYS días o menos.
# overdue: pasó el vencimiento sin pago.
BillingState = Literal["paid", "due", "overdue"]


@dataclass(frozen=True)
class Billing:
    state: BillingState
    # Día en que tiene que pagar.
    due_date: date
    # Sin ningún pago todavía: el vencimiento es el fin de la prueba gratis.
    trial: bool


def today_in_argentina() -> date:
    """La fecha de hoy en Argentina, sin importar la zona horaria del servidor."""
    return datetime.now(ARGENTINA).date()


def billing(due_date: date, in_trial: bool, today: date) -> Billing:
    """Estado de pago a `today`."""
    if today > due_date:
        state: BillingState = "overdue"
    elif today >= due_date - timedelta(days=NOTICE_DAYS):
        state = "due"
    else:
        state = "paid"
    return Billing(state=state, due_date=due_date, trial=in_trial)


def first_due_date(today: date) -> date:
    """Vencimiento que se sugiere al dar de alta un comercio: el fin de la prueba."""
    return today + timedelta(days=TRIAL_DAYS)
