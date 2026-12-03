-- Gastos del negocio (alquiler, servicios, publicidad...): se editan y se anulan.

-- Anulación: el gasto no se borra; queda marcado y deja de contar en las ganancias.
ALTER TABLE expenses
    ADD COLUMN voided_at   timestamptz,
    ADD COLUMN void_reason text,
    ADD CONSTRAINT expenses_description_length CHECK (length(description) <= 120);
