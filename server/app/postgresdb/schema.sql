-- ================================================================
-- FOOD_WASTE_MGMT  —  PostgreSQL schema
-- Only for: inventory tracking + ML predictions
-- App data (users, partners, cart, orders) stays in MongoDB
--
-- Run:  psql -U postgres -d food_waste_ml -f server/db/schema.sql
-- ================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── stores ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS stores (
    id          TEXT        PRIMARY KEY,
    name        VARCHAR(200) NOT NULL,
    store_type  VARCHAR(30)  NOT NULL
                CHECK (store_type IN ('grocery', 'restaurant')),
    city        VARCHAR(100),
    tier        SMALLINT     DEFAULT 2
                CHECK (tier BETWEEN 1 AND 3),
    created_at  TIMESTAMPTZ  DEFAULT NOW()
);

-- ── products ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS products (
    id              UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id        TEXT         NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    mongo_item_id   TEXT,
    name            VARCHAR(200) NOT NULL,
    category        VARCHAR(100) NOT NULL,
    unit            VARCHAR(20)  NOT NULL DEFAULT 'piece',
    base_price      NUMERIC(10,2) NOT NULL CHECK (base_price > 0),
    cost_price      NUMERIC(10,2) NOT NULL CHECK (cost_price > 0),
    shelf_life_days INTEGER,
    perishability   SMALLINT     DEFAULT 3 CHECK (perishability BETWEEN 1 AND 5),
    is_active       BOOLEAN      DEFAULT TRUE,
    created_at      TIMESTAMPTZ  DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_store ON products(store_id);

-- ── inventory_batches ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory_batches (
    id               UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id         TEXT         NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    product_id       UUID         NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    batch_code       VARCHAR(100),
    quantity         INTEGER      NOT NULL CHECK (quantity > 0),
    quantity_sold    INTEGER      NOT NULL DEFAULT 0 CHECK (quantity_sold >= 0),
    quantity_wasted  INTEGER      NOT NULL DEFAULT 0 CHECK (quantity_wasted >= 0),
    purchase_price   NUMERIC(10,2),
    expiry_date      DATE         NOT NULL,
    received_date    DATE         NOT NULL DEFAULT CURRENT_DATE,
    current_discount NUMERIC(5,2) NOT NULL DEFAULT 0
                     CHECK (current_discount BETWEEN 0 AND 100),
    status           VARCHAR(20)  NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active','on_sale','sold_out','expired','wasted')),
    notes            TEXT,
    created_at       TIMESTAMPTZ  DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  DEFAULT NOW(),
    CONSTRAINT chk_qty CHECK (quantity_sold + quantity_wasted <= quantity)
);

CREATE INDEX IF NOT EXISTS idx_batches_store   ON inventory_batches(store_id);
CREATE INDEX IF NOT EXISTS idx_batches_product ON inventory_batches(product_id);
CREATE INDEX IF NOT EXISTS idx_batches_expiry  ON inventory_batches(expiry_date);
CREATE INDEX IF NOT EXISTS idx_batches_status  ON inventory_batches(status);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS trg_batches_updated ON inventory_batches;
CREATE TRIGGER trg_batches_updated
    BEFORE UPDATE ON inventory_batches
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── daily_sales ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS daily_sales (
    id               SERIAL       PRIMARY KEY,
    store_id         TEXT         NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    product_id       UUID         NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sale_date        DATE         NOT NULL,
    units_sold       INTEGER      NOT NULL DEFAULT 0 CHECK (units_sold >= 0),
    avg_price        NUMERIC(10,2),
    avg_discount_pct NUMERIC(5,2),
    day_of_week      SMALLINT     GENERATED ALWAYS AS (EXTRACT(DOW FROM sale_date)::SMALLINT) STORED,
    month            SMALLINT     GENERATED ALWAYS AS (EXTRACT(MONTH FROM sale_date)::SMALLINT) STORED,
    UNIQUE (store_id, product_id, sale_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_sales_lookup ON daily_sales(store_id, product_id);
CREATE INDEX IF NOT EXISTS idx_daily_sales_date   ON daily_sales(sale_date DESC);

-- ── predictions ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS predictions (
    id                UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
    batch_id          UUID         NOT NULL REFERENCES inventory_batches(id) ON DELETE CASCADE,
    store_id          TEXT         NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    product_id        UUID         NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    prediction_type   VARCHAR(30)  NOT NULL
                      CHECK (prediction_type IN ('expiry_risk','demand_forecast','discount')),
    predicted_value   NUMERIC(10,4) NOT NULL,
    confidence        NUMERIC(5,4),
    features_snapshot JSONB,
    predicted_at      TIMESTAMPTZ  DEFAULT NOW(),
    valid_until       TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_predictions_batch ON predictions(batch_id);
CREATE INDEX IF NOT EXISTS idx_predictions_store ON predictions(store_id, prediction_type, predicted_at DESC);

-- ── sale_events ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sale_events (
    id                     UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
    batch_id               UUID         NOT NULL REFERENCES inventory_batches(id) ON DELETE CASCADE,
    store_id               TEXT         NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    product_id             UUID         NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    ml_suggested_discount  NUMERIC(5,2),
    owner_final_discount   NUMERIC(5,2) NOT NULL,
    ml_suggested_qty       INTEGER,
    owner_final_qty        INTEGER      NOT NULL,
    mongo_item_id          TEXT,
    confirmed_at           TIMESTAMPTZ  DEFAULT NOW(),
    outcome                VARCHAR(20)  DEFAULT 'pending'
                           CHECK (outcome IN ('pending','sold','partially_sold','expired','cancelled'))
);

-- ── restaurant_menu ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS restaurant_menu (
    id               UUID     PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id         TEXT     NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    product_id       UUID     NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    typical_daily_qty INTEGER NOT NULL DEFAULT 0,
    active           BOOLEAN  DEFAULT TRUE,
    UNIQUE (store_id, product_id)
);

-- ── calendar_events ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS calendar_events (
    id            SERIAL       PRIMARY KEY,
    event_name    VARCHAR(100) NOT NULL,
    event_date    DATE         NOT NULL,
    event_type    VARCHAR(30),
    region        VARCHAR(100) DEFAULT 'all',
    demand_impact NUMERIC(4,2) DEFAULT 1.0
);

INSERT INTO calendar_events (event_name, event_date, event_type, region, demand_impact) VALUES
    ('Diwali',          '2025-10-20', 'festival', 'all',         1.40),
    ('Dussehra',        '2025-10-02', 'festival', 'all',         1.20),
    ('Holi',            '2025-03-14', 'festival', 'all',         1.30),
    ('Eid al-Fitr',     '2025-03-31', 'festival', 'all',         1.25),
    ('Pongal',          '2025-01-14', 'festival', 'Tamil Nadu',  1.30),
    ('Onam',            '2025-09-05', 'festival', 'Kerala',      1.35),
    ('Ganesh Chaturthi','2025-08-27', 'festival', 'Maharashtra', 1.30),
    ('Navratri',        '2025-10-02', 'festival', 'all',         1.20),
    ('Christmas',       '2025-12-25', 'festival', 'all',         1.15),
    ('New Year',        '2026-01-01', 'holiday',  'all',         1.20)
ON CONFLICT DO NOTHING;

-- ── views ────────────────────────────────────────────────────
CREATE OR REPLACE VIEW at_risk_batches AS
SELECT
    ib.id                                                             AS batch_id,
    ib.store_id,
    ib.product_id,
    p.name                                                            AS product_name,
    p.category,
    p.base_price,
    p.cost_price,
    p.perishability,
    ib.expiry_date,
    (ib.expiry_date - CURRENT_DATE)                                   AS days_to_expiry,
    ib.quantity,
    ib.quantity_sold,
    (ib.quantity - ib.quantity_sold - ib.quantity_wasted)             AS qty_remaining,
    ROUND(ib.quantity_sold::NUMERIC / NULLIF(ib.quantity, 0) * 100, 1) AS pct_sold,
    ib.current_discount,
    ib.status,
    s.store_type
FROM inventory_batches ib
JOIN products p ON p.id = ib.product_id
JOIN stores   s ON s.id = ib.store_id
WHERE ib.status IN ('active', 'on_sale')
  AND (ib.expiry_date - CURRENT_DATE) <= 30
  AND (ib.quantity - ib.quantity_sold - ib.quantity_wasted) > 0
ORDER BY days_to_expiry ASC;

CREATE OR REPLACE VIEW product_sell_rate AS
SELECT
    store_id,
    product_id,
    ROUND(AVG(units_sold), 2)    AS avg_daily_units,
    ROUND(STDDEV(units_sold), 2) AS stddev_daily_units,
    COUNT(*)                     AS days_observed
FROM daily_sales
WHERE sale_date >= CURRENT_DATE - INTERVAL '60 days'
GROUP BY store_id, product_id;