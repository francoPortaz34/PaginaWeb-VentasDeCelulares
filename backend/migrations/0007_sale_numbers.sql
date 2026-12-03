-- Número de venta correlativo por negocio (Nº 0001, 0002...), para el comprobante.
-- Las anuladas conservan su número: un número nunca se reutiliza.

ALTER TABLE sales ADD COLUMN number integer;

-- Ventas existentes: numeradas por fecha de venta y de carga.
UPDATE sales s SET number = n.number
FROM (
    SELECT id, row_number() OVER (PARTITION BY business_id ORDER BY sold_on, created_at) AS number
    FROM sales
) n
WHERE n.id = s.id;

ALTER TABLE sales
    ALTER COLUMN number SET NOT NULL,
    ADD CONSTRAINT sales_number_positive CHECK (number > 0),
    ADD CONSTRAINT sales_business_number_key UNIQUE (business_id, number);

-- Lo asigna siempre la base: siguiente al último del negocio. El bloqueo por
-- negocio (hasta el fin de la transacción) evita que dos ventas simultáneas
-- tomen el mismo número.
CREATE FUNCTION assign_sale_number() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended('sales:' || NEW.business_id::text, 0));
    SELECT coalesce(max(number), 0) + 1 INTO NEW.number
    FROM sales WHERE business_id = NEW.business_id;
    RETURN NEW;
END
$$;

CREATE TRIGGER sales_assign_number
    BEFORE INSERT ON sales
    FOR EACH ROW EXECUTE FUNCTION assign_sale_number();

-- Tampoco se expone por la API pública de Supabase.
DO $$
DECLARE
    r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON FUNCTION assign_sale_number() FROM %I', r);
        END IF;
    END LOOP;
END
$$;
