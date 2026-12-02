import asyncio
import logging
from datetime import date

from psycopg_pool import ConnectionPool

from app.exchange_rates.bcra import BcraClient
from app.exchange_rates.service import sync_usd_rates

logger = logging.getLogger(__name__)


async def run_periodic_sync(pool: ConnectionPool, client: BcraClient, every_hours: float) -> None:
    """Sincroniza al iniciar y luego cada `every_hours`. Un fallo no detiene el ciclo."""
    while True:
        try:
            count = await asyncio.to_thread(sync_usd_rates, pool, client, date.today())
            logger.info("Cotizaciones BCRA sincronizadas: %s", count)
        except Exception:
            logger.exception("No se pudieron sincronizar las cotizaciones del BCRA")
        await asyncio.sleep(every_hours * 3600)
