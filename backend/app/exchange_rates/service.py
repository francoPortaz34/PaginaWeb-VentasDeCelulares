from datetime import date, timedelta

from psycopg_pool import ConnectionPool

from app.exchange_rates import repository
from app.exchange_rates.bcra import BcraClient
from app.exchange_rates.models import BCRA

# Cubre fines de semana largos y feriados, en los que el BCRA no publica.
LOOKBACK_DAYS = 10


def sync_usd_rates(pool: ConnectionPool, client: BcraClient, today: date) -> int:
    """Trae las cotizaciones recientes del BCRA y las guarda. Devuelve cuántas recibió."""
    rates = client.usd_rates(today - timedelta(days=LOOKBACK_DAYS), today)
    with pool.connection() as conn:
        repository.save_rates(conn, BCRA, rates)
    return len(rates)
