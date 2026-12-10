"""Cliente de ArgentinaDatos para el dólar blue."""

from datetime import date
from decimal import Decimal

import httpx

from app.exchange_rates.models import DailyRate

BLUE_URL = "https://api.argentinadatos.com/v1/cotizaciones/dolares/blue"


class ArgentinaDatosClient:
    def __init__(self, http: httpx.Client) -> None:
        self._http = http

    def blue_rates(self, since: date) -> list[DailyRate]:
        """Valor de venta del blue desde `since`. La API devuelve todo el historial."""
        response = self._http.get(BLUE_URL)
        response.raise_for_status()
        rates = (
            DailyRate(date.fromisoformat(day["fecha"]), Decimal(str(day["venta"])))
            for day in response.json()
        )
        return [r for r in rates if r.rate_date >= since]
