from dataclasses import dataclass
from datetime import date
from decimal import Decimal

# Fuentes guardadas en `exchange_rates.source`.
BCRA = "BCRA"  # Dólar oficial: solo informativo.
BLUE = "BLUE"  # Dólar blue (venta): el que se usa para convertir montos.


@dataclass(frozen=True)
class DailyRate:
    """Pesos por dólar en una fecha."""

    rate_date: date
    rate: Decimal
