import psycopg
import pytest

IMEI = "356938035643809"


def create_business(db, name="Local"):
    sql = "INSERT INTO businesses (name) VALUES (%s) RETURNING id"
    return db.execute(sql, (name,)).fetchone()[0]


def create_device(db, business_id, imei=IMEI):
    return db.execute(
        "INSERT INTO devices (business_id, brand, model, storage_gb, imei,"
        " cost, cost_currency, price, price_currency)"
        " VALUES (%s, 'Apple', 'iPhone 13', 128, %s, 400, 'USD', 550, 'USD') RETURNING id",
        (business_id, imei),
    ).fetchone()[0]


def create_customer(db, business_id):
    return db.execute(
        "INSERT INTO customers (business_id, full_name) VALUES (%s, 'Ana Pérez') RETURNING id",
        (business_id,),
    ).fetchone()[0]


def create_sale(db, business_id, device_id, customer_id, payment="cash", installments=None):
    db.execute(
        "INSERT INTO sales (business_id, device_id, customer_id, price, currency,"
        " cost, cost_currency, exchange_rate, payment_method, installments)"
        " VALUES (%s, %s, %s, 550, 'USD', 400, 'USD', 1200, %s, %s)",
        (business_id, device_id, customer_id, payment, installments),
    )


@pytest.mark.parametrize("imei", ["12345", "35693803564380X", "3569380356438091"])
def test_rejects_malformed_imei(db, imei):
    business = create_business(db)
    with pytest.raises(psycopg.errors.CheckViolation):
        create_device(db, business, imei)


def test_imei_is_unique_within_a_business(db):
    business = create_business(db)
    create_device(db, business)
    with pytest.raises(psycopg.errors.UniqueViolation):
        create_device(db, business)


def test_same_imei_is_allowed_in_another_business(db):
    create_device(db, create_business(db, "A"))
    create_device(db, create_business(db, "B"))


def test_rejects_unknown_currency(db):
    business = create_business(db)
    with pytest.raises(psycopg.errors.CheckViolation):
        db.execute(
            "INSERT INTO expenses (business_id, description, amount, currency, exchange_rate)"
            " VALUES (%s, 'Alquiler', 100, 'EUR', 1200)",
            (business,),
        )


def test_sale_cannot_use_a_device_from_another_business(db):
    mine, other = create_business(db, "A"), create_business(db, "B")
    foreign_device = create_device(db, other)
    with pytest.raises(psycopg.errors.ForeignKeyViolation):
        create_sale(db, mine, foreign_device, create_customer(db, mine))


def test_card_sale_requires_installments(db):
    business = create_business(db)
    device, customer = create_device(db, business), create_customer(db, business)
    with pytest.raises(psycopg.errors.CheckViolation):
        create_sale(db, business, device, customer, payment="card")
    create_sale(db, business, device, customer, payment="card", installments=3)


def test_non_card_sale_rejects_installments(db):
    business = create_business(db)
    device, customer = create_device(db, business), create_customer(db, business)
    with pytest.raises(psycopg.errors.CheckViolation):
        create_sale(db, business, device, customer, payment="cash", installments=3)


def test_sale_numbers_are_independent_per_business(db):
    numbers = []
    for name in ("A", "B"):
        business = create_business(db, name)
        create_sale(db, business, create_device(db, business), create_customer(db, business))
        numbers.append(
            db.execute("SELECT number FROM sales WHERE business_id = %s", (business,)).fetchone()[0]
        )

    assert numbers == [1, 1]


def test_existing_sales_are_numbered_by_date(empty_database_url, tmp_path):
    import shutil

    from app.migrate import MIGRATIONS_DIR, migrate

    for file in sorted(MIGRATIONS_DIR.glob("*.sql")):
        if file.stem < "0007":
            shutil.copy(file, tmp_path)
    migrate(empty_database_url, tmp_path)

    with psycopg.connect(empty_database_url, autocommit=True) as db:
        business = create_business(db)
        customer = create_customer(db, business)
        for imei, day in [(IMEI, "2026-12-02"), ("490154203237518", "2026-11-30")]:
            create_sale(db, business, create_device(db, business, imei), customer)
            db.execute("UPDATE sales SET sold_on = %s WHERE sold_on = current_date", (day,))

        migrate(empty_database_url)

        rows = db.execute("SELECT sold_on::text, number FROM sales ORDER BY number").fetchall()
        assert rows == [("2026-11-30", 1), ("2026-12-02", 2)]
