-- Salud de la batería del iPhone (%, como figura en Ajustes > Batería).
-- Opcional: los equipos cargados antes no la tienen.
ALTER TABLE devices
    ADD COLUMN battery_health smallint
        CONSTRAINT devices_battery_health_range CHECK (battery_health BETWEEN 1 AND 100);
