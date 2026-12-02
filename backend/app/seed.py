"""Carga un negocio de prueba con equipos de ejemplo. Solo para desarrollo.

Uso: uv run python -m app.seed
"""

from uuid import UUID

import psycopg

from app.config import get_settings

DEV_BUSINESS_ID = UUID("00000000-0000-4000-8000-000000000001")
DEV_USER_ID = UUID("00000000-0000-4000-8000-000000000002")

# (marca, modelo, GB, color, IMEI, costo, moneda costo, precio, moneda precio, estado, proveedor)
DEVICES = [
    ("Apple", "iPhone 15 Pro", 256, "Titanio natural", "356938035643809",
     "850", "USD", "1050", "USD", "available", "Distribuidora Norte"),
    ("Apple", "iPhone 13", 128, "Medianoche", "353918104588765",
     "420", "USD", "560", "USD", "available", "Cliente particular"),
    ("Samsung", "Galaxy S24", 256, "Negro ónix", "351756051523993",
     "690", "USD", "870", "USD", "available", "Distribuidora Norte"),
    ("Samsung", "Galaxy A55", 128, "Azul", "356709081763456",
     "380000", "ARS", "520000", "ARS", "available", "Mayorista Centro"),
    ("Motorola", "Edge 50 Fusion", 256, "Verde", "359211089372510",
     "330000", "ARS", "455000", "ARS", "available", "Mayorista Centro"),
    ("Xiaomi", "Redmi Note 13", 256, "Gris", "862470063015780",
     "210", "USD", "290", "USD", "sold", "Mayorista Centro"),
    ("Apple", "iPhone 11", 64, "Blanco", "352011112345674",
     "200", "USD", "280", "USD", "retired", "Cliente particular"),
]  # fmt: skip


def seed(database_url: str) -> None:
    with psycopg.connect(database_url) as conn:
        conn.execute(
            "INSERT INTO businesses (id, name) VALUES (%s, 'Negocio de prueba')"
            " ON CONFLICT (id) DO NOTHING",
            (DEV_BUSINESS_ID,),
        )
        conn.execute(
            "INSERT INTO members (user_id, business_id, display_name) VALUES (%s, %s, 'Franco')"
            " ON CONFLICT (user_id) DO NOTHING",
            (DEV_USER_ID, DEV_BUSINESS_ID),
        )
        with conn.cursor() as cur:
            cur.executemany(
                "INSERT INTO devices (business_id, brand, model, storage_gb, color, imei,"
                " cost, cost_currency, price, price_currency, status, supplier)"
                " VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
                " ON CONFLICT (business_id, imei) DO NOTHING",
                [(DEV_BUSINESS_ID, *device) for device in DEVICES],
            )


if __name__ == "__main__":
    settings = get_settings()
    if not settings.is_development or not settings.migrations_database_url:
        raise SystemExit("El seed solo corre en desarrollo y necesita MIGRATIONS_DATABASE_URL")
    seed(settings.migrations_database_url)
    print(f"Negocio de prueba listo: DEV_BUSINESS_ID={DEV_BUSINESS_ID}")
