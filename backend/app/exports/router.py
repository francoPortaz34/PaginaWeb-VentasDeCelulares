from urllib.parse import quote

from fastapi import APIRouter, Response

from app.customers import repository as customers
from app.devices import repository as devices
from app.expenses import repository as expenses
from app.exports.workbook import build_workbook
from app.sales import repository as sales
from app.subscriptions.billing import today_in_argentina
from app.tenancy import AccountTenant

router = APIRouter(tags=["exports"])

XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@router.get("/account/export.xlsx", response_class=Response)
def export_data(tenant: AccountTenant) -> Response:
    """Todos los datos del comercio en un Excel. Lo puede bajar también un comercio suspendido:
    sus datos son suyos."""
    conn, business_id = tenant.conn, tenant.business_id
    content = build_workbook(
        devices.list_devices(conn, business_id),
        sales.list_sales(conn, business_id),
        expenses.list_expenses(conn, business_id),
        customers.list_customers(conn, business_id),
    )
    name = f"{sales.business_name(conn, business_id)} - {today_in_argentina().isoformat()}.xlsx"
    # filename*: el nombre del negocio puede tener tildes; filename es la versión ASCII.
    disposition = f"attachment; filename=\"datos.xlsx\"; filename*=UTF-8''{quote(name)}"
    return Response(content, media_type=XLSX, headers={"Content-Disposition": disposition})
