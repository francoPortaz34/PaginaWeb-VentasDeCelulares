"""Reglas de negocio de los gastos: cada gasto guarda la cotización vigente en su
fecha, para expresarlo en ARS o USD igual que las ventas."""

from decimal import Decimal
from uuid import UUID

import psycopg

from app.exchange_rates import repository as rates
from app.exchange_rates.models import BLUE
from app.expenses import repository as expenses
from app.expenses.models import ExpenseIn, ExpenseOut


class ExpenseError(Exception):
    """Error de negocio con un mensaje para mostrar al usuario."""


class NoExchangeRate(ExpenseError):
    def __init__(self) -> None:
        super().__init__("No hay cotización del dólar para esa fecha")


class ExpenseNotFound(ExpenseError):
    def __init__(self) -> None:
        super().__init__("Gasto no encontrado")


class AlreadyVoided(ExpenseError):
    def __init__(self) -> None:
        super().__init__("El gasto está anulado")


def _rate(conn: psycopg.Connection, data: ExpenseIn) -> Decimal:
    rate = rates.rate_on(conn, BLUE, data.spent_on)
    if rate is None:
        raise NoExchangeRate
    return rate.rate


def _not_changed(conn: psycopg.Connection, business_id: UUID, expense_id: UUID) -> ExpenseError:
    """Por qué no se pudo modificar o anular: no existe o ya estaba anulado."""
    if expenses.get_expense(conn, business_id, expense_id) is None:
        return ExpenseNotFound()
    return AlreadyVoided()


def register_expense(conn: psycopg.Connection, business_id: UUID, data: ExpenseIn) -> ExpenseOut:
    expense_id = expenses.insert_expense(conn, business_id, data, _rate(conn, data))
    return expenses.get_expense(conn, business_id, expense_id)


def update_expense(
    conn: psycopg.Connection, business_id: UUID, expense_id: UUID, data: ExpenseIn
) -> ExpenseOut:
    """Modifica el gasto con la cotización de la (posiblemente nueva) fecha."""
    if not expenses.update_expense(conn, business_id, expense_id, data, _rate(conn, data)):
        raise _not_changed(conn, business_id, expense_id)
    return expenses.get_expense(conn, business_id, expense_id)


def void_expense(
    conn: psycopg.Connection, business_id: UUID, expense_id: UUID, reason: str | None
) -> ExpenseOut:
    if not expenses.mark_voided(conn, business_id, expense_id, reason):
        raise _not_changed(conn, business_id, expense_id)
    return expenses.get_expense(conn, business_id, expense_id)
