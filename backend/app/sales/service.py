"""Reglas de negocio de las ventas. Todo ocurre en la transacción de la conexión
recibida: si algo falla, no queda nada a medias (ni el cliente ni el equipo)."""

from uuid import UUID

import psycopg

from app.customers import repository as customers
from app.devices import repository as devices
from app.devices.models import DeviceStatus
from app.exchange_rates import repository as rates
from app.exchange_rates.models import BCRA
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
    rate = rates.rate_on(conn, BCRA, data.sold_on)
    if rate is None:
        raise NoExchangeRate
    if data.customer_id and not customers.exists(conn, business_id, data.customer_id):
        raise CustomerNotFound

    device = devices.mark_sold(conn, business_id, data.device_id)
    if device is None:
        current = devices.get_device(conn, business_id, data.device_id)
        if current and current.status == DeviceStatus.AVAILABLE:
            raise DeviceWithoutPrice
        raise DeviceNotAvailable

    customer_id = data.customer_id or customers.create_customer(conn, business_id, data.customer)
    sale_id = sales.insert_sale(conn, business_id, data, device, customer_id, rate.rate)
    return sales.get_sale(conn, business_id, sale_id)


def void_sale(
    conn: psycopg.Connection, business_id: UUID, sale_id: UUID, reason: str | None
) -> SaleOut:
    """Anula la venta y devuelve el equipo al stock como disponible."""
    device_id = sales.mark_voided(conn, business_id, sale_id, reason)
    if device_id is None:
        raise AlreadyVoided if sales.get_sale(conn, business_id, sale_id) else SaleNotFound

    devices.change_status(conn, business_id, device_id, DeviceStatus.SOLD, DeviceStatus.AVAILABLE)
    return sales.get_sale(conn, business_id, sale_id)
