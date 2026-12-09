-- Up migration: Hotel physical inventory ledger, balances, documents, transfers, counts, and outbox

ALTER TABLE buildings ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT '';
ALTER TABLE buildings ADD COLUMN IF NOT EXISTS phone VARCHAR(30) NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS storage_locations (
    id                  VARCHAR(36) PRIMARY KEY,
    headquarters_id     VARCHAR(36) NOT NULL REFERENCES headquarters(id) ON DELETE RESTRICT,
    sub_headquarters_id VARCHAR(36) NULL REFERENCES sub_headquarters(id) ON DELETE RESTRICT,
    building_id         VARCHAR(36) NULL REFERENCES buildings(id) ON DELETE RESTRICT,
    name                VARCHAR(150) NOT NULL,
    kind                TEXT NOT NULL,
    status              TEXT NOT NULL DEFAULT 'active',
    created_by          VARCHAR(100) NOT NULL DEFAULT '',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_storage_locations_hq_name UNIQUE (headquarters_id, name),
    CONSTRAINT chk_storage_locations_kind CHECK (
        kind IN ('central', 'kitchen', 'housekeeping', 'laundry', 'maintenance', 'minibar', 'other')
    ),
    CONSTRAINT chk_storage_locations_status CHECK (
        status IN ('active', 'inactive')
    )
);

CREATE INDEX IF NOT EXISTS idx_storage_locations_hq ON storage_locations (headquarters_id);
CREATE INDEX IF NOT EXISTS idx_storage_locations_sub_hq ON storage_locations (sub_headquarters_id);
CREATE INDEX IF NOT EXISTS idx_storage_locations_building ON storage_locations (building_id);

CREATE TABLE IF NOT EXISTS item_categories (
    id         VARCHAR(36) PRIMARY KEY,
    name       VARCHAR(120) NOT NULL UNIQUE,
    parent_id  VARCHAR(36) NULL REFERENCES item_categories(id) ON DELETE SET NULL,
    created_by VARCHAR(100) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS units_of_measure (
    id              VARCHAR(36) PRIMARY KEY,
    code            VARCHAR(30) NOT NULL UNIQUE,
    name            VARCHAR(100) NOT NULL,
    allows_decimals BOOLEAN NOT NULL DEFAULT false,
    created_by      VARCHAR(100) NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO units_of_measure (id, code, name, allows_decimals, created_by)
VALUES
    ('unit-und', 'UND', 'Unidad', false, 'system_seed'),
    ('unit-kg', 'KG', 'Kilogramo', true, 'system_seed'),
    ('unit-l', 'L', 'Litro', true, 'system_seed'),
    ('unit-paq', 'PAQ', 'Paquete', false, 'system_seed'),
    ('unit-bot', 'BOT', 'Botella', false, 'system_seed')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS items (
    id            VARCHAR(36) PRIMARY KEY,
    sku           VARCHAR(80) NOT NULL UNIQUE,
    name          VARCHAR(160) NOT NULL,
    category_id   VARCHAR(36) NOT NULL REFERENCES item_categories(id) ON DELETE RESTRICT,
    unit_id       VARCHAR(36) NOT NULL REFERENCES units_of_measure(id) ON DELETE RESTRICT,
    kind          TEXT NOT NULL,
    tracking      TEXT NOT NULL DEFAULT 'none',
    min_stock     NUMERIC(14, 3) NOT NULL DEFAULT 0.000,
    reorder_point NUMERIC(14, 3) NOT NULL DEFAULT 0.000,
    is_active     BOOLEAN NOT NULL DEFAULT true,
    created_by    VARCHAR(100) NOT NULL DEFAULT '',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_items_kind CHECK (kind IN ('consumable', 'linen', 'spare_part', 'durable')),
    CONSTRAINT chk_items_tracking CHECK (tracking IN ('none', 'lot', 'serial')),
    CONSTRAINT chk_items_min_stock CHECK (min_stock >= 0),
    CONSTRAINT chk_items_reorder_point CHECK (reorder_point >= 0)
);

CREATE INDEX IF NOT EXISTS idx_items_category ON items (category_id);

CREATE TABLE IF NOT EXISTS suppliers (
    id         VARCHAR(36) PRIMARY KEY,
    name       VARCHAR(160) NOT NULL,
    tax_id     VARCHAR(60) NOT NULL DEFAULT '',
    phone      VARCHAR(40) NOT NULL DEFAULT '',
    email      VARCHAR(150) NOT NULL DEFAULT '',
    status     TEXT NOT NULL DEFAULT 'active',
    created_by VARCHAR(100) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_suppliers_status CHECK (status IN ('active', 'inactive'))
);

CREATE TABLE IF NOT EXISTS lots (
    id         VARCHAR(36) PRIMARY KEY,
    item_id    VARCHAR(36) NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
    code       VARCHAR(100) NOT NULL,
    expires_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_lots_item_code UNIQUE (item_id, code)
);

CREATE TABLE IF NOT EXISTS stock_balances (
    item_id     VARCHAR(36) NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
    location_id VARCHAR(36) NOT NULL REFERENCES storage_locations(id) ON DELETE RESTRICT,
    quantity    NUMERIC(14, 3) NOT NULL DEFAULT 0.000,
    reserved    NUMERIC(14, 3) NOT NULL DEFAULT 0.000,
    avg_cost    BIGINT NOT NULL DEFAULT 0,
    version     INT NOT NULL DEFAULT 1,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (item_id, location_id),
    CONSTRAINT chk_stock_balances_quantity CHECK (quantity >= 0),
    CONSTRAINT chk_stock_balances_reserved CHECK (reserved >= 0),
    CONSTRAINT chk_stock_balances_avg_cost CHECK (avg_cost >= 0)
);

CREATE INDEX IF NOT EXISTS idx_stock_balances_location ON stock_balances (location_id);

CREATE TABLE IF NOT EXISTS inventory_documents (
    id                 VARCHAR(36) PRIMARY KEY,
    number             VARCHAR(60) NOT NULL UNIQUE,
    type               TEXT NOT NULL,
    status             TEXT NOT NULL,
    supplier_id        VARCHAR(36) NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
    from_location_id   VARCHAR(36) NULL REFERENCES storage_locations(id) ON DELETE RESTRICT,
    to_location_id     VARCHAR(36) NULL REFERENCES storage_locations(id) ON DELETE RESTRICT,
    reason_code        TEXT NOT NULL,
    reference_type     TEXT NULL,
    reference_id       VARCHAR(100) NULL,
    reference_number   VARCHAR(100) NULL,
    notes              TEXT NOT NULL DEFAULT '',
    idempotency_key    VARCHAR(120) UNIQUE,
    requires_approval  BOOLEAN NOT NULL DEFAULT false,
    voided_document_id VARCHAR(36) NULL REFERENCES inventory_documents(id) ON DELETE RESTRICT,
    created_by         VARCHAR(100) NOT NULL DEFAULT '',
    approved_by        VARCHAR(100) NULL,
    posted_by          VARCHAR(100) NULL,
    posted_at          TIMESTAMPTZ NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_inventory_documents_type CHECK (
        type IN ('receipt', 'issue', 'transfer', 'adjustment', 'count', 'return')
    ),
    CONSTRAINT chk_inventory_documents_status CHECK (
        status IN ('draft', 'posted', 'in_transit', 'received', 'voided', 'canceled')
    )
);

CREATE INDEX IF NOT EXISTS idx_inventory_documents_ref ON inventory_documents (reference_type, reference_id);
CREATE INDEX IF NOT EXISTS idx_inventory_documents_created ON inventory_documents (created_at DESC);

CREATE TABLE IF NOT EXISTS inventory_document_lines (
    id                VARCHAR(36) PRIMARY KEY,
    document_id       VARCHAR(36) NOT NULL REFERENCES inventory_documents(id) ON DELETE CASCADE,
    line_no           INT NOT NULL,
    item_id           VARCHAR(36) NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
    quantity          NUMERIC(14, 3) NOT NULL,
    received_quantity NUMERIC(14, 3) NULL,
    discrepancy       NUMERIC(14, 3) NOT NULL DEFAULT 0.000,
    unit_cost         BIGINT NOT NULL DEFAULT 0,
    total_cost        BIGINT NOT NULL DEFAULT 0,
    lot_code          VARCHAR(100) NULL,
    notes             TEXT NOT NULL DEFAULT '',
    CONSTRAINT chk_inv_doc_lines_qty CHECK (quantity > 0),
    CONSTRAINT chk_inv_doc_lines_recv_qty CHECK (received_quantity IS NULL OR received_quantity >= 0),
    CONSTRAINT chk_inv_doc_lines_unit_cost CHECK (unit_cost >= 0),
    CONSTRAINT chk_inv_doc_lines_total_cost CHECK (total_cost >= 0)
);

CREATE INDEX IF NOT EXISTS idx_inv_doc_lines_doc ON inventory_document_lines (document_id);

CREATE TABLE IF NOT EXISTS stock_movements (
    id            VARCHAR(36) PRIMARY KEY,
    document_id   VARCHAR(36) NOT NULL REFERENCES inventory_documents(id) ON DELETE RESTRICT,
    item_id       VARCHAR(36) NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
    location_id   VARCHAR(36) NOT NULL REFERENCES storage_locations(id) ON DELETE RESTRICT,
    direction     TEXT NOT NULL,
    quantity      NUMERIC(14, 3) NOT NULL,
    unit_cost     BIGINT NOT NULL,
    total_cost    BIGINT NOT NULL,
    balance_after NUMERIC(14, 3) NOT NULL,
    lot_id        VARCHAR(36) NULL REFERENCES lots(id) ON DELETE RESTRICT,
    occurred_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by    VARCHAR(100) NOT NULL DEFAULT '',
    CONSTRAINT chk_stock_movements_direction CHECK (direction IN ('in', 'out')),
    CONSTRAINT chk_stock_movements_qty CHECK (quantity > 0),
    CONSTRAINT chk_stock_movements_unit_cost CHECK (unit_cost >= 0),
    CONSTRAINT chk_stock_movements_total_cost CHECK (total_cost >= 0),
    CONSTRAINT chk_stock_movements_balance_after CHECK (balance_after >= 0)
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_kardex ON stock_movements (item_id, location_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_stock_movements_doc ON stock_movements (document_id);

CREATE OR REPLACE FUNCTION prevent_stock_movements_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'stock_movements is an immutable ledger and cannot be updated or deleted';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_stock_movements_immutable ON stock_movements;
CREATE TRIGGER trg_stock_movements_immutable
BEFORE UPDATE OR DELETE ON stock_movements
FOR EACH ROW EXECUTE FUNCTION prevent_stock_movements_mutation();

CREATE TABLE IF NOT EXISTS stock_counts (
    id                     VARCHAR(36) PRIMARY KEY,
    location_id            VARCHAR(36) NOT NULL REFERENCES storage_locations(id) ON DELETE RESTRICT,
    status                 TEXT NOT NULL DEFAULT 'open',
    blind                  BOOLEAN NOT NULL DEFAULT false,
    counted_by             VARCHAR(100) NOT NULL DEFAULT '',
    approved_by            VARCHAR(100) NULL,
    adjustment_document_id VARCHAR(36) NULL REFERENCES inventory_documents(id) ON DELETE SET NULL,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
    closed_at              TIMESTAMPTZ NULL,
    CONSTRAINT chk_stock_counts_status CHECK (status IN ('open', 'closed', 'approved'))
);

CREATE TABLE IF NOT EXISTS stock_count_lines (
    count_id   VARCHAR(36) NOT NULL REFERENCES stock_counts(id) ON DELETE CASCADE,
    item_id    VARCHAR(36) NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
    expected   NUMERIC(14, 3) NOT NULL,
    counted    NUMERIC(14, 3) NOT NULL,
    difference NUMERIC(14, 3) NOT NULL,
    PRIMARY KEY (count_id, item_id),
    CONSTRAINT chk_stock_count_lines_counted CHECK (counted >= 0)
);

CREATE TABLE IF NOT EXISTS inventory_outbox (
    id              VARCHAR(36) PRIMARY KEY,
    event_type      TEXT NOT NULL,
    aggregate_id    VARCHAR(36) NOT NULL,
    payload         JSONB NOT NULL,
    idempotency_key VARCHAR(120) NULL,
    status          TEXT NOT NULL DEFAULT 'pending',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    processed_at    TIMESTAMPTZ NULL,
    CONSTRAINT chk_inventory_outbox_status CHECK (status IN ('pending', 'processed', 'failed'))
);

CREATE INDEX IF NOT EXISTS idx_inventory_outbox_status ON inventory_outbox (status, created_at);
