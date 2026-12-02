-- Ingreso con Supabase Auth y panel de administración.
--
-- La API fija en cada transacción, después de validar el token del usuario:
--   app.user_id   -> id del usuario de Supabase Auth
--   app.is_admin  -> 'true' solo si el correo del token es de un administrador
-- El administrador no tiene negocio: ve y gestiona todos los negocios y sus dueños,
-- pero no los datos de stock, ventas ni clientes.

-- Correo del dueño, copiado al invitarlo, para mostrarlo en el panel.
ALTER TABLE members ADD COLUMN email text;

CREATE FUNCTION app_is_admin() RETURNS boolean
    LANGUAGE sql STABLE
    AS $$ SELECT coalesce(current_setting('app.is_admin', true), '') = 'true' $$;

GRANT EXECUTE ON FUNCTION app_is_admin() TO app_api;

-- Un usuario ve el negocio al que pertenece (para saludar y saber si está suspendido).
CREATE POLICY member_business ON businesses FOR SELECT TO app_api
    USING (id IN (SELECT business_id FROM members WHERE user_id = app_current_user()));

-- Administración: alta, suspensión y reactivación de negocios y sus dueños.
GRANT INSERT, UPDATE ON businesses, members TO app_api;

CREATE POLICY admin_all ON businesses TO app_api
    USING (app_is_admin()) WITH CHECK (app_is_admin());

CREATE POLICY admin_all ON members TO app_api
    USING (app_is_admin()) WITH CHECK (app_is_admin());

-- La función nueva tampoco debe quedar expuesta por la API pública de Supabase.
DO $$
DECLARE
    r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON FUNCTION app_is_admin() FROM %I', r);
        END IF;
    END LOOP;
END
$$;
