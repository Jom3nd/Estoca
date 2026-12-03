BEGIN;


CREATE TABLE IF NOT EXISTS users (
    id              SERIAL PRIMARY KEY,
    email           VARCHAR(320) NOT NULL,
    full_name       VARCHAR(100) NOT NULL,
    hashed_password VARCHAR      NOT NULL,
    role            VARCHAR(20)  NOT NULL DEFAULT 'cliente',
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    is_superuser    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower ON users (lower(email));
CREATE INDEX IF NOT EXISTS ix_users_role_active ON users (role, is_active);


CREATE TABLE IF NOT EXISTS customers (
    id             SERIAL PRIMARY KEY,
    name           VARCHAR(200) NOT NULL,
    company        VARCHAR(200) NOT NULL,
    email          VARCHAR(320) NOT NULL,
    phone          VARCHAR(40),
    city           VARCHAR(120),
    user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    account_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    is_active      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_customers_user_id ON customers (user_id);
CREATE INDEX IF NOT EXISTS ix_customers_account_user_id ON customers (account_user_id);
CREATE INDEX IF NOT EXISTS ix_customers_email ON customers (email);

CREATE TABLE IF NOT EXISTS products (
    id                SERIAL PRIMARY KEY,
    sku               VARCHAR(80)  NOT NULL,
    name              VARCHAR(200) NOT NULL,
    category          VARCHAR(100) NOT NULL DEFAULT 'Geral',
    unit              VARCHAR(30)  NOT NULL DEFAULT 'un',
    price             NUMERIC(12, 2) NOT NULL,
    stock             INTEGER NOT NULL DEFAULT 0,
    min_stock         INTEGER NOT NULL DEFAULT 0,
    user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
    below_min_alerted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_products_stock_nonnegative     CHECK (stock >= 0),
    CONSTRAINT ck_products_min_stock_nonnegative CHECK (min_stock >= 0),
    CONSTRAINT ck_products_price_nonnegative     CHECK (price >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_products_user_sku ON products (user_id, sku);
CREATE INDEX IF NOT EXISTS ix_products_user_id ON products (user_id);
CREATE INDEX IF NOT EXISTS ix_products_name ON products (name);

CREATE TABLE IF NOT EXISTS proposals (
    id          SERIAL PRIMARY KEY,
    code        VARCHAR(24) NOT NULL UNIQUE,
    customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    seller_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status      VARCHAR(20) NOT NULL DEFAULT 'rascunho',
    discount    NUMERIC(5, 2) NOT NULL DEFAULT 0,
    note        TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_proposals_discount_range CHECK (discount >= 0 AND discount <= 30),
    CONSTRAINT ck_proposals_status CHECK (status IN ('rascunho', 'enviada', 'aprovada', 'recusada', 'convertida'))
);

CREATE INDEX IF NOT EXISTS ix_proposals_seller_status ON proposals (seller_id, status);
CREATE INDEX IF NOT EXISTS ix_proposals_customer_id ON proposals (customer_id);

CREATE TABLE IF NOT EXISTS proposal_items (
    id          SERIAL PRIMARY KEY,
    proposal_id INTEGER NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    qty         INTEGER NOT NULL,
    unit_price  NUMERIC(12, 2) NOT NULL,
    CONSTRAINT ck_proposal_items_qty_positive      CHECK (qty > 0),
    CONSTRAINT ck_proposal_items_price_nonnegative CHECK (unit_price >= 0)
);

CREATE INDEX IF NOT EXISTS ix_proposal_items_product_id ON proposal_items (product_id);

CREATE TABLE IF NOT EXISTS orders (
    id          SERIAL PRIMARY KEY,
    code        VARCHAR(24) NOT NULL UNIQUE,
    proposal_id INTEGER NOT NULL REFERENCES proposals(id) ON DELETE RESTRICT,
    customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    seller_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status      VARCHAR(20) NOT NULL DEFAULT 'separacao',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_orders_status CHECK (status IN ('separacao', 'enviado', 'entregue', 'cancelado'))
);

CREATE INDEX IF NOT EXISTS ix_orders_proposal_id ON orders (proposal_id);
CREATE INDEX IF NOT EXISTS ix_orders_seller_status ON orders (seller_id, status);
CREATE INDEX IF NOT EXISTS ix_orders_customer_id ON orders (customer_id);

CREATE TABLE IF NOT EXISTS order_items (
    id         SERIAL PRIMARY KEY,
    order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    qty        INTEGER NOT NULL,
    unit_price NUMERIC(12, 2) NOT NULL,
    CONSTRAINT ck_order_items_qty_positive      CHECK (qty > 0),
    CONSTRAINT ck_order_items_price_nonnegative CHECK (unit_price >= 0)
);

CREATE INDEX IF NOT EXISTS ix_order_items_product_id ON order_items (product_id);

CREATE TABLE IF NOT EXISTS order_status_history (
    id         SERIAL PRIMARY KEY,
    order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    status     VARCHAR(20) NOT NULL,
    changed_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_order_history_order_id ON order_status_history (order_id);

CREATE TABLE IF NOT EXISTS movements (
    id         SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    type       VARCHAR(10) NOT NULL,
    qty        INTEGER NOT NULL,
    note       TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_movements_type         CHECK (type IN ('entrada', 'saida')),
    CONSTRAINT ck_movements_qty_positive CHECK (qty > 0)
);

CREATE INDEX IF NOT EXISTS ix_movements_product_created ON movements (product_id, created_at);
CREATE INDEX IF NOT EXISTS ix_movements_user_id ON movements (user_id);

CREATE TABLE IF NOT EXISTS notices (
    id          SERIAL PRIMARY KEY,
    owner_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    customer_id INTEGER REFERENCES customers(id) ON DELETE CASCADE,
    event_key   VARCHAR(160) UNIQUE,
    text        TEXT NOT NULL,
    tone        VARCHAR(10) NOT NULL,
    roles       JSONB NOT NULL DEFAULT '[]'::jsonb,
    read        BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_notices_owner_created ON notices (owner_id, created_at);
CREATE INDEX IF NOT EXISTS ix_notices_customer_created ON notices (customer_id, created_at);

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_refresh_tokens_user_id ON refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS ix_refresh_tokens_expires ON refresh_tokens (expires_at);

-- These tables are accessed by the backend only; no Data API policies are defined.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposal_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens ENABLE ROW LEVEL SECURITY;

COMMIT;
