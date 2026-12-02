from dataclasses import dataclass
from datetime import date
from decimal import Decimal

BCRA = "BCRA"


@dataclass(frozen=True)
class DailyRate:
    """Pesos por dólar en una fecha."""

    rate_date: date
    rate: Decimal
