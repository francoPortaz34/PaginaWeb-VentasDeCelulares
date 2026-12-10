from datetime import date
from decimal import Decimal

import httpx
import pytest
from fastapi.testclient import TestClient
from psycopg_pool import ConnectionPool

from app.config import Settings
from app.db import get_connection
from app.exchange_rates import repository
from app.exchange_rates.argentina_datos import ArgentinaDatosClient
from app.exchange_rates.bcra import BcraClient
from app.exchange_rates.models import BCRA, BLUE, DailyRate
from app.exchange_rates.service import sync_blue_rates, sync_official_rates
from app.main import create_app
from tests.test_row_level_security import as_api

BCRA_RESPONSE = {
    "status": 200,
    "results": [
        {"fecha": "2026-12-01", "detalle": [{"codigoMoneda": "USD", "tipoCotizacion": 1617.0}]},
        {"fecha": "2026-11-30", "detalle": [{"codigoMoneda": "USD", "tipoCotizacion": 1610.5}]},
    ],
}


def fake_bcra(requests: list[httpx.Request] | None = None) -> BcraClient:
    def handler(request: httpx.Request) -> httpx.Response:
        if requests is not None:
            requests.append(request)
        return httpx.Response(200, json=BCRA_RESPONSE)

    return BcraClient(httpx.Client(transport=httpx.MockTransport(handler)))


BLUE_RESPONSE = [
    {"casa": "blue", "compra": 1590, "venta": 1610, "fecha": "2026-11-20"},
    {"casa": "blue", "compra": 1630, "venta": 1650.5, "fecha": "2026-11-30"},
    {"casa": "blue", "compra": 1640, "venta": 1660, "fecha": "2026-12-01"},
]


def fake_blue(response: list[dict] = BLUE_RESPONSE) -> ArgentinaDatosClient:
    handler = lambda _: httpx.Response(200, json=response)  # noqa: E731
    return ArgentinaDatosClient(httpx.Client(transport=httpx.MockTransport(handler)))


def test_client_parses_usd_rates_and_sends_the_range():
    requests: list[httpx.Request] = []

    rates = fake_bcra(requests).usd_rates(date(2026, 11, 22), date(2026, 12, 2))

    assert rates == [
        DailyRate(date(2026, 12, 1), Decimal("1617.0")),
        DailyRate(date(2026, 11, 30), Decimal("1610.5")),
    ]
    assert requests[0].url.params["fechadesde"] == "2026-11-22"
    assert requests[0].url.params["fechahasta"] == "2026-12-02"


def test_client_raises_on_http_error():
    client = BcraClient(httpx.Client(transport=httpx.MockTransport(lambda _: httpx.Response(500))))
    with pytest.raises(httpx.HTTPStatusError):
        client.usd_rates(date(2026, 12, 1), date(2026, 12, 2))


def test_sync_saves_rates_and_is_idempotent(db, empty_database_url):
    with ConnectionPool(empty_database_url, min_size=1, max_size=1) as pool:
        sync_official_rates(pool, fake_bcra(), date(2026, 12, 2))
        sync_official_rates(pool, fake_bcra(), date(2026, 12, 2))

    assert repository.latest_rate(db, BCRA) == DailyRate(date(2026, 12, 1), Decimal("1617.0000"))
    assert db.execute("SELECT count(*) FROM exchange_rates").fetchone() == (2,)


def test_blue_client_uses_the_selling_price_since_a_date():
    assert fake_blue().blue_rates(date(2026, 11, 30)) == [
        DailyRate(date(2026, 11, 30), Decimal("1650.5")),
        DailyRate(date(2026, 12, 1), Decimal("1660")),
    ]


def test_blue_client_raises_on_http_error():
    client = ArgentinaDatosClient(
        httpx.Client(transport=httpx.MockTransport(lambda _: httpx.Response(500)))
    )
    with pytest.raises(httpx.HTTPStatusError):
        client.blue_rates(date(2026, 12, 1))


def test_blue_sync_brings_the_whole_history_first_and_then_only_recent_days(db, empty_database_url):
    with ConnectionPool(empty_database_url, min_size=1, max_size=1) as pool:
        assert sync_blue_rates(pool, fake_blue()) == 3
        assert sync_blue_rates(pool, fake_blue()) == 2

    assert repository.latest_rate(db, BLUE) == DailyRate(date(2026, 12, 1), Decimal("1660.0000"))
    assert db.execute("SELECT count(*) FROM exchange_rates").fetchone() == (3,)


def test_api_role_can_save_and_read_rates_without_a_business(db):
    as_api(db)

    repository.save_rates(db, BCRA, [DailyRate(date(2026, 12, 1), Decimal("1617"))])

    assert repository.latest_rate(db, BCRA).rate == Decimal("1617.0000")


@pytest.fixture
def api(db, tmp_path):
    app = create_app(Settings(frontend_dist=tmp_path))
    app.dependency_overrides[get_connection] = lambda: db
    return TestClient(app)


def test_latest_endpoint_returns_the_most_recent_blue_and_official_rates(db, api):
    repository.save_rates(
        db,
        BCRA,
        [
            DailyRate(date(2026, 11, 30), Decimal("1610")),
            DailyRate(date(2026, 12, 1), Decimal("1617")),
        ],
    )
    repository.save_rates(db, BLUE, [DailyRate(date(2026, 12, 1), Decimal("1660"))])

    response = api.get("/api/exchange-rates/latest")

    assert response.status_code == 200
    assert response.json() == {
        "blue": {"source": "BLUE", "rate_date": "2026-12-01", "rate": "1660.0000"},
        "official": {"source": "BCRA", "rate_date": "2026-12-01", "rate": "1617.0000"},
    }


def test_latest_endpoint_works_without_the_official_rate(db, api):
    repository.save_rates(db, BLUE, [DailyRate(date(2026, 12, 1), Decimal("1660"))])

    assert api.get("/api/exchange-rates/latest").json()["official"] is None


def test_latest_endpoint_returns_404_without_blue_rates(db, api):
    repository.save_rates(db, BCRA, [DailyRate(date(2026, 12, 1), Decimal("1617"))])

    assert api.get("/api/exchange-rates/latest").status_code == 404
