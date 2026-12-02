from datetime import date
from decimal import Decimal

import httpx
import pytest
from fastapi.testclient import TestClient
from psycopg_pool import ConnectionPool

from app.config import Settings
from app.db import get_connection
from app.exchange_rates import repository
from app.exchange_rates.bcra import BcraClient
from app.exchange_rates.models import BCRA, DailyRate
from app.exchange_rates.service import sync_usd_rates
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
        sync_usd_rates(pool, fake_bcra(), date(2026, 12, 2))
        sync_usd_rates(pool, fake_bcra(), date(2026, 12, 2))

    assert repository.latest_rate(db, BCRA) == DailyRate(date(2026, 12, 1), Decimal("1617.0000"))
    assert db.execute("SELECT count(*) FROM exchange_rates").fetchone() == (2,)


def test_api_role_can_save_and_read_rates_without_a_business(db):
    as_api(db)

    repository.save_rates(db, BCRA, [DailyRate(date(2026, 12, 1), Decimal("1617"))])

    assert repository.latest_rate(db, BCRA).rate == Decimal("1617.0000")


@pytest.fixture
def api(db, tmp_path):
    app = create_app(Settings(frontend_dist=tmp_path))
    app.dependency_overrides[get_connection] = lambda: db
    return TestClient(app)


def test_latest_endpoint_returns_the_most_recent_rate(db, api):
    rates = [
        DailyRate(date(2026, 11, 30), Decimal("1610")),
        DailyRate(date(2026, 12, 1), Decimal("1617")),
    ]
    repository.save_rates(db, BCRA, rates)

    response = api.get("/api/exchange-rates/latest")

    assert response.status_code == 200
    assert response.json() == {"source": "BCRA", "rate_date": "2026-12-01", "rate": "1617.0000"}


def test_latest_endpoint_returns_404_without_rates(api):
    assert api.get("/api/exchange-rates/latest").status_code == 404
