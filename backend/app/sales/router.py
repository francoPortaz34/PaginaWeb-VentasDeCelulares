from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Response, status

from app.sales import repository, service
from app.sales.models import SaleIn, SaleOut, VoidIn
from app.sales.receipt import build_receipt
from app.tenancy import BusinessId, TenantConnection

router = APIRouter(prefix="/sales", tags=["sales"])

ERROR_STATUS = {
    service.DeviceNotAvailable: status.HTTP_409_CONFLICT,
    service.DeviceWithoutPrice: status.HTTP_409_CONFLICT,
    service.TradeInAlreadyInStock: status.HTTP_409_CONFLICT,
    service.TradeInAlreadySold: status.HTTP_409_CONFLICT,
    service.AlreadyVoided: status.HTTP_409_CONFLICT,
    service.NoExchangeRate: status.HTTP_422_UNPROCESSABLE_CONTENT,
    service.SaleNotFound: status.HTTP_404_NOT_FOUND,
    service.CustomerNotFound: status.HTTP_422_UNPROCESSABLE_CONTENT,
}


def _http_error(error: service.SaleError) -> HTTPException:
    return HTTPException(ERROR_STATUS[type(error)], str(error))


@router.get("")
def list_sales(
    conn: TenantConnection,
    business_id: BusinessId,
    q: Annotated[str | None, Query(max_length=80)] = None,
    customer_id: UUID | None = None,
    since: date | None = None,
    until: date | None = None,
) -> list[SaleOut]:
    return repository.list_sales(
        conn,
        business_id,
        search=q.strip() if q else None,
        customer_id=customer_id,
        since=since,
        until=until,
    )


@router.get("/{sale_id}")
def get_sale(sale_id: UUID, conn: TenantConnection, business_id: BusinessId) -> SaleOut:
    sale = repository.get_sale(conn, business_id, sale_id)
    if sale is None:
        raise _http_error(service.SaleNotFound())
    return sale


@router.get("/{sale_id}/receipt.pdf", response_class=Response)
def get_receipt(sale_id: UUID, conn: TenantConnection, business_id: BusinessId) -> Response:
    """Comprobante en PDF para el cliente. Las ventas anuladas no tienen comprobante."""
    sale = repository.get_sale(conn, business_id, sale_id)
    if sale is None:
        raise _http_error(service.SaleNotFound())
    if sale.voided_at is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "La venta está anulada")
    pdf = build_receipt(sale, repository.business_name(conn, business_id))
    filename = f"comprobante-{sale.number:04d}.pdf"
    return Response(
        pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("", status_code=status.HTTP_201_CREATED)
def register_sale(data: SaleIn, conn: TenantConnection, business_id: BusinessId) -> SaleOut:
    try:
        return service.register_sale(conn, business_id, data)
    except service.SaleError as error:
        raise _http_error(error) from None


@router.post("/{sale_id}/void")
def void_sale(
    sale_id: UUID, data: VoidIn, conn: TenantConnection, business_id: BusinessId
) -> SaleOut:
    try:
        return service.void_sale(conn, business_id, sale_id, data.reason)
    except service.SaleError as error:
        raise _http_error(error) from None
