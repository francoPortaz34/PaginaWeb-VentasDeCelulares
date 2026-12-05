import time
import uuid

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from psycopg_pool import ConnectionPool

from app.auth.supabase_admin import InviteFailed, UserAlreadyExists
from app.auth.tokens import InvalidToken, TokenVerifier
from app.config import Settings
from app.main import create_app
from tests.test_schema import create_business, create_device

SUPABASE_URL = "https://test.supabase.co"
ADMIN_EMAIL = "admin@example.com"
PRIVATE_KEY = ec.generate_private_key(ec.SECP256R1())
OTHER_KEY = ec.generate_private_key(ec.SECP256R1())


def make_token(user_id=None, email="owner@example.com", key=PRIVATE_KEY, **claims):
    payload = {
        "sub": str(user_id or uuid.uuid4()),
        "email": email,
        "aud": "authenticated",
        "iss": f"{SUPABASE_URL}/auth/v1",
        "exp": int(time.time()) + 3600,
        **claims,
    }
    return jwt.encode(payload, key, algorithm="ES256")


def auth(token):
    return {"Authorization": f"Bearer {token}"}


verifier = TokenVerifier(SUPABASE_URL, lambda _token: PRIVATE_KEY.public_key())


# Validación del token --------------------------------------------------------


def test_valid_token():
    user_id = uuid.uuid4()

    user = verifier.verify(make_token(user_id, email="ana@example.com"))

    assert (user.id, user.email) == (user_id, "ana@example.com")


@pytest.mark.parametrize(
    "token",
    [
        make_token(exp=int(time.time()) - 10),
        make_token(aud="anon"),
        make_token(iss="https://otro.supabase.co/auth/v1"),
        make_token(key=OTHER_KEY),
        jwt.encode({"sub": str(uuid.uuid4())}, key="", algorithm="none"),
        "no-es-un-token",
    ],
    ids=["vencido", "audiencia", "emisor", "firma", "sin-firma", "basura"],
)
def test_rejects_invalid_tokens(token):
    with pytest.raises(InvalidToken):
        verifier.verify(token)


# API con autenticación real ---------------------------------------------------


class FakeSupabaseAdmin:
    def __init__(self):
        self.invited: list[str] = []
        self.fail_with: Exception | None = None

    def invite(self, email, display_name, redirect_to):
        if self.fail_with:
            raise self.fail_with
        self.invited.append(email)
        return uuid.uuid4()


@pytest.fixture
def client(empty_database_url, db, tmp_path):
    """App con la cadena real de dependencias: token -> miembro -> negocio -> RLS."""
    app = create_app(
        Settings(frontend_dist=tmp_path, supabase_url=SUPABASE_URL, admin_emails=ADMIN_EMAIL)
    )
    pool = ConnectionPool(
        empty_database_url,
        min_size=1,
        max_size=4,
        configure=lambda conn: conn.execute("SET ROLE app_api") and conn.commit(),
    )
    app.state.pool = pool
    app.state.token_verifier = verifier
    app.state.supabase_admin = FakeSupabaseAdmin()
    with pool:
        yield TestClient(app)


@pytest.fixture
def owner(db):
    """Dueño de un negocio activo con un equipo cargado."""
    business = create_business(db, "Celulares Centro")
    create_device(db, business)
    user_id = uuid.uuid4()
    db.execute(
        "INSERT INTO members (user_id, business_id, display_name) VALUES (%s, %s, 'Ana')",
        (user_id, business),
    )
    return {"user_id": user_id, "business": business, "token": make_token(user_id)}


def test_requests_without_token_are_rejected(client):
    assert client.get("/api/devices").status_code == 401
    assert client.get("/api/me").status_code == 401


def test_invalid_token_is_rejected(client):
    assert client.get("/api/devices", headers=auth(make_token(key=OTHER_KEY))).status_code == 401


def test_owner_sees_only_its_business(client, db, owner):
    other = create_business(db, "Otro")
    create_device(db, other, "353918104588765")

    devices = client.get("/api/devices", headers=auth(owner["token"])).json()

    assert len(devices) == 1


def test_me_for_owner(client, owner):
    me = client.get("/api/me", headers=auth(owner["token"])).json()
    billing = me["business"].pop("billing")

    assert me == {
        "email": "owner@example.com",
        "name": "Ana",
        "is_admin": False,
        "business": {"name": "Celulares Centro", "status": "active"},
    }
    assert billing["state"] in {"paid", "due", "overdue"}


def test_user_without_business_cannot_use_the_app(client):
    token = make_token()

    assert client.get("/api/devices", headers=auth(token)).status_code == 403
    assert client.get("/api/me", headers=auth(token)).json()["business"] is None


def test_suspended_business_is_blocked_but_can_see_why(client, db, owner):
    db.execute("UPDATE businesses SET status = 'suspended' WHERE id = %s", (owner["business"],))

    response = client.get("/api/devices", headers=auth(owner["token"]))

    assert response.status_code == 403
    assert response.json()["detail"] == "La cuenta del comercio está suspendida"
    me = client.get("/api/me", headers=auth(owner["token"])).json()
    assert me["business"]["status"] == "suspended"


# Panel de administración -----------------------------------------------------

ADMIN = auth(make_token(email=ADMIN_EMAIL))
NEW_BUSINESS = {
    "business_name": "Celulares Norte",
    "owner_name": "Juan",
    "owner_email": "Juan@Example.com",
}


def test_admin_endpoints_reject_non_admins(client, owner):
    assert client.get("/api/admin/businesses", headers=auth(owner["token"])).status_code == 403


def test_admin_lists_all_businesses_but_no_business_data(client, owner):
    businesses = client.get("/api/admin/businesses", headers=ADMIN).json()

    assert [b["name"] for b in businesses] == ["Celulares Centro"]
    assert client.get("/api/devices", headers=ADMIN).status_code == 403
    assert client.get("/api/me", headers=ADMIN).json()["is_admin"] is True


def test_admin_creates_business_and_invites_owner(client):
    response = client.post("/api/admin/businesses", headers=ADMIN, json=NEW_BUSINESS)

    assert response.status_code == 201
    created = response.json()
    assert created["name"] == "Celulares Norte"
    assert created["owner_email"] == "juan@example.com"
    assert created["status"] == "active"
    assert client.app.state.supabase_admin.invited == ["juan@example.com"]


def test_failed_invitation_leaves_no_business(client):
    client.app.state.supabase_admin.fail_with = UserAlreadyExists()

    response = client.post("/api/admin/businesses", headers=ADMIN, json=NEW_BUSINESS)

    assert response.status_code == 409
    assert client.get("/api/admin/businesses", headers=ADMIN).json() == []


def test_email_failure_is_reported_and_leaves_no_business(client):
    client.app.state.supabase_admin.fail_with = InviteFailed("Error sending invite email")

    response = client.post("/api/admin/businesses", headers=ADMIN, json=NEW_BUSINESS)

    assert response.status_code == 502
    assert "Error sending invite email" in response.json()["detail"]
    assert client.get("/api/admin/businesses", headers=ADMIN).json() == []


def test_admin_suspends_and_reactivates(client, owner):
    url = f"/api/admin/businesses/{owner['business']}"

    assert client.post(f"{url}/suspend", headers=ADMIN).json()["status"] == "suspended"
    assert client.get("/api/devices", headers=auth(owner["token"])).status_code == 403
    assert client.post(f"{url}/reactivate", headers=ADMIN).json()["status"] == "active"
    assert client.get("/api/devices", headers=auth(owner["token"])).status_code == 200


def test_owner_cannot_suspend_or_create_businesses_directly(db, owner):
    """Aunque la API tuviera un error, sin la marca de admin la base lo impide."""
    import psycopg

    from tests.test_row_level_security import as_api

    as_api(db, business_id=owner["business"], user_id=owner["user_id"])
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        db.execute("INSERT INTO businesses (name) VALUES ('intruso')")
    updated = db.execute(
        "UPDATE businesses SET status = 'active' WHERE id = %s RETURNING id", (owner["business"],)
    ).fetchall()
    assert updated == []
