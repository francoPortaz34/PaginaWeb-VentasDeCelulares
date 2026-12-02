-- Row Level Security: segunda barrera de aislamiento entre negocios.
--
-- La API se conecta con un usuario miembro de app_api (sin privilegios de
-- dueño) y, en cada transacción, fija quién consulta:
--
--   SELECT set_config('app.user_id', '<uuid>', true);
--   SELECT set_config('app.business_id', '<uuid>', true);
--
-- Aunque una consulta olvide filtrar por business_id, la base solo devuelve
-- y acepta filas del negocio fijado. Sin negocio fijado no se ve nada.
--
-- El usuario con login se crea fuera del repositorio (su clave es secreta):
--   CREATE ROLE api LOGIN PASSWORD '...' IN ROLE app_api;

-- Los roles son globales al servidor: puede existir por otra base del mismo Postgres.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_api') THEN
        CREATE ROLE app_api NOLOGIN;
    END IF;
END
$$;

CREATE FUNCTION app_current_business() RETURNS uuid
    LANGUAGE sql STABLE
    AS $$ SELECT nullif(current_setting('app.business_id', true), '')::uuid $$;

CREATE FUNCTION app_current_user() RETURNS uuid
    LANGUAGE sql STABLE
    AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

GRANT USAGE ON SCHEMA public TO app_api;
GRANT EXECUTE ON FUNCTION app_current_business(), app_current_user() TO app_api;

-- Todas las tablas con RLS: lo que no tiene política queda bloqueado.
ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE businesses        ENABLE ROW LEVEL SECURITY;
ALTER TABLE members           ENABLE ROW LEVEL SECURITY;
ALTER TABLE exchange_rates    ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers         ENABLE ROW LEVEL SECURITY;
ALTER TABLE devices           ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales             ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses          ENABLE ROW LEVEL SECURITY;

-- Negocio y miembros: solo lectura. El alta la hace el administrador.
GRANT SELECT ON businesses, members TO app_api;

CREATE POLICY own_business ON businesses FOR SELECT TO app_api
    USING (id = app_current_business());

-- Por user_id, para resolver a qué negocio pertenece quien inicia sesión.
CREATE POLICY own_membership ON members FOR SELECT TO app_api
    USING (user_id = app_current_user() OR business_id = app_current_business());

-- Cotizaciones: datos públicos, compartidos por todos los negocios.
GRANT SELECT, INSERT, UPDATE ON exchange_rates TO app_api;

CREATE POLICY shared_rates ON exchange_rates TO app_api
    USING (true) WITH CHECK (true);

-- Datos del comercio: sin DELETE (las bajas son lógicas).
GRANT SELECT, INSERT, UPDATE ON customers, devices, sales, expenses TO app_api;

CREATE POLICY tenant_isolation ON customers TO app_api
    USING (business_id = app_current_business())
    WITH CHECK (business_id = app_current_business());

CREATE POLICY tenant_isolation ON devices TO app_api
    USING (business_id = app_current_business())
    WITH CHECK (business_id = app_current_business());

CREATE POLICY tenant_isolation ON sales TO app_api
    USING (business_id = app_current_business())
    WITH CHECK (business_id = app_current_business());

CREATE POLICY tenant_isolation ON expenses TO app_api
    USING (business_id = app_current_business())
    WITH CHECK (business_id = app_current_business());

-- Supabase expone el esquema public por su API REST con los roles anon y
-- authenticated, y por defecto les da permisos sobre las tablas nuevas. Los datos
-- se acceden solo a través de nuestra API.
DO $$
DECLARE
    r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', r);
            EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I', r);
            EXECUTE format(
                'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', r);
            EXECUTE format(
                'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', r);
        END IF;
    END LOOP;
END
$$;
