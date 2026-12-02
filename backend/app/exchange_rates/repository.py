from collections.abc import Iterable
from datetime import date

import psycopg

from app.exchange_rates.models import DailyRate


def save_rates(conn: psycopg.Connection, source: str, rates: Iterable[DailyRate]) -> None:
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO exchange_rates (rate_date, source, rate) VALUES (%s, %s, %s)"
            " ON CONFLICT (rate_date, source)"
            " DO UPDATE SET rate = EXCLUDED.rate, fetched_at = now()",
            [(r.rate_date, source, r.rate) for r in rates],
        )


def latest_rate(conn: psycopg.Connection, source: str) -> DailyRate | None:
    row = conn.execute(
        "SELECT rate_date, rate FROM exchange_rates WHERE source = %s"
        " ORDER BY rate_date DESC LIMIT 1",
        (source,),
    ).fetchone()
    return DailyRate(*row) if row else None


def rate_on(conn: psycopg.Connection, source: str, day: date) -> DailyRate | None:
    """Cotización vigente en `day`: la del mismo día o la última anterior (fines de semana)."""
    row = conn.execute(
        "SELECT rate_date, rate FROM exchange_rates WHERE source = %s AND rate_date <= %s"
        " ORDER BY rate_date DESC LIMIT 1",
        (source, day),
    ).fetchone()
    return DailyRate(*row) if row else None
