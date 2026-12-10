import asyncio
import logging
from datetime import date

from psycopg_pool import ConnectionPool

from app.exchange_rates.argentina_datos import ArgentinaDatosClient
from app.exchange_rates.bcra import BcraClient
from app.exchange_rates.service import sync_blue_rates, sync_official_rates

logger = logging.getLogger(__name__)


async def run_periodic_sync(
    pool: ConnectionPool, bcra: BcraClient, blue: ArgentinaDatosClient, every_hours: float
) -> None:
    """Sincroniza al iniciar y luego cada `every_hours`. Un fallo no detiene el ciclo,
    y si falla una fuente la otra se sincroniza igual."""
    while True:
        try:
            count = await asyncio.to_thread(sync_official_rates, pool, bcra, date.today())
            logger.info("Cotizaciones BCRA sincronizadas: %s", count)
        except Exception:
            logger.exception("No se pudieron sincronizar las cotizaciones del BCRA")
        try:
            count = await asyncio.to_thread(sync_blue_rates, pool, blue)
            logger.info("Cotizaciones del blue sincronizadas: %s", count)
        except Exception:
            logger.exception("No se pudieron sincronizar las cotizaciones del blue")
        await asyncio.sleep(every_hours * 3600)
