from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Path, Query, status

from app.customers import repository
from app.customers.models import CustomerOut, CustomerSummary
from app.sales import repository as sales
from app.sales.models import SaleOut
from app.tenancy import BusinessId, TenantConnection

router = APIRouter(prefix="/customers", tags=["customers"])

NOT_FOUND = "Cliente no encontrado"


@router.get("")
def list_customers(
    conn: TenantConnection,
    business_id: BusinessId,
    q: Annotated[str | None, Query(max_length=80)] = None,
) -> list[CustomerSummary]:
    return repository.list_customers(conn, business_id, q.strip() if q else None)


@router.get("/by-document/{document_id}")
def find_by_document(
    document_id: Annotated[str, Path(pattern=r"^\d{7,8}$")],
    conn: TenantConnection,
    business_id: BusinessId,
) -> CustomerOut:
    """Para completar los datos del cliente al tipear su DNI en una venta."""
    customer = repository.find_by_document(conn, business_id, document_id)
    if customer is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND)
    return customer


@router.get("/{customer_id}")
def get_customer(
    customer_id: UUID, conn: TenantConnection, business_id: BusinessId
) -> CustomerSummary:
    customer = repository.get_customer(conn, business_id, customer_id)
    if customer is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND)
    return customer


@router.get("/{customer_id}/sales")
def customer_sales(
    customer_id: UUID, conn: TenantConnection, business_id: BusinessId
) -> list[SaleOut]:
    """Historial de compras del cliente, incluidas las anuladas."""
    return sales.list_sales(conn, business_id, customer_id=customer_id)
