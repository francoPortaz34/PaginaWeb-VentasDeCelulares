import random
from datetime import date, timedelta
from decimal import Decimal

import pytest

from app.demo_data import SALES, STOCK, ensure_empty, find_business, load, make_imei
from app.devices.imei import is_valid_imei
from app.exchange_rates import repository as rates
from app.exchange_rates.models import BLUE, DailyRate

TODAY = date(2026, 12, 21)


@pytest.fixture
def rate(db):
    rates.save_rates(db, BLUE, [DailyRate(TODAY - timedelta(days=90), Decimal("1500"))])


def test_imeis_are_valid():
    rng = random.Random(1)  # noqa: S311
    assert all(is_valid_imei(make_imei(rng)) for _ in range(200))


def test_loads_the_example(db, business, rate):
    counts = load(db, business, TODAY)

    def count(sql):
        return db.execute(sql, (business,)).fetchone()[0]

    assert counts["ventas"] == count("SELECT count(*) FROM sales WHERE business_id = %s")
    assert counts["clientes"] == count("SELECT count(*) FROM customers WHERE business_id = %s")
    assert counts["equipos"] == count("SELECT count(*) FROM devices WHERE business_id = %s")
    available = "SELECT count(*) FROM devices WHERE business_id = %s AND status = 'available'"
    # Los usados de las partes de pago quedan disponibles, sin precio.
    assert count(available) == len(STOCK) + sum(1 for sale in SALES if sale.trade_in)
    without_price = "SELECT count(*) FROM devices WHERE business_id = %s AND price IS NULL"
    assert count(without_price) == 2
    pending = "SELECT count(*) FROM supplier_debts WHERE business_id = %s AND paid_on IS NULL"
    assert count(pending) == 2


def test_only_loads_into_an_empty_business(db, business, rate):
    ensure_empty(db, business)
    load(db, business, TODAY)
    with pytest.raises(SystemExit, match="ya tiene datos"):
        ensure_empty(db, business)


def test_finds_the_business_by_name(db, business):
    assert find_business(db, "  mío ") == business
    with pytest.raises(SystemExit, match="ninguno"):
        find_business(db, "Otro")
