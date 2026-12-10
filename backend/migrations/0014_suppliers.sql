-- Proveedores y lo que se les debe.
--
-- Un proveedor se da de baja lógicamente (removed_at) y solo si no tiene deudas
-- pendientes. Cada deuda es un pedido: se anota pendiente y, al pagarla, se marca
-- con la fecha de pago y, si se eligió, el gasto que se registró por ese pago.
-- Una deuda pendiente cargada por error se anula (voided_at): no se borra.

CREATE TABLE suppliers (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id uuid NOT NULL REFERENCES businesses (id),
    name        text NOT NULL CHECK (btrim(name) <> '' AND length(name) <= 80),
    phone       text CHECK (length(phone) <= 30),
    notes       text CHECK (length(notes) <= 500),
    removed_at  timestamptz,
    created_at  timestamptz NOT NULL DEFAULT now(),
    -- Para que cada deuda apunte a un proveedor del mismo negocio.
    UNIQUE (business_id, id)
);

CREATE INDEX suppliers_business_idx ON suppliers (business_id, name);

CREATE TABLE supplier_debts (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id uuid NOT NULL,
    supplier_id uuid NOT NULL,
    incurred_on date NOT NULL,
    amount      money_amount NOT NULL CHECK (amount > 0),
    currency    currency_code NOT NULL,
    detail      text CHECK (length(detail) <= 120),
    paid_on     date,
    expense_id  uuid REFERENCES expenses (id),
    voided_at   timestamptz,
    created_at  timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (business_id, supplier_id) REFERENCES suppliers (business_id, id),
    CONSTRAINT supplier_debts_expense_needs_payment CHECK (expense_id IS NULL OR paid_on IS NOT NULL),
    CONSTRAINT supplier_debts_paid_or_voided CHECK (paid_on IS NULL OR voided_at IS NULL)
);

CREATE INDEX supplier_debts_supplier_idx ON supplier_debts (supplier_id, incurred_on DESC);

ALTER TABLE suppliers      ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_debts ENABLE ROW LEVEL SECURITY;

-- Datos del comercio: sin DELETE (las bajas son lógicas).
GRANT SELECT, INSERT, UPDATE ON suppliers, supplier_debts TO app_api;

CREATE POLICY tenant_isolation ON suppliers TO app_api
    USING (business_id = app_current_business())
    WITH CHECK (business_id = app_current_business());

CREATE POLICY tenant_isolation ON supplier_debts TO app_api
    USING (business_id = app_current_business())
    WITH CHECK (business_id = app_current_business());

-- Igual que en 0013: el rol de backups lee todo y no modifica nada.
GRANT SELECT ON suppliers, supplier_debts TO app_backup;
CREATE POLICY backup_read ON suppliers FOR SELECT TO app_backup USING (true);
CREATE POLICY backup_read ON supplier_debts FOR SELECT TO app_backup USING (true);

-- Igual que en 0002: las tablas nuevas no quedan expuestas por la API de Supabase.
DO $$
DECLARE
    r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON suppliers, supplier_debts FROM %I', r);
        END IF;
    END LOOP;
END
$$;
