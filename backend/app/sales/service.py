"""Reglas de negocio de las ventas. Todo ocurre en la transacción de la conexión
recibida: si algo falla, no queda nada a medias (ni el cliente ni el equipo)."""

from uuid import UUID

import psycopg

from app.customers import repository as customers
from app.devices import repository as devices
from app.devices.iphones import IPHONE_BRAND
from app.devices.models import DeviceIn, DeviceOut, DeviceStatus
from app.exchange_rates import repository as rates
from app.exchange_rates.models import BLUE
from app.sales import repository as sales
from app.sales.models import SaleIn, SaleOut


class SaleError(Exception):
    """Error de negocio con un mensaje para mostrar al usuario."""


class DeviceNotAvailable(SaleError):
    def __init__(self) -> None:
        super().__init__("El equipo no está disponible para la venta")


class DeviceWithoutPrice(SaleError):
    def __init__(self) -> None:
        super().__init__("El equipo no tiene precio de venta: cargalo en Stock")


class TradeInAlreadyInStock(SaleError):
    def __init__(self) -> None:
        super().__init__("El equipo que entrega el cliente ya está en el stock (mismo IMEI)")


class TradeInAlreadySold(SaleError):
    def __init__(self) -> None:
        super().__init__("El iPhone que entregó el cliente ya se vendió: anulá primero esa venta")


class NoExchangeRate(SaleError):
    def __init__(self) -> None:
        super().__init__("No hay cotización del dólar para esa fecha")


class CustomerNotFound(SaleError):
    def __init__(self) -> None:
        super().__init__("Cliente no encontrado")


class SaleNotFound(SaleError):
    def __init__(self) -> None:
        super().__init__("Venta no encontrada")


class AlreadyVoided(SaleError):
    def __init__(self) -> None:
        super().__init__("La venta ya está anulada")


def register_sale(conn: psycopg.Connection, business_id: UUID, data: SaleIn) -> SaleOut:
    """Registra la venta: cliente existente o nuevo, equipo a vendido y copia del
    costo y la cotización vigente en la fecha de venta."""
    rate = rates.rate_on(conn, BLUE, data.sold_on)
    if rate is None:
        raise NoExchangeRate
    if data.customer_id and not customers.exists(conn, business_id, data.customer_id):
        raise CustomerNotFound

    # El IMEI del usado se revisa antes de tocar nada.
    returning = None
    if data.trade_in:
        returning = devices.find_by_imei(conn, business_id, data.trade_in.imei)
        if returning and (
            returning.id == data.device_id or returning.status == DeviceStatus.AVAILABLE
        ):
            raise TradeInAlreadyInStock

    device = devices.mark_sold(conn, business_id, data.device_id)
    if device is None:
        current = devices.get_device(conn, business_id, data.device_id)
        if current and current.status == DeviceStatus.AVAILABLE:
            raise DeviceWithoutPrice
        raise DeviceNotAvailable

    customer_id = data.customer_id or customers.create_customer(conn, business_id, data.customer)
    trade_in_id = (
        _receive_trade_in(conn, business_id, data, customer_id, returning)
        if data.trade_in
        else None
    )
    sale_id = sales.insert_sale(
        conn, business_id, data, device, customer_id, rate.rate, trade_in_id
    )
    return sales.get_sale(conn, business_id, sale_id)


def _receive_trade_in(
    conn: psycopg.Connection,
    business_id: UUID,
    data: SaleIn,
    customer_id: UUID,
    returning: DeviceOut | None,
) -> UUID:
    """Ingresa al stock el iPhone entregado, sin precio y con costo igual al valor
    reconocido. Si el IMEI ya existía (`returning`: un equipo vendido antes que
    vuelve), se reabre ese mismo registro."""
    trade_in = data.trade_in
    customer = customers.get_customer(conn, business_id, customer_id)
    device_data = DeviceIn(
        brand=IPHONE_BRAND,
        model=trade_in.model,
        storage_gb=trade_in.storage_gb,
        color=trade_in.color,
        battery_health=trade_in.battery_health,
        imei=trade_in.imei,
        cost=trade_in.value,
        cost_currency=data.currency,
        received_on=data.sold_on,
        supplier=customer.full_name,
        notes="Recibido como parte de pago",
    )
    if returning is None:
        return devices.create_device(conn, business_id, device_data).id
    return devices.reopen_device(conn, business_id, returning.id, device_data).id


def void_sale(
    conn: psycopg.Connection, business_id: UUID, sale_id: UUID, reason: str | None
) -> SaleOut:
    """Anula la venta y devuelve el equipo al stock como disponible. Si hubo parte de
    pago, el iPhone entregado se da de baja (se le devuelve al cliente); si ya se
    vendió, primero hay que anular esa otra venta."""
    sale = sales.get_sale(conn, business_id, sale_id)
    if sale is None:
        raise SaleNotFound
    if sale.trade_in:
        trade_in = devices.get_device(conn, business_id, sale.trade_in.device_id)
        if trade_in.status == DeviceStatus.SOLD:
            raise TradeInAlreadySold

    if sales.mark_voided(conn, business_id, sale_id, reason) is None:
        raise AlreadyVoided

    devices.change_status(
        conn, business_id, sale.device.id, DeviceStatus.SOLD, DeviceStatus.AVAILABLE
    )
    if sale.trade_in:
        devices.change_status(
            conn, business_id, sale.trade_in.device_id, DeviceStatus.AVAILABLE, DeviceStatus.RETIRED
        )
    return sales.get_sale(conn, business_id, sale_id)
