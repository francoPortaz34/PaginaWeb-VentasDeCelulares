from datetime import date, timedelta

from psycopg_pool import ConnectionPool

from app.exchange_rates import repository
from app.exchange_rates.argentina_datos import ArgentinaDatosClient
from app.exchange_rates.bcra import BcraClient
from app.exchange_rates.models import BCRA, BLUE

# Cubre fines de semana largos y feriados, en los que no se publica.
LOOKBACK_DAYS = 10


def sync_official_rates(pool: ConnectionPool, client: BcraClient, today: date) -> int:
    """Trae las cotizaciones recientes del BCRA y las guarda. Devuelve cuántas recibió."""
    rates = client.usd_rates(today - timedelta(days=LOOKBACK_DAYS), today)
    with pool.connection() as conn:
        repository.save_rates(conn, BCRA, rates)
    return len(rates)


def sync_blue_rates(pool: ConnectionPool, client: ArgentinaDatosClient) -> int:
    """Guarda el blue. La primera vez trae todo el historial, así los equipos viejos
    también se convierten con el blue de su fecha; después, solo lo reciente."""
    with pool.connection() as conn:
        last = repository.latest_rate(conn, BLUE)
    since = last.rate_date - timedelta(days=LOOKBACK_DAYS) if last else date.min
    rates = client.blue_rates(since)
    with pool.connection() as conn:
        repository.save_rates(conn, BLUE, rates)
    return len(rates)
