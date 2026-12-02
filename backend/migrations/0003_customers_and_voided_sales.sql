-- Clientes identificados por DNI y ventas anulables.

-- Cliente: nombre, DNI, correo y teléfono obligatorios. El DNI (solo dígitos)
-- identifica al cliente dentro del negocio: al vender se reutiliza o se crea.
ALTER TABLE customers
    ALTER COLUMN document_id SET NOT NULL,
    ALTER COLUMN phone SET NOT NULL,
    ALTER COLUMN email SET NOT NULL,
    ADD CONSTRAINT customers_document_id_format CHECK (document_id ~ '^[0-9]{7,8}$'),
    ADD CONSTRAINT customers_phone_not_blank CHECK (btrim(phone) <> ''),
    ADD CONSTRAINT customers_email_format CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    ADD CONSTRAINT customers_business_document_key UNIQUE (business_id, document_id);

-- Anulación: la venta no se borra; queda marcada y deja de contar en ganancias.
ALTER TABLE sales
    ADD COLUMN voided_at timestamptz,
    ADD COLUMN void_reason text;
