import pytest

from app.devices.imei import is_valid_imei
from app.seed import DEVICES, seed
from tests.test_schema import create_business, create_device

VALID_IMEI = "356938035643809"
OTHER_VALID_IMEI = "353918104588765"


def device_payload(**overrides):
    return {
        "brand": "Apple",
        "model": "iPhone 13",
        "storage_gb": 128,
        "color": "Azul",
        "imei": VALID_IMEI,
        "cost": "400.00",
        "cost_currency": "USD",
        "price": "550.00",
        "price_currency": "USD",
        "received_on": "2026-12-02",
        "supplier": "Proveedor",
        "notes": "",
        **overrides,
    }


@pytest.mark.parametrize(
    ("imei", "valid"),
    [
        (VALID_IMEI, True),
        ("356938035643808", False),  # dígito verificador incorrecto
        ("35693803564380", False),
        ("35693803564380a", False),
    ],
)
def test_imei_validation(imei, valid):
    assert is_valid_imei(imei) is valid


def test_create_and_get_device(api):
    created = api.post("/api/devices", json=device_payload())

    assert created.status_code == 201
    body = created.json()
    assert body["status"] == "available"
    assert body["notes"] is None
    assert api.get(f"/api/devices/{body['id']}").json() == body


def test_device_is_own_by_default(api):
    assert api.post("/api/devices", json=device_payload()).json()["ownership"] == "own"


def test_device_can_be_on_consignment_and_changed_back(api):
    created = api.post("/api/devices", json=device_payload(ownership="consignment")).json()
    assert created["ownership"] == "consignment"

    updated = api.put(f"/api/devices/{created['id']}", json=device_payload(ownership="own"))

    assert updated.json()["ownership"] == "own"


def test_rejects_unknown_ownership(api):
    response = api.post("/api/devices", json=device_payload(ownership="prestado"))

    assert response.status_code == 422


def test_rejects_invalid_imei(api):
    response = api.post("/api/devices", json=device_payload(imei="356938035643808"))

    assert response.status_code == 422


def test_rejects_duplicate_imei(api):
    api.post("/api/devices", json=device_payload())

    response = api.post("/api/devices", json=device_payload())

    assert response.status_code == 409
    assert response.json()["detail"] == "Ya existe un equipo con ese IMEI"


def test_update_device(api):
    device_id = api.post("/api/devices", json=device_payload()).json()["id"]

    response = api.put(f"/api/devices/{device_id}", json=device_payload(price="600"))

    assert response.status_code == 200
    assert response.json()["price"] == "600.00"


def test_battery_health_is_optional(api):
    created = api.post("/api/devices", json=device_payload(battery_health=87)).json()
    without = api.post("/api/devices", json=device_payload(imei=OTHER_VALID_IMEI)).json()

    assert created["battery_health"] == 87
    assert without["battery_health"] is None
    updated = api.put(f"/api/devices/{created['id']}", json=device_payload(battery_health=None))
    assert updated.json()["battery_health"] is None


def test_price_is_optional(api):
    created = api.post("/api/devices", json=device_payload(price=None, price_currency=None))

    assert created.status_code == 201
    assert created.json()["price"] is None
    assert created.json()["price_currency"] is None


def test_price_needs_a_currency(api):
    response = api.post("/api/devices", json=device_payload(price_currency=None))

    assert response.status_code == 422


@pytest.mark.parametrize("battery_health", [0, 101])
def test_rejects_battery_health_out_of_range(api, battery_health):
    response = api.post("/api/devices", json=device_payload(battery_health=battery_health))

    assert response.status_code == 422


def test_update_to_an_existing_imei_conflicts(api):
    api.post("/api/devices", json=device_payload())
    other = api.post("/api/devices", json=device_payload(imei=OTHER_VALID_IMEI)).json()

    response = api.put(f"/api/devices/{other['id']}", json=device_payload())

    assert response.status_code == 409


def test_filters_by_status_and_search(api):
    first = api.post("/api/devices", json=device_payload()).json()
    api.post(
        "/api/devices",
        json=device_payload(imei=OTHER_VALID_IMEI, brand="Samsung", model="Galaxy S24"),
    )
    api.post(f"/api/devices/{first['id']}/retire")

    def ids(**params):
        return [d["imei"] for d in api.get("/api/devices", params=params).json()]

    assert ids(status="available") == [OTHER_VALID_IMEI]
    assert ids(status="retired") == [VALID_IMEI]
    assert ids(q="galaxy") == [OTHER_VALID_IMEI]
    assert ids(q="3569") == [VALID_IMEI]
    assert ids(q="%") == []


def test_retire_and_restore(api):
    device_id = api.post("/api/devices", json=device_payload()).json()["id"]

    assert api.post(f"/api/devices/{device_id}/retire").json()["status"] == "retired"
    assert api.post(f"/api/devices/{device_id}/retire").status_code == 409
    assert api.post(f"/api/devices/{device_id}/restore").json()["status"] == "available"


def test_unknown_device_returns_404(api):
    missing = "00000000-0000-4000-8000-00000000ffff"

    assert api.get(f"/api/devices/{missing}").status_code == 404
    assert api.post(f"/api/devices/{missing}/retire").status_code == 404


def test_does_not_see_devices_of_another_business(db, api):
    db.execute("RESET ROLE")
    foreign = create_device(db, create_business(db, "Otro"))
    db.execute("SET ROLE app_api")

    assert api.get("/api/devices").json() == []
    assert api.get(f"/api/devices/{foreign}").status_code == 404


def test_seed_is_idempotent(empty_database_url, db):
    seed(empty_database_url)
    seed(empty_database_url)

    assert db.execute("SELECT count(*) FROM devices").fetchone() == (len(DEVICES),)
    assert all(is_valid_imei(device[4]) for device in DEVICES)
