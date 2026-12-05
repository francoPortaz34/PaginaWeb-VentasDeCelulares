-- El dueño puede cambiar el nombre de su negocio desde "Mi cuenta" (es el que
-- sale en los comprobantes).
--
-- Una función en lugar de una política de UPDATE sobre businesses: así el dueño
-- solo puede tocar el nombre de su propio negocio, nunca el estado ni la
-- suscripción. Corre con los permisos de su dueño (SECURITY DEFINER) y se limita
-- al negocio fijado en la transacción.
CREATE FUNCTION rename_current_business(new_name text) RETURNS text
    LANGUAGE sql
    SECURITY DEFINER
    SET search_path = public
    AS $$
        UPDATE businesses SET name = new_name
        WHERE id = app_current_business()
        RETURNING name
    $$;

REVOKE ALL ON FUNCTION rename_current_business(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION rename_current_business(text) TO app_api;

DO $$
DECLARE
    r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON FUNCTION rename_current_business(text) FROM %I', r);
        END IF;
    END LOOP;
END
$$;
