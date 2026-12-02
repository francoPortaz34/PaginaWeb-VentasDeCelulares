-- El negocio no usa DNI ni correo: el cliente queda con nombre y teléfono opcional.
-- Un cliente que vuelve a comprar se elige buscándolo por nombre al cargar la venta.

ALTER TABLE customers
    DROP CONSTRAINT customers_business_document_key,
    DROP CONSTRAINT customers_document_id_format,
    DROP CONSTRAINT customers_email_format,
    DROP COLUMN document_id,
    DROP COLUMN email,
    ALTER COLUMN phone DROP NOT NULL;
