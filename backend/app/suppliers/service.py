"""Reglas de negocio de los proveedores y sus deudas.

Una deuda no es un gasto: recién cuando se paga se puede registrar como gasto (con
la cotización de la fecha de pago) y pasa a descontarse de las ganancias.
"""

from uuid import UUID

import psycopg

from app.expenses import service as expenses
from app.expenses.models import ExpenseIn
from app.suppliers import repository as suppliers
from app.suppliers.models import DebtIn, DebtOut, PayDebtIn, SupplierCreate, SupplierIn, SupplierOut

EXPENSE_DESCRIPTION_MAX = 120


class SupplierError(Exception):
    """Error de negocio con un mensaje para mostrar al usuario."""


class SupplierNotFound(SupplierError):
    def __init__(self) -> None:
        super().__init__("Proveedor no encontrado")


class HasPendingDebts(SupplierError):
    def __init__(self) -> None:
        super().__init__("El proveedor tiene deudas pendientes: pagalas o quitalas antes")


class DebtNotFound(SupplierError):
    def __init__(self) -> None:
        super().__init__("Deuda no encontrada")


class DebtAlreadyPaid(SupplierError):
    def __init__(self) -> None:
        super().__init__("La deuda ya está pagada")


class NoExchangeRate(SupplierError):
    def __init__(self) -> None:
        super().__init__("No hay cotización del dólar para la fecha de pago")


def get_supplier(conn: psycopg.Connection, business_id: UUID, supplier_id: UUID) -> SupplierOut:
    supplier = suppliers.get_supplier(conn, business_id, supplier_id)
    if supplier is None:
        raise SupplierNotFound
    return supplier


def create_supplier(
    conn: psycopg.Connection, business_id: UUID, data: SupplierCreate
) -> SupplierOut:
    supplier_id = suppliers.insert_supplier(conn, business_id, data)
    if data.debt is not None:
        suppliers.insert_debt(conn, business_id, supplier_id, data.debt)
    return get_supplier(conn, business_id, supplier_id)


def update_supplier(
    conn: psycopg.Connection, business_id: UUID, supplier_id: UUID, data: SupplierIn
) -> SupplierOut:
    if not suppliers.update_supplier(conn, business_id, supplier_id, data):
        raise SupplierNotFound
    return get_supplier(conn, business_id, supplier_id)


def remove_supplier(conn: psycopg.Connection, business_id: UUID, supplier_id: UUID) -> None:
    """Baja lógica. No se permite mientras se le deba algo, así no se pierde la deuda."""
    if get_supplier(conn, business_id, supplier_id).pending_debts:
        raise HasPendingDebts
    suppliers.mark_removed(conn, business_id, supplier_id)


def add_debt(
    conn: psycopg.Connection, business_id: UUID, supplier_id: UUID, data: DebtIn
) -> DebtOut:
    get_supplier(conn, business_id, supplier_id)
    debt_id = suppliers.insert_debt(conn, business_id, supplier_id, data)
    return suppliers.get_debt(conn, business_id, supplier_id, debt_id)


def _pending_debt(
    conn: psycopg.Connection, business_id: UUID, supplier_id: UUID, debt_id: UUID
) -> DebtOut:
    """La deuda, bloqueada, si existe, es del proveedor y todavía no se pagó."""
    get_supplier(conn, business_id, supplier_id)
    debt = suppliers.get_debt(conn, business_id, supplier_id, debt_id, for_update=True)
    if debt is None:
        raise DebtNotFound
    if debt.paid_on is not None:
        raise DebtAlreadyPaid
    return debt


def update_debt(
    conn: psycopg.Connection, business_id: UUID, supplier_id: UUID, debt_id: UUID, data: DebtIn
) -> DebtOut:
    _pending_debt(conn, business_id, supplier_id, debt_id)
    suppliers.update_debt(conn, business_id, debt_id, data)
    return suppliers.get_debt(conn, business_id, supplier_id, debt_id)


def void_debt(
    conn: psycopg.Connection, business_id: UUID, supplier_id: UUID, debt_id: UUID
) -> None:
    """Quita una deuda pendiente cargada por error. Queda guardada, pero no se muestra."""
    _pending_debt(conn, business_id, supplier_id, debt_id)
    suppliers.mark_voided(conn, business_id, debt_id)


def _expense_description(supplier: SupplierOut, debt: DebtOut) -> str:
    text = f"Pago a {supplier.name}" + (f": {debt.detail}" if debt.detail else "")
    return text[:EXPENSE_DESCRIPTION_MAX]


def pay_debt(
    conn: psycopg.Connection,
    business_id: UUID,
    supplier_id: UUID,
    debt_id: UUID,
    data: PayDebtIn,
) -> DebtOut:
    """Marca la deuda como pagada y, si se pide, registra el pago como gasto."""
    debt = _pending_debt(conn, business_id, supplier_id, debt_id)
    expense_id = None
    if data.register_expense:
        supplier = get_supplier(conn, business_id, supplier_id)
        expense = ExpenseIn(
            spent_on=data.paid_on,
            description=_expense_description(supplier, debt),
            amount=debt.amount,
            currency=debt.currency,
        )
        try:
            expense_id = expenses.register_expense(conn, business_id, expense).id
        except expenses.NoExchangeRate:
            raise NoExchangeRate from None
    suppliers.mark_paid(conn, business_id, debt_id, data.paid_on, expense_id)
    return suppliers.get_debt(conn, business_id, supplier_id, debt_id)
