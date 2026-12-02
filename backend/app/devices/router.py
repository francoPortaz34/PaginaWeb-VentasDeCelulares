from typing import Annotated
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.devices import repository
from app.devices.models import DeviceIn, DeviceOut, DeviceStatus
from app.tenancy import TenantConnection, get_current_business_id

router = APIRouter(prefix="/devices", tags=["devices"])

BusinessId = Annotated[UUID, Depends(get_current_business_id)]

DUPLICATE_IMEI = "Ya existe un equipo con ese IMEI"
NOT_FOUND = "Equipo no encontrado"
STATUS_LABELS = {
    DeviceStatus.AVAILABLE: "disponible",
    DeviceStatus.SOLD: "vendido",
    DeviceStatus.RETIRED: "dado de baja",
}


@router.get("")
def list_devices(
    conn: TenantConnection,
    business_id: BusinessId,
    status_filter: Annotated[DeviceStatus | None, Query(alias="status")] = None,
    q: Annotated[str | None, Query(max_length=80)] = None,
) -> list[DeviceOut]:
    return repository.list_devices(conn, business_id, status_filter, q.strip() if q else None)


@router.get("/{device_id}")
def get_device(device_id: UUID, conn: TenantConnection, business_id: BusinessId) -> DeviceOut:
    return _found(repository.get_device(conn, business_id, device_id))


@router.post("", status_code=status.HTTP_201_CREATED)
def create_device(data: DeviceIn, conn: TenantConnection, business_id: BusinessId) -> DeviceOut:
    try:
        return repository.create_device(conn, business_id, data)
    except psycopg.errors.UniqueViolation:
        raise HTTPException(status.HTTP_409_CONFLICT, DUPLICATE_IMEI) from None


@router.put("/{device_id}")
def update_device(
    device_id: UUID, data: DeviceIn, conn: TenantConnection, business_id: BusinessId
) -> DeviceOut:
    try:
        return _found(repository.update_device(conn, business_id, device_id, data))
    except psycopg.errors.UniqueViolation:
        raise HTTPException(status.HTTP_409_CONFLICT, DUPLICATE_IMEI) from None


@router.post("/{device_id}/retire")
def retire_device(device_id: UUID, conn: TenantConnection, business_id: BusinessId) -> DeviceOut:
    """Baja lógica: solo un equipo disponible puede darse de baja."""
    return _transition(conn, business_id, device_id, DeviceStatus.AVAILABLE, DeviceStatus.RETIRED)


@router.post("/{device_id}/restore")
def restore_device(device_id: UUID, conn: TenantConnection, business_id: BusinessId) -> DeviceOut:
    """Deshace una baja: el equipo vuelve a estar disponible."""
    return _transition(conn, business_id, device_id, DeviceStatus.RETIRED, DeviceStatus.AVAILABLE)


def _found(device: DeviceOut | None) -> DeviceOut:
    if device is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND)
    return device


def _transition(
    conn: psycopg.Connection,
    business_id: UUID,
    device_id: UUID,
    from_status: DeviceStatus,
    to_status: DeviceStatus,
) -> DeviceOut:
    device = repository.change_status(conn, business_id, device_id, from_status, to_status)
    if device is not None:
        return device
    _found(repository.get_device(conn, business_id, device_id))
    raise HTTPException(status.HTTP_409_CONFLICT, f"El equipo no está {STATUS_LABELS[from_status]}")
