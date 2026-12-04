-- El precio de venta de un equipo es opcional: un iPhone recibido como parte de
-- pago entra al stock sin precio, y no se puede vender hasta que se le ponga uno.
ALTER TABLE devices
    ALTER COLUMN price DROP NOT NULL,
    ALTER COLUMN price_currency DROP NOT NULL,
    ADD CONSTRAINT devices_price_with_currency
        CHECK ((price IS NULL) = (price_currency IS NULL));
