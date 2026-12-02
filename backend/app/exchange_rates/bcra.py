"""Cliente de la API de Estadísticas Cambiarias del BCRA (dólar oficial)."""

from datetime import date
from decimal import Decimal

import httpx

from app.exchange_rates.models import DailyRate

BASE_URL = "https://api.bcra.gob.ar/estadisticascambiarias/v1.0"


class BcraClient:
    def __init__(self, http: httpx.Client) -> None:
        self._http = http

    def usd_rates(self, since: date, until: date) -> list[DailyRate]:
        """Cotizaciones del dólar entre dos fechas. El BCRA solo publica días hábiles."""
        response = self._http.get(
            f"{BASE_URL}/Cotizaciones/USD",
            params={"fechadesde": since.isoformat(), "fechahasta": until.isoformat()},
        )
        response.raise_for_status()
        return [
            DailyRate(date.fromisoformat(day["fecha"]), Decimal(str(quote["tipoCotizacion"])))
            for day in response.json()["results"]
            for quote in day["detalle"]
            if quote["codigoMoneda"] == "USD"
        ]
