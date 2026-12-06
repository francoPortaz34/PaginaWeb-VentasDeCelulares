-- Rol para los backups: lee todas las tablas de todos los negocios y no puede
-- modificar nada.
--
-- No usa BYPASSRLS: tiene una política de solo lectura explícita en cada tabla.
-- pg_dump corre con --enable-row-security y esas políticas le dejan ver todo. Si
-- se agrega una tabla nueva, hay que sumarle la política (tests/test_backup.py
-- falla si falta alguna).
--
-- El usuario con login se crea fuera del repositorio (su clave es secreta):
--   CREATE ROLE backup LOGIN PASSWORD '...' IN ROLE app_backup;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_backup') THEN
        CREATE ROLE app_backup NOLOGIN;
    END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO app_backup;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO app_backup;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO app_backup;

DO $$
DECLARE
    t text;
BEGIN
    FOR t IN
        SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity
    LOOP
        EXECUTE format('CREATE POLICY backup_read ON %I FOR SELECT TO app_backup USING (true)', t);
    END LOOP;
END
$$;
