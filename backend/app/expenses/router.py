from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, status

from app.expenses import repository, service
from app.expenses.models import ExpenseIn, ExpenseOut, VoidIn
from app.tenancy import BusinessId, TenantConnection

router = APIRouter(prefix="/expenses", tags=["expenses"])

ERROR_STATUS = {
    service.NoExchangeRate: status.HTTP_422_UNPROCESSABLE_CONTENT,
    service.ExpenseNotFound: status.HTTP_404_NOT_FOUND,
    service.AlreadyVoided: status.HTTP_409_CONFLICT,
}


def _http_error(error: service.ExpenseError) -> HTTPException:
    return HTTPException(ERROR_STATUS[type(error)], str(error))


@router.get("")
def list_expenses(
    conn: TenantConnection,
    business_id: BusinessId,
    q: Annotated[str | None, Query(max_length=80)] = None,
    since: date | None = None,
    until: date | None = None,
) -> list[ExpenseOut]:
    return repository.list_expenses(
        conn, business_id, search=q.strip() if q else None, since=since, until=until
    )


@router.get("/{expense_id}")
def get_expense(expense_id: UUID, conn: TenantConnection, business_id: BusinessId) -> ExpenseOut:
    expense = repository.get_expense(conn, business_id, expense_id)
    if expense is None:
        raise _http_error(service.ExpenseNotFound())
    return expense


@router.post("", status_code=status.HTTP_201_CREATED)
def register_expense(
    data: ExpenseIn, conn: TenantConnection, business_id: BusinessId
) -> ExpenseOut:
    try:
        return service.register_expense(conn, business_id, data)
    except service.ExpenseError as error:
        raise _http_error(error) from None


@router.put("/{expense_id}")
def update_expense(
    expense_id: UUID, data: ExpenseIn, conn: TenantConnection, business_id: BusinessId
) -> ExpenseOut:
    try:
        return service.update_expense(conn, business_id, expense_id, data)
    except service.ExpenseError as error:
        raise _http_error(error) from None


@router.post("/{expense_id}/void")
def void_expense(
    expense_id: UUID, data: VoidIn, conn: TenantConnection, business_id: BusinessId
) -> ExpenseOut:
    try:
        return service.void_expense(conn, business_id, expense_id, data.reason)
    except service.ExpenseError as error:
        raise _http_error(error) from None
