-- Propiedad del equipo: propio del negocio o en consignación (de un tercero que
-- lo deja para vender). Es solo una marca: no cambia las cuentas, porque el costo
-- de un equipo en consignación es lo que hay que pagarle al dueño.
-- Los equipos que ya existen quedan como propios.
ALTER TABLE devices
    ADD COLUMN ownership text NOT NULL DEFAULT 'own'
        CONSTRAINT devices_ownership_values CHECK (ownership IN ('own', 'consignment'));
