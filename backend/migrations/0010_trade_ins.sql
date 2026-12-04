-- Parte de pago: el cliente entrega un iPhone que entra al stock (sin precio de
-- venta) con costo igual al valor reconocido, en la moneda de la venta.
ALTER TABLE sales
    ADD COLUMN trade_in_device_id uuid,
    ADD COLUMN trade_in_value     money_amount,
    ADD CONSTRAINT sales_trade_in_device_fk
        FOREIGN KEY (business_id, trade_in_device_id) REFERENCES devices (business_id, id),
    ADD CONSTRAINT sales_trade_in_complete
        CHECK ((trade_in_device_id IS NULL) = (trade_in_value IS NULL)),
    ADD CONSTRAINT sales_trade_in_not_above_price
        CHECK (trade_in_value IS NULL OR (trade_in_value > 0 AND trade_in_value <= price)),
    ADD CONSTRAINT sales_trade_in_other_device
        CHECK (trade_in_device_id IS DISTINCT FROM device_id);

CREATE INDEX sales_trade_in_device_idx ON sales (trade_in_device_id)
    WHERE trade_in_device_id IS NOT NULL;
