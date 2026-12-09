-- Up migration: Class Table Inheritance schema for hotel operational processes (database: nexora_db)

CREATE TABLE IF NOT EXISTS operational_processes (
    id                 UUID PRIMARY KEY,
    process_type       TEXT NOT NULL,
    room_id            VARCHAR(36) NULL REFERENCES rooms(id) ON DELETE RESTRICT,
    responsible_id     VARCHAR(36) NOT NULL,
    priority           TEXT NOT NULL,
    time_spent_minutes INT NOT NULL,
    description        TEXT NOT NULL,
    steps              TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    observations       TEXT NULL,
    evidence_photo_url TEXT NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT (now() AT TIME ZONE 'utc'),
    CONSTRAINT chk_operational_processes_type CHECK (
        process_type IN ('cleaning', 'laundry', 'maintenance', 'room_damage', 'laundry_damage')
    ),
    CONSTRAINT chk_operational_processes_priority CHECK (
        priority IN ('low', 'medium', 'high')
    ),
    CONSTRAINT chk_operational_processes_time_spent CHECK (
        time_spent_minutes >= 0 AND time_spent_minutes <= 1440
    ),
    CONSTRAINT chk_operational_processes_description_len CHECK (
        char_length(description) BETWEEN 1 AND 1000
    ),
    CONSTRAINT chk_operational_processes_steps_count CHECK (
        cardinality(steps) <= 30
    ),
    CONSTRAINT chk_operational_processes_observations_len CHECK (
        observations IS NULL OR char_length(observations) <= 2000
    ),
    CONSTRAINT chk_operational_processes_photo_https CHECK (
        evidence_photo_url IS NULL
        OR evidence_photo_url ~ '^https://'
        OR evidence_photo_url ~ '^http://(127\.0\.0\.1|localhost|\[::1\])(:[0-9]+)?(/|$)'
    ),
    CONSTRAINT chk_operational_processes_room_coherence CHECK (
        (process_type IN ('cleaning', 'maintenance', 'room_damage') AND room_id IS NOT NULL)
        OR
        (process_type IN ('laundry', 'laundry_damage') AND room_id IS NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_operational_processes_room_id
    ON operational_processes (room_id);

CREATE INDEX IF NOT EXISTS idx_operational_processes_responsible_id
    ON operational_processes (responsible_id);

CREATE INDEX IF NOT EXISTS idx_operational_processes_type_created_at
    ON operational_processes (process_type, created_at DESC);

CREATE TABLE IF NOT EXISTS cleaning_details (
    process_id    UUID PRIMARY KEY REFERENCES operational_processes(id) ON DELETE CASCADE,
    cleaning_type TEXT NOT NULL,
    CONSTRAINT chk_cleaning_details_type CHECK (
        cleaning_type IN ('checkout', 'stayover', 'deep')
    )
);

CREATE TABLE IF NOT EXISTS cleaning_checklist_items (
    process_id UUID NOT NULL REFERENCES cleaning_details(process_id) ON DELETE CASCADE,
    item       TEXT NOT NULL,
    checked    BOOLEAN NOT NULL,
    PRIMARY KEY (process_id, item),
    CONSTRAINT chk_cleaning_checklist_item CHECK (
        item IN (
            'bed',
            'bathroom',
            'restocked_amenities',
            'trash_removed',
            'bed_linen',
            'floors_and_surfaces',
            'minibar_checked'
        )
    )
);

CREATE TABLE IF NOT EXISTS laundry_details (
    process_id     UUID PRIMARY KEY REFERENCES operational_processes(id) ON DELETE CASCADE,
    laundry_type   TEXT NOT NULL,
    origin_room_id VARCHAR(36) NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
    CONSTRAINT chk_laundry_details_type CHECK (
        laundry_type IN ('sheets', 'washing', 'drying', 'ironing', 'delivered')
    )
);

CREATE TABLE IF NOT EXISTS maintenance_details (
    process_id         UUID PRIMARY KEY REFERENCES operational_processes(id) ON DELETE CASCADE,
    category           TEXT NOT NULL,
    maintenance_type   TEXT NOT NULL,
    block_room         BOOLEAN NOT NULL,
    estimated_cost_cop BIGINT NOT NULL,
    CONSTRAINT chk_maintenance_details_category CHECK (
        category IN ('electrical', 'plumbing', 'air_conditioning', 'furniture', 'other')
    ),
    CONSTRAINT chk_maintenance_details_type CHECK (
        maintenance_type IN ('preventive', 'corrective')
    ),
    CONSTRAINT chk_maintenance_details_cost CHECK (
        estimated_cost_cop >= 0
    )
);

CREATE TABLE IF NOT EXISTS room_damage_details (
    process_id               UUID PRIMARY KEY REFERENCES operational_processes(id) ON DELETE CASCADE,
    affected_element         TEXT NOT NULL,
    severity                 TEXT NOT NULL,
    create_maintenance_order BOOLEAN NOT NULL,
    estimated_cost_cop       BIGINT NOT NULL,
    CONSTRAINT chk_room_damage_details_element CHECK (
        affected_element IN ('television', 'air_conditioning', 'lock', 'furniture', 'bathroom', 'faucet')
    ),
    CONSTRAINT chk_room_damage_details_severity CHECK (
        severity IN ('minor', 'moderate', 'severe')
    ),
    CONSTRAINT chk_room_damage_details_cost CHECK (
        estimated_cost_cop >= 0
    )
);

CREATE TABLE IF NOT EXISTS laundry_damage_details (
    process_id           UUID PRIMARY KEY REFERENCES operational_processes(id) ON DELETE CASCADE,
    equipment_or_area    TEXT NOT NULL,
    affected_items       TEXT NOT NULL,
    quantity             INT NOT NULL,
    cause                TEXT NOT NULL,
    stage_where_occurred TEXT NOT NULL,
    operating_cost_cop   BIGINT NOT NULL,
    CONSTRAINT chk_laundry_damage_equipment CHECK (
        equipment_or_area IN ('washer_1', 'washer_2', 'dryer_1', 'dryer_2', 'industrial_iron', 'sorting_area')
    ),
    CONSTRAINT chk_laundry_damage_affected_items_len CHECK (
        char_length(affected_items) BETWEEN 1 AND 300
    ),
    CONSTRAINT chk_laundry_damage_quantity CHECK (
        quantity >= 1
    ),
    CONSTRAINT chk_laundry_damage_cause CHECK (
        cause IN ('stain', 'tear', 'discoloration', 'loss', 'other')
    ),
    CONSTRAINT chk_laundry_damage_stage CHECK (
        stage_where_occurred IN ('washing', 'drying', 'ironing', 'transport', 'other')
    ),
    CONSTRAINT chk_laundry_damage_cost CHECK (
        operating_cost_cop >= 0
    )
);
