-- Vencimiento propio de cada comercio, en lugar del día 5 para todos.
--
-- next_due_on es el día en que tiene que pagar. Lo pone el administrador al dar de
-- alta el comercio (el fin de la prueba gratis) y lo puede cambiar; cada pago lo
-- corre un mes. in_trial queda en true hasta el primer pago: así se muestra
-- "Prueba gratis hasta el …" sin tener que leer los pagos en cada request.

ALTER TABLE businesses
    ADD COLUMN next_due_on date,
    ADD COLUMN in_trial    boolean NOT NULL DEFAULT true;

-- Los comercios que ya existen conservan su vencimiento: el 5 del mes siguiente al
-- último mes pago.
UPDATE businesses
SET next_due_on = coalesce(paid_through + 5, current_date),
    in_trial = NOT EXISTS (
        SELECT 1 FROM subscription_payments p WHERE p.business_id = businesses.id
    );

-- Sin fecha explícita, la prueba dura 7 días (el alta desde Admin siempre la manda).
ALTER TABLE businesses
    ALTER COLUMN next_due_on SET NOT NULL,
    ALTER COLUMN next_due_on SET DEFAULT current_date + 7,
    DROP COLUMN paid_through;

-- Cada pago cubre el período que empieza en el vencimiento que pagó.
ALTER TABLE subscription_payments RENAME COLUMN month TO covers_from;
ALTER TABLE subscription_payments DROP CONSTRAINT subscription_payments_month_check;
