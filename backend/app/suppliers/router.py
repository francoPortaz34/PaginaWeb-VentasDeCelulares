from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, status

from app.suppliers import repository, service
from app.suppliers.models import (
    DebtIn,
    DebtOut,
    PayDebtIn,
    SupplierCreate,
    SupplierIn,
    SupplierOut,
)
from app.tenancy import BusinessId, TenantConnection

router = APIRouter(prefix="/suppliers", tags=["suppliers"])

ERROR_STATUS = {
    service.SupplierNotFound: status.HTTP_404_NOT_FOUND,
    service.DebtNotFound: status.HTTP_404_NOT_FOUND,
    service.HasPendingDebts: status.HTTP_409_CONFLICT,
    service.DebtAlreadyPaid: status.HTTP_409_CONFLICT,
    service.NoExchangeRate: status.HTTP_422_UNPROCESSABLE_CONTENT,
}


def _http_error(error: service.SupplierError) -> HTTPException:
    return HTTPException(ERROR_STATUS[type(error)], str(error))


@router.get("")
def list_suppliers(
    conn: TenantConnection,
    business_id: BusinessId,
    q: Annotated[str | None, Query(max_length=80)] = None,
) -> list[SupplierOut]:
    return repository.list_suppliers(conn, business_id, q.strip() if q else None)


@router.get("/{supplier_id}")
def get_supplier(supplier_id: UUID, conn: TenantConnection, business_id: BusinessId) -> SupplierOut:
    try:
        return service.get_supplier(conn, business_id, supplier_id)
    except service.SupplierError as error:
        raise _http_error(error) from None


@router.post("", status_code=status.HTTP_201_CREATED)
def create_supplier(
    data: SupplierCreate, conn: TenantConnection, business_id: BusinessId
) -> SupplierOut:
    return service.create_supplier(conn, business_id, data)


@router.put("/{supplier_id}")
def update_supplier(
    supplier_id: UUID, data: SupplierIn, conn: TenantConnection, business_id: BusinessId
) -> SupplierOut:
    try:
        return service.update_supplier(conn, business_id, supplier_id, data)
    except service.SupplierError as error:
        raise _http_error(error) from None


@router.post("/{supplier_id}/remove", status_code=status.HTTP_204_NO_CONTENT)
def remove_supplier(supplier_id: UUID, conn: TenantConnection, business_id: BusinessId) -> None:
    try:
        service.remove_supplier(conn, business_id, supplier_id)
    except service.SupplierError as error:
        raise _http_error(error) from None


@router.get("/{supplier_id}/debts")
def list_debts(supplier_id: UUID, conn: TenantConnection, business_id: BusinessId) -> list[DebtOut]:
    try:
        service.get_supplier(conn, business_id, supplier_id)
    except service.SupplierError as error:
        raise _http_error(error) from None
    return repository.list_debts(conn, business_id, supplier_id)


@router.post("/{supplier_id}/debts", status_code=status.HTTP_201_CREATED)
def add_debt(
    supplier_id: UUID, data: DebtIn, conn: TenantConnection, business_id: BusinessId
) -> DebtOut:
    try:
        return service.add_debt(conn, business_id, supplier_id, data)
    except service.SupplierError as error:
        raise _http_error(error) from None


@router.put("/{supplier_id}/debts/{debt_id}")
def update_debt(
    supplier_id: UUID,
    debt_id: UUID,
    data: DebtIn,
    conn: TenantConnection,
    business_id: BusinessId,
) -> DebtOut:
    try:
        return service.update_debt(conn, business_id, supplier_id, debt_id, data)
    except service.SupplierError as error:
        raise _http_error(error) from None


@router.post("/{supplier_id}/debts/{debt_id}/void", status_code=status.HTTP_204_NO_CONTENT)
def void_debt(
    supplier_id: UUID, debt_id: UUID, conn: TenantConnection, business_id: BusinessId
) -> None:
    try:
        service.void_debt(conn, business_id, supplier_id, debt_id)
    except service.SupplierError as error:
        raise _http_error(error) from None


@router.post("/{supplier_id}/debts/{debt_id}/pay")
def pay_debt(
    supplier_id: UUID,
    debt_id: UUID,
    data: PayDebtIn,
    conn: TenantConnection,
    business_id: BusinessId,
) -> DebtOut:
    try:
        return service.pay_debt(conn, business_id, supplier_id, debt_id, data)
    except service.SupplierError as error:
        raise _http_error(error) from None
