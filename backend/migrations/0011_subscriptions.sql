-- Suscripción mensual de cada comercio.
--
-- Todos pagan el mismo día: el mes vence el 5. Desde el 6, si el mes no está pago,
-- el comercio figura como "suspendido temporalmente" (solo se marca: la suspensión
-- real la hace el administrador). paid_through es el último día del último mes
-- pago; al registrar un pago se corre hasta el fin del mes que cubre.

ALTER TABLE businesses
    ADD COLUMN monthly_fee  money_amount,
    ADD COLUMN fee_currency currency_code NOT NULL DEFAULT 'ARS',
    ADD COLUMN paid_through date;

-- Los comercios que ya existen arrancan con el mes en curso cubierto, para que
-- nadie aparezca debiendo al aplicar la migración.
UPDATE businesses
SET paid_through = (date_trunc('month', current_date) + interval '1 month - 1 day')::date;

CREATE TABLE subscription_payments (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id uuid NOT NULL REFERENCES businesses (id),
    paid_on     date NOT NULL,
    amount      money_amount NOT NULL,
    currency    currency_code NOT NULL,
    -- Primer día del mes que cubre el pago.
    month       date NOT NULL CHECK (month = date_trunc('month', month)::date),
    note        text CHECK (length(note) <= 200),
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX subscription_payments_business_idx
    ON subscription_payments (business_id, month DESC);

-- Datos para cobrar (alias, CBU, titular y WhatsApp del administrador): una sola
-- fila, que ven todos los comercios y edita solo el administrador.
CREATE TABLE payment_settings (
    id       boolean PRIMARY KEY DEFAULT true CHECK (id),
    alias    text CHECK (length(alias) <= 60),
    cbu      text CHECK (cbu ~ '^\d{22}$'),
    holder   text CHECK (length(holder) <= 120),
    whatsapp text CHECK (whatsapp ~ '^\d{8,15}$')
);

INSERT INTO payment_settings DEFAULT VALUES;

ALTER TABLE subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_settings      ENABLE ROW LEVEL SECURITY;

-- El comercio ve sus pagos; los registra el administrador. Sin DELETE.
GRANT SELECT, INSERT ON subscription_payments TO app_api;

CREATE POLICY own_payments ON subscription_payments FOR SELECT TO app_api
    USING (business_id = app_current_business());

CREATE POLICY admin_all ON subscription_payments TO app_api
    USING (app_is_admin()) WITH CHECK (app_is_admin());

GRANT SELECT, UPDATE ON payment_settings TO app_api;

CREATE POLICY anyone_reads ON payment_settings FOR SELECT TO app_api
    USING (true);

CREATE POLICY admin_updates ON payment_settings FOR UPDATE TO app_api
    USING (app_is_admin()) WITH CHECK (app_is_admin());

-- Igual que en 0002: las tablas nuevas no quedan expuestas por la API de Supabase.
DO $$
DECLARE
    r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON subscription_payments, payment_settings FROM %I', r);
        END IF;
    END LOOP;
END
$$;
