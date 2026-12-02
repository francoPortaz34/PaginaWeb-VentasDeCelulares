-- Esquema inicial: negocios, miembros, cotizaciones, clientes, equipos, ventas y gastos.
--
-- Multi-negocio: cada tabla de datos del comercio lleva business_id. Las claves
-- foráneas entre esas tablas son compuestas (business_id, id) para que la base
-- impida, por ejemplo, vender un equipo de otro negocio.

-- Tipos -----------------------------------------------------------------------

CREATE DOMAIN currency_code AS text CHECK (VALUE IN ('ARS', 'USD'));
CREATE DOMAIN money_amount AS numeric(14, 2) CHECK (VALUE >= 0);
-- Pesos por dólar.
CREATE DOMAIN exchange_rate AS numeric(14, 4) CHECK (VALUE > 0);

-- Negocios y usuarios ---------------------------------------------------------

CREATE TABLE businesses (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name       text NOT NULL CHECK (btrim(name) <> ''),
    status     text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- user_id es el id de Supabase Auth (auth.users). No se declara la FK para que
-- el esquema funcione también en el Postgres local, que no tiene ese esquema.
CREATE TABLE members (
    user_id      uuid PRIMARY KEY,
    business_id  uuid NOT NULL REFERENCES businesses (id),
    display_name text NOT NULL CHECK (btrim(display_name) <> ''),
    role         text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner')),
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX members_business_id_idx ON members (business_id);

-- Cotizaciones (datos públicos, compartidos por todos los negocios) ----------

CREATE TABLE exchange_rates (
    rate_date  date NOT NULL,
    source     text NOT NULL,
    rate       exchange_rate NOT NULL,
    fetched_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (rate_date, source)
);

-- Clientes --------------------------------------------------------------------

CREATE TABLE customers (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id uuid NOT NULL REFERENCES businesses (id),
    full_name   text NOT NULL CHECK (btrim(full_name) <> ''),
    phone       text,
    document_id text,
    email       text,
    notes       text,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (business_id, id)
);

CREATE INDEX customers_business_name_idx ON customers (business_id, lower(full_name));

-- Equipos ---------------------------------------------------------------------

-- El IMEI es único para siempre dentro del negocio: si un equipo vendido vuelve,
-- se reabre el mismo registro. La baja es lógica (status = 'retired').
CREATE TABLE devices (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id    uuid NOT NULL REFERENCES businesses (id),
    brand          text NOT NULL CHECK (btrim(brand) <> ''),
    model          text NOT NULL CHECK (btrim(model) <> ''),
    storage_gb     integer NOT NULL CHECK (storage_gb > 0),
    color          text,
    imei           text NOT NULL CHECK (imei ~ '^[0-9]{15}$'),
    cost           money_amount NOT NULL,
    cost_currency  currency_code NOT NULL,
    price          money_amount NOT NULL,
    price_currency currency_code NOT NULL,
    status         text NOT NULL DEFAULT 'available'
                   CHECK (status IN ('available', 'sold', 'retired')),
    received_on    date NOT NULL DEFAULT current_date,
    supplier       text,
    notes          text,
    created_at     timestamptz NOT NULL DEFAULT now(),
    UNIQUE (business_id, id),
    UNIQUE (business_id, imei)
);

CREATE INDEX devices_business_status_idx ON devices (business_id, status);

-- Ventas ----------------------------------------------------------------------

-- Un solo pago por venta (MVP). El costo y la cotización se copian al momento
-- de vender: así la ganancia no cambia si después se edita el equipo, si vuelve
-- y se revende, o si sube el dólar.
CREATE TABLE sales (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id     uuid NOT NULL REFERENCES businesses (id),
    device_id       uuid NOT NULL,
    customer_id     uuid NOT NULL,
    sold_on         date NOT NULL DEFAULT current_date,
    price           money_amount NOT NULL,
    currency        currency_code NOT NULL,
    cost            money_amount NOT NULL,
    cost_currency   currency_code NOT NULL,
    exchange_rate   exchange_rate NOT NULL,
    payment_method  text NOT NULL
                    CHECK (payment_method IN ('cash', 'transfer', 'mercado_pago', 'card')),
    installments    smallint,
    warranty_months smallint NOT NULL DEFAULT 0 CHECK (warranty_months >= 0),
    notes           text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (business_id, device_id) REFERENCES devices (business_id, id),
    FOREIGN KEY (business_id, customer_id) REFERENCES customers (business_id, id),
    CHECK (
        (payment_method = 'card' AND installments IS NOT NULL AND installments >= 1)
        OR (payment_method <> 'card' AND installments IS NULL)
    )
);

CREATE INDEX sales_business_sold_on_idx ON sales (business_id, sold_on DESC);
CREATE INDEX sales_device_idx ON sales (device_id);
CREATE INDEX sales_customer_idx ON sales (customer_id);

-- Gastos ----------------------------------------------------------------------

CREATE TABLE expenses (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id   uuid NOT NULL REFERENCES businesses (id),
    spent_on      date NOT NULL DEFAULT current_date,
    description   text NOT NULL CHECK (btrim(description) <> ''),
    amount        money_amount NOT NULL,
    currency      currency_code NOT NULL,
    exchange_rate exchange_rate NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX expenses_business_spent_on_idx ON expenses (business_id, spent_on DESC);
