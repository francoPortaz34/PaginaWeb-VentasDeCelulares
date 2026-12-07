import logging

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

router = APIRouter(tags=["health"])
logger = logging.getLogger(__name__)

# Si la base no da una conexión en este tiempo, se considera caída.
DB_TIMEOUT_SECONDS = 3


@router.get("/health")
def health(request: Request) -> JSONResponse:
    """Estado para el monitor externo: la app responde y la base también.

    No muestra detalles del error: es una ruta pública.
    """
    try:
        with request.app.state.pool.connection(timeout=DB_TIMEOUT_SECONDS) as conn:
            conn.execute("SELECT 1")
    except Exception:
        logger.exception("Control de estado: la base no responde")
        return JSONResponse({"status": "error"}, status_code=503)
    return JSONResponse({"status": "ok"})
