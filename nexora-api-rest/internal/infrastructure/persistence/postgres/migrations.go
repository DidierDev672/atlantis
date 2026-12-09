package postgres

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

const migrationCreateRoles = `
CREATE TABLE IF NOT EXISTS roles (
    id          VARCHAR(36) PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT ''
);
`

const migrationCreateHeadquarters = `
CREATE TABLE IF NOT EXISTS headquarters (
    id          VARCHAR(36) PRIMARY KEY,
    name        VARCHAR(150) NOT NULL UNIQUE,
    address     TEXT NOT NULL,
    city        VARCHAR(100) NOT NULL,
    phone       VARCHAR(30) NOT NULL DEFAULT '',
    status      VARCHAR(20) NOT NULL DEFAULT 'active',
    created_by  VARCHAR(100) NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
`

const migrationCreateSubHeadquarters = `
CREATE TABLE IF NOT EXISTS sub_headquarters (
    id             VARCHAR(36) PRIMARY KEY,
    headquarter_id VARCHAR(36) NOT NULL REFERENCES headquarters(id) ON DELETE CASCADE,
    name           VARCHAR(150) NOT NULL,
    address        TEXT NOT NULL,
    phone          VARCHAR(30) NOT NULL DEFAULT '',
    status         VARCHAR(20) NOT NULL DEFAULT 'active',
    created_by     VARCHAR(100) NOT NULL DEFAULT '',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (headquarter_id, name)
);
`

const migrationCreatePalettes = `
CREATE TABLE IF NOT EXISTS palettes (
    id         VARCHAR(36) PRIMARY KEY,
    name       VARCHAR(100) NOT NULL UNIQUE,
    is_defined BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`

const migrationCreatePaletteColors = `
CREATE TABLE IF NOT EXISTS palette_colors (
    palette_id VARCHAR(36)  NOT NULL REFERENCES palettes(id) ON DELETE CASCADE,
    hex        VARCHAR(7)   NOT NULL,
    name       VARCHAR(100) NOT NULL DEFAULT '',
    position   INT          NOT NULL,
    PRIMARY KEY (palette_id, hex)
);
`

const migrationCreateUsers = `
CREATE TABLE IF NOT EXISTS users (
    id                  VARCHAR(36) PRIMARY KEY,
    name                VARCHAR(150) NOT NULL,
    email               VARCHAR(255) NOT NULL UNIQUE,
    password_hash       TEXT NOT NULL,
    role_id             VARCHAR(36) NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    headquarters_id     VARCHAR(36) REFERENCES headquarters(id) ON DELETE SET NULL,
    sub_headquarters_id VARCHAR(36) REFERENCES sub_headquarters(id) ON DELETE SET NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'active',
    created_by          VARCHAR(100) NOT NULL DEFAULT 'user_system',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
`

const migrationCreatePermissionAssignments = `
CREATE TABLE IF NOT EXISTS permission_assignments (
    id                    VARCHAR(36) PRIMARY KEY,
    user_id               VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    headquarters_id       VARCHAR(36) NOT NULL REFERENCES headquarters(id) ON DELETE CASCADE,
    sub_headquarters_id   VARCHAR(36) REFERENCES sub_headquarters(id) ON DELETE SET NULL,
    resource_id           VARCHAR(36),
    permission_resource_id VARCHAR(36),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
`

const migrationCreateModules = `
CREATE TABLE IF NOT EXISTS modules (
    id             SERIAL PRIMARY KEY,
    type_path      TEXT NOT NULL,
    type_component TEXT NOT NULL
);
`

const migrationCreateResources = `
CREATE TABLE IF NOT EXISTS resources (
    id        SERIAL PRIMARY KEY,
    component TEXT NOT NULL,
    name      TEXT NOT NULL,
    module_id INTEGER NOT NULL REFERENCES modules(id) ON DELETE CASCADE
);
`

const migrationCreatePermissionResources = `
CREATE TABLE IF NOT EXISTS permission_resources (
    id          SERIAL PRIMARY KEY,
    resource_id INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
    permission  BOOLEAN NOT NULL DEFAULT true
);
`

const migrationAlterModulesAddCodeAndSortOrder = `
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'modules' AND column_name = 'code'
    ) THEN
        ALTER TABLE modules ADD COLUMN code TEXT NOT NULL DEFAULT '';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'modules' AND column_name = 'sort_order'
    ) THEN
        ALTER TABLE modules ADD COLUMN sort_order SMALLINT NOT NULL DEFAULT 0;
    END IF;
    ALTER TABLE modules ALTER COLUMN type_path DROP NOT NULL;
    ALTER TABLE modules ALTER COLUMN type_component DROP NOT NULL;
END $$;
`

const migrationAlterResourcesAddCodeSortOrderShowInMenu = `
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'resources' AND column_name = 'code'
    ) THEN
        ALTER TABLE resources ADD COLUMN code TEXT NOT NULL DEFAULT '';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'resources' AND column_name = 'sort_order'
    ) THEN
        ALTER TABLE resources ADD COLUMN sort_order SMALLINT NOT NULL DEFAULT 0;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'resources' AND column_name = 'show_in_menu'
    ) THEN
        ALTER TABLE resources ADD COLUMN show_in_menu BOOLEAN NOT NULL DEFAULT true;
    END IF;
    ALTER TABLE resources ALTER COLUMN component DROP NOT NULL;
END $$;
`

const migrationAlterPermissionResourcesAddActionAndDescription = `
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'permission_resources' AND column_name = 'action'
    ) THEN
        ALTER TABLE permission_resources ADD COLUMN action VARCHAR(50) NOT NULL DEFAULT '';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'permission_resources' AND column_name = 'description'
    ) THEN
        ALTER TABLE permission_resources ADD COLUMN description TEXT NOT NULL DEFAULT '';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'uq_permission_resources_resource_action'
    ) THEN
        ALTER TABLE permission_resources ADD CONSTRAINT uq_permission_resources_resource_action UNIQUE (resource_id, action);
    END IF;
END $$;
`

const migrationCreateRolePermissions = `
CREATE TABLE IF NOT EXISTS role_permissions (
    id            VARCHAR(36) NOT NULL,
    role_id       VARCHAR(36) NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id VARCHAR(36) NOT NULL,
    granted_by    VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    granted_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (role_id, permission_id)
);
CREATE INDEX IF NOT EXISTS idx_role_permissions_role_id ON role_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_permission_id ON role_permissions(permission_id);
`

const migrationCreateRoleLimits = `
CREATE TABLE IF NOT EXISTS role_limits (
    id        VARCHAR(36) NOT NULL,
    role_id   VARCHAR(36) NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    limit_key TEXT        NOT NULL CHECK (limit_key ~ '^[a-z_]+$'),
    max_value INTEGER     NOT NULL CHECK (max_value >= 0),
    PRIMARY KEY (role_id, limit_key)
);
CREATE INDEX IF NOT EXISTS idx_role_limits_role_id ON role_limits(role_id);
`

const migrationCreateUserLimits = `
CREATE TABLE IF NOT EXISTS user_limits (
    id        VARCHAR(36) NOT NULL,
    user_id   VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    limit_key TEXT        NOT NULL CHECK (limit_key ~ '^[a-z_]+$'),
    max_value INTEGER     NOT NULL CHECK (max_value >= 0),
    PRIMARY KEY (user_id, limit_key)
);
CREATE INDEX IF NOT EXISTS idx_user_limits_user_id ON user_limits(user_id);
`

// migrationCreateRoomTypes is derived 1:1 from domain.RoomType:
// ID -> VARCHAR(36), Name -> VARCHAR(100) UNIQUE, Capacity -> INTEGER > 0,
// BasePrice -> NUMERIC(12,2) >= 0, CreatedBy -> VARCHAR(100),
// CreatedAt/UpdatedAt -> TIMESTAMPTZ DEFAULT now().
const migrationCreateRoomTypes = `
CREATE TABLE IF NOT EXISTS room_types (
    id         VARCHAR(36) PRIMARY KEY,
    name       VARCHAR(100) NOT NULL UNIQUE,
    capacity   INTEGER NOT NULL CHECK (capacity > 0),
    base_price NUMERIC(12,2) NOT NULL CHECK (base_price >= 0),
    created_by VARCHAR(100) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`

// migrationCreateRooms is derived 1:1 from domain.Room: each room belongs to
// exactly one building (referential integrity ON DELETE CASCADE), the status
// enum is a CHECK constraint, price_override is nullable and the room number
// is unique per building. has_reception flags whether the room counts with a
// reception point.
const migrationCreateRooms = `
CREATE TABLE IF NOT EXISTS rooms (
    id             VARCHAR(36) PRIMARY KEY,
    number         VARCHAR(50) NOT NULL,
    floor          INTEGER NOT NULL CHECK (floor >= 0),
    room_types_id  VARCHAR(36) NOT NULL REFERENCES room_types(id) ON DELETE RESTRICT,
    building_id    VARCHAR(36) NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
    headquarters_id VARCHAR(36) NOT NULL REFERENCES headquarters(id) ON DELETE CASCADE,
    price_override NUMERIC(12,2),
    status         VARCHAR(20) NOT NULL DEFAULT 'available',
    has_reception  BOOLEAN NOT NULL DEFAULT false,
    created_by     VARCHAR(100) NOT NULL DEFAULT '',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (building_id, number),
    CHECK (status IN ('available', 'busy', 'maintenance', 'cleaning', 'inactive'))
);
`

// migrationAlterRoomsAddReception bridges a legacy rooms table that predates
// the has_reception column. Idempotent and self-sufficient exactly like
// migrationAlterRoomsAddBuilding: the column is added only when missing,
// guarded by information_schema, with a NOT NULL DEFAULT false so existing
// rows are satisfied without a value. Fresh databases never hit this path
// because migrationCreateRooms already includes the column.
const migrationAlterRoomsAddReception = `
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'rooms' AND column_name = 'has_reception'
    ) THEN
        ALTER TABLE rooms ADD COLUMN has_reception BOOLEAN NOT NULL DEFAULT false;
    END IF;
END $$;
`

// migrateLegacyUsers guards against a pre-existing "users" table created by an
// older model (persona/family) that does not match the current schema.
// CREATE TABLE IF NOT EXISTS would silently skip an existing table and every
// query against users would fail with SQLSTATE 42703. The legacy table is
// preserved by renaming it, so the users slice owns the "users" table on the
// next boot. Idempotent and safe: it only renames when users has no "name"
// column and there is no user_profiles table yet.
func migrateLegacyUsers(ctx context.Context, conn *pgxpool.Pool) error {
	var hasNameCol, usersPresent, profilesPresent bool
	err := conn.QueryRow(ctx,
		`SELECT
			EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'name'),
			EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'users'  AND table_schema = current_schema()),
			EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_profiles' AND table_schema = current_schema())`,
	).Scan(&hasNameCol, &usersPresent, &profilesPresent)
	if err != nil {
		return fmt.Errorf("inspect legacy users table: %w", err)
	}
	if !usersPresent || hasNameCol || profilesPresent {
		return nil
	}
	if _, err := conn.Exec(ctx, "ALTER TABLE users RENAME TO user_profiles"); err != nil {
		return fmt.Errorf("rename legacy users table: %w", err)
	}
	return nil
}

// migrationCreateBedTypes is derived 1:1 from domain.BedType: name is
// unique and capacity_people is constrained to host at least one person.
const migrationCreateBedTypes = `
CREATE TABLE IF NOT EXISTS bed_types (
    id              VARCHAR(36) PRIMARY KEY,
    name            VARCHAR(100) NOT NULL UNIQUE,
    capacity_people INTEGER NOT NULL CHECK (capacity_people > 0),
    description     TEXT NOT NULL DEFAULT '',
    created_by      VARCHAR(100) NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
`

// migrationCreateBeds is derived 1:1 from domain.Bed: a bed belongs to a room
// (cascade delete) and a bed type (restrictive reference), etiquette is unique
// per room and status is constrained to the three lifecycle states.
const migrationCreateBeds = `
CREATE TABLE IF NOT EXISTS beds (
    id            VARCHAR(36) PRIMARY KEY,
    room_id       VARCHAR(36) NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    types_bed_id  VARCHAR(36) NOT NULL REFERENCES bed_types(id) ON DELETE RESTRICT,
    etiquette     VARCHAR(50) NOT NULL,
    status        VARCHAR(20) NOT NULL DEFAULT 'active',
    created_by    VARCHAR(100) NOT NULL DEFAULT '',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (room_id, etiquette),
    CHECK (status IN ('active', 'maintenance', 'withdrawal'))
);
`

// migrationCreateBedBedTypes materialises the N:N relation between beds and
// bed types (a bed can host several types, a type can appear on many beds).
// It is the canonical source for domain.Bed.TypesBedID.
const migrationCreateBedBedTypes = `
CREATE TABLE IF NOT EXISTS beds_bed_types (
    bed_id       VARCHAR(36) NOT NULL REFERENCES beds(id) ON DELETE CASCADE,
    bed_type_id  VARCHAR(36) NOT NULL REFERENCES bed_types(id) ON DELETE RESTRICT,
    PRIMARY KEY (bed_id, bed_type_id)
);
`

// migrationBackfillBedBedTypes backfills the N:N pivot from the legacy
// single-column anchor (beds.types_bed_id) so existing beds are preserved.
// It is idempotent: ON CONFLICT DO NOTHING guards re-runs.
const migrationBackfillBedBedTypes = `
INSERT INTO beds_bed_types (bed_id, bed_type_id)
SELECT b.id, b.types_bed_id
FROM beds b
WHERE b.types_bed_id IS NOT NULL
ON CONFLICT (bed_id, bed_type_id) DO NOTHING;
`

// migrationAlterRoomsAddBuilding bridges the legacy rooms table (which used
// headquarters_id/sub_headquarters_id) to the refactored linear model where a
// room hangs directly off a building (building_id). It is idempotent:
// ADD COLUMN only runs when the column is missing hole, and the UPDATE only
// fills rows that still have a NULL building_id, assigning them to the first
// building by creation order. This preserves existing room data instead of
// dropping the table.
const migrationAlterRoomsAddBuilding = `
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'rooms' AND column_name = 'building_id'
    ) THEN
        ALTER TABLE rooms ADD COLUMN building_id VARCHAR(36) REFERENCES buildings(id) ON DELETE CASCADE;
    END IF;
END $$;

UPDATE rooms SET building_id = (SELECT id FROM buildings ORDER BY created_at LIMIT 1) WHERE building_id IS NULL;
`

// migrationBackfillRoomsHeadquarters fills the denormalized headquarters_id
// left over from the legacy rooms model (which predates building_id) from the
// room's building. The physical table keeps a NOT NULL headquarters_id, so
// existing rows that could never satisfy it are repaired here. It is fully
// idempotent and self-sufficient: if a legacy rooms table predates the
// headquarters_id column entirely, the column is added first (guarded by
// information_schema exactly like migrationAlterRoomsAddBuilding), and rows
// that already carry a value are untouched.
const migrationBackfillRoomsHeadquarters = `
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'rooms' AND column_name = 'headquarters_id'
    ) THEN
        ALTER TABLE rooms ADD COLUMN headquarters_id VARCHAR(36) REFERENCES headquarters(id) ON DELETE CASCADE;
    END IF;
END $$;

UPDATE rooms r
SET headquarters_id = b.headquarters_id
FROM buildings b
WHERE b.id = r.building_id AND r.headquarters_id IS NULL;
`

// migrationCreatePersons is derived 1:1 from domain.Person: document_type and
// document_number form the unique natural key of the aggregate; the demographic
// fields (date of birth, gender, nationality) mirror the domain invariants
// (gender is a closed M/F enum, nationality defaults to ” so NOT NULL holds).
const migrationCreatePersons = `
CREATE TABLE IF NOT EXISTS persons (
    id              VARCHAR(36) PRIMARY KEY,
    document_type   VARCHAR(20) NOT NULL,
    document_number VARCHAR(50) NOT NULL,
    name            VARCHAR(150) NOT NULL,
    phone_number    VARCHAR(30) NOT NULL,
    email           VARCHAR(150) NOT NULL,
    date_of_birth   DATE NOT NULL,
    gender          VARCHAR(1) NOT NULL,
    nationality     VARCHAR(100) NOT NULL DEFAULT '',
    created_by      VARCHAR(100) NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (document_type, document_number),
    CHECK (document_type IN ('id_card', 'national_id', 'foreign_id')),
    CHECK (gender IN ('M', 'F'))
);
`

// migrationAlterPersonsAddPersonalData bridges a legacy persons table that
// predates the demographic columns (date_of_birth, gender, nationality).
// Idempotent and self-sufficient exactly like migrationAlterRoomsAddBuilding:
// each column is added only when missing, guarded by information_schema.
// date_of_birth and gender stay nullable because legacy rows carry unknown
// values (a new NOT NULL without default would fail); nationality gets a
// NOT NULL DEFAULT ” so existing rows are satisfied. Fresh databases never
// hit this path because migrationCreatePersons already includes the columns.
const migrationAlterPersonsAddPersonalData = `
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'persons' AND column_name = 'date_of_birth'
    ) THEN
        ALTER TABLE persons ADD COLUMN date_of_birth DATE;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'persons' AND column_name = 'gender'
    ) THEN
        ALTER TABLE persons ADD COLUMN gender VARCHAR(1) CHECK (gender IN ('M', 'F'));
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'persons' AND column_name = 'nationality'
    ) THEN
        ALTER TABLE persons ADD COLUMN nationality VARCHAR(100) NOT NULL DEFAULT '';
    END IF;
END $$;
`

// migrationCreatePersonsRoles materialises the N:N relation between persons and
// roles.
const migrationCreatePersonsRoles = `
CREATE TABLE IF NOT EXISTS persons_roles (
    person_id VARCHAR(36) NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
    role_id   VARCHAR(36) NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    PRIMARY KEY (person_id, role_id)
);
`

// migrationBackfillStayPersons seeds the N:N pivot from the legacy single
// guest column (stays.person_id) so existing stays are preserved. Guarded by
// information_schema because the column no longer exists on fresh databases
// (StaySchemaDDL builds stays without person_id). Idempotent: ON CONFLICT DO
// NOTHING guards re-runs.
const migrationBackfillStayPersons = `
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'stays' AND column_name = 'person_id'
    ) THEN
        INSERT INTO stays_persons (stay_id, person_id)
        SELECT id, person_id FROM stays WHERE person_id IS NOT NULL
        ON CONFLICT (stay_id, person_id) DO NOTHING;
    END IF;
END $$;
`

// migrationDropStayPersonID removes the legacy single-guest column after the
// pivot has been backfilled. Native DROP COLUMN IF EXISTS is idempotent and
// also drops the legacy idx_stays_person_id index.
const migrationDropStayPersonID = `
ALTER TABLE stays DROP COLUMN IF EXISTS person_id;
`

// migrationMultiSedeAndAudit upgrades all core tables idempotently to support:
// 1. Multi-sede user assignment (users.all_headquarters + users_headquarters pivot).
// 2. Full forensic audit trail (created_by, created_at, updated_by, updated_at, deleted_by, deleted_at).
// 3. Per-sede isolation (headquarters_id) on persons, palettes, room_types, bed_types, beds, room_tariffs, reserves, stays.
const migrationMultiSedeAndAudit = `
-- 1. Roles audit columns
ALTER TABLE roles ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active';
ALTER TABLE roles ADD COLUMN IF NOT EXISTS created_by VARCHAR(100) NOT NULL DEFAULT 'system_bootstrap';
ALTER TABLE roles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE roles ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE roles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE roles ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE roles ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- 2. Headquarters & SubHeadquarters audit columns
ALTER TABLE headquarters ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE headquarters ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE headquarters ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE sub_headquarters ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE sub_headquarters ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE sub_headquarters ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- 3. Users multi-headquarters & audit columns
ALTER TABLE users ADD COLUMN IF NOT EXISTS all_headquarters BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users_headquarters' AND column_name = 'headquarter_id'
    ) THEN
        ALTER TABLE users_headquarters RENAME COLUMN headquarter_id TO headquarters_id;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users_headquarters' AND column_name = 'assigned_by'
    ) THEN
        ALTER TABLE users_headquarters RENAME COLUMN assigned_by TO created_by;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users_headquarters' AND column_name = 'assigned_at'
    ) THEN
        ALTER TABLE users_headquarters RENAME COLUMN assigned_at TO created_at;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS users_headquarters (
    user_id         VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    headquarters_id VARCHAR(36) NOT NULL REFERENCES headquarters(id) ON DELETE CASCADE,
    created_by      VARCHAR(100) NOT NULL DEFAULT 'system_bootstrap',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, headquarters_id)
);
CREATE INDEX IF NOT EXISTS idx_users_headquarters_hq_id ON users_headquarters(headquarters_id);

-- Backfill users_headquarters from legacy users.headquarters_id
INSERT INTO users_headquarters (user_id, headquarters_id, created_by)
SELECT id, headquarters_id, COALESCE(NULLIF(created_by, ''), 'system_bootstrap')
FROM users
WHERE headquarters_id IS NOT NULL
ON CONFLICT (user_id, headquarters_id) DO NOTHING;

-- 4. Permission assignments audit columns
ALTER TABLE permission_assignments ADD COLUMN IF NOT EXISTS created_by VARCHAR(100) NOT NULL DEFAULT 'system_bootstrap';
ALTER TABLE permission_assignments ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE permission_assignments ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE permission_assignments ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- 5. Palettes per-sede & audit columns
ALTER TABLE palettes ADD COLUMN IF NOT EXISTS headquarters_id VARCHAR(36) REFERENCES headquarters(id) ON DELETE CASCADE;
ALTER TABLE palettes ADD COLUMN IF NOT EXISTS created_by VARCHAR(100) NOT NULL DEFAULT 'system_bootstrap';
ALTER TABLE palettes ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE palettes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE palettes ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE palettes ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE palettes DROP CONSTRAINT IF EXISTS palettes_name_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_palettes_hq_name_active
    ON palettes (COALESCE(headquarters_id, ''), LOWER(name))
    WHERE deleted_at IS NULL;

-- 6. Buildings, RoomTypes, BedTypes, Rooms, Beds per-sede & audit columns
ALTER TABLE buildings ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE buildings ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE buildings ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE room_types ADD COLUMN IF NOT EXISTS headquarters_id VARCHAR(36) REFERENCES headquarters(id) ON DELETE CASCADE;
ALTER TABLE room_types ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE room_types ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE room_types ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE room_types DROP CONSTRAINT IF EXISTS room_types_name_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_room_types_hq_name_active
    ON room_types (COALESCE(headquarters_id, ''), LOWER(name))
    WHERE deleted_at IS NULL;

ALTER TABLE bed_types ADD COLUMN IF NOT EXISTS headquarters_id VARCHAR(36) REFERENCES headquarters(id) ON DELETE CASCADE;
ALTER TABLE bed_types ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE bed_types ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE bed_types ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE bed_types DROP CONSTRAINT IF EXISTS bed_types_name_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_bed_types_hq_name_active
    ON bed_types (COALESCE(headquarters_id, ''), LOWER(name))
    WHERE deleted_at IS NULL;

ALTER TABLE rooms ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE beds ADD COLUMN IF NOT EXISTS headquarters_id VARCHAR(36) REFERENCES headquarters(id) ON DELETE CASCADE;
ALTER TABLE beds ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE beds ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE beds ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
UPDATE beds b SET headquarters_id = r.headquarters_id FROM rooms r WHERE r.id = b.room_id AND b.headquarters_id IS NULL;

-- 7. Persons (Clients / Guests / Staff) per-sede & audit columns
ALTER TABLE persons ADD COLUMN IF NOT EXISTS headquarters_id VARCHAR(36) REFERENCES headquarters(id) ON DELETE CASCADE;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE persons ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE persons ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE persons DROP CONSTRAINT IF EXISTS persons_document_type_document_number_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_persons_hq_doc_active
    ON persons (COALESCE(headquarters_id, ''), document_type, document_number)
    WHERE deleted_at IS NULL;

-- 8. Reserves, Stays, Rates, RoomTariffs per-sede & audit columns
ALTER TABLE reserves ADD COLUMN IF NOT EXISTS headquarters_id VARCHAR(36) REFERENCES headquarters(id) ON DELETE CASCADE;
ALTER TABLE reserves ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE reserves ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE reserves ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
UPDATE reserves res SET headquarters_id = rm.headquarters_id FROM rooms rm WHERE rm.id = res.room_id AND res.headquarters_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_reserves_hq_id ON reserves(headquarters_id);

ALTER TABLE stays ADD COLUMN IF NOT EXISTS headquarters_id VARCHAR(36) REFERENCES headquarters(id) ON DELETE CASCADE;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE stays ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE stays ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
UPDATE stays st SET headquarters_id = rm.headquarters_id FROM rooms rm WHERE rm.id = st.room_id AND st.headquarters_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_stays_hq_id ON stays(headquarters_id);

ALTER TABLE rates ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE rates ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE rates ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE room_tariffs ADD COLUMN IF NOT EXISTS headquarters_id VARCHAR(36) REFERENCES headquarters(id) ON DELETE CASCADE;
ALTER TABLE room_tariffs ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);
ALTER TABLE room_tariffs ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
ALTER TABLE room_tariffs ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
UPDATE room_tariffs rt SET headquarters_id = rm.headquarters_id FROM rooms rm WHERE rm.id = rt.room_id AND rt.headquarters_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_room_tariffs_hq_id ON room_tariffs(headquarters_id);
`

const migrationCreateOperationalProcesses = `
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
CREATE INDEX IF NOT EXISTS idx_operational_processes_room_id ON operational_processes (room_id);
CREATE INDEX IF NOT EXISTS idx_operational_processes_responsible_id ON operational_processes (responsible_id);
CREATE INDEX IF NOT EXISTS idx_operational_processes_type_created_at ON operational_processes (process_type, created_at DESC);

CREATE TABLE IF NOT EXISTS cleaning_details (
    process_id    UUID PRIMARY KEY REFERENCES operational_processes(id) ON DELETE CASCADE,
    cleaning_type TEXT NOT NULL,
    CONSTRAINT chk_cleaning_details_type CHECK (cleaning_type IN ('checkout', 'stayover', 'deep'))
);

CREATE TABLE IF NOT EXISTS cleaning_checklist_items (
    process_id UUID NOT NULL REFERENCES cleaning_details(process_id) ON DELETE CASCADE,
    item       TEXT NOT NULL,
    checked    BOOLEAN NOT NULL,
    PRIMARY KEY (process_id, item),
    CONSTRAINT chk_cleaning_checklist_item CHECK (
        item IN ('bed', 'bathroom', 'restocked_amenities', 'trash_removed', 'bed_linen', 'floors_and_surfaces', 'minibar_checked')
    )
);

CREATE TABLE IF NOT EXISTS laundry_details (
    process_id     UUID PRIMARY KEY REFERENCES operational_processes(id) ON DELETE CASCADE,
    laundry_type   TEXT NOT NULL,
    origin_room_id VARCHAR(36) NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
    CONSTRAINT chk_laundry_details_type CHECK (laundry_type IN ('sheets', 'washing', 'drying', 'ironing', 'delivered'))
);

CREATE TABLE IF NOT EXISTS maintenance_details (
    process_id         UUID PRIMARY KEY REFERENCES operational_processes(id) ON DELETE CASCADE,
    category           TEXT NOT NULL,
    maintenance_type   TEXT NOT NULL,
    block_room         BOOLEAN NOT NULL,
    estimated_cost_cop BIGINT NOT NULL,
    CONSTRAINT chk_maintenance_details_category CHECK (category IN ('electrical', 'plumbing', 'air_conditioning', 'furniture', 'other')),
    CONSTRAINT chk_maintenance_details_type CHECK (maintenance_type IN ('preventive', 'corrective')),
    CONSTRAINT chk_maintenance_details_cost CHECK (estimated_cost_cop >= 0)
);

CREATE TABLE IF NOT EXISTS room_damage_details (
    process_id               UUID PRIMARY KEY REFERENCES operational_processes(id) ON DELETE CASCADE,
    affected_element         TEXT NOT NULL,
    severity                 TEXT NOT NULL,
    create_maintenance_order BOOLEAN NOT NULL,
    estimated_cost_cop       BIGINT NOT NULL,
    CONSTRAINT chk_room_damage_details_element CHECK (affected_element IN ('television', 'air_conditioning', 'lock', 'furniture', 'bathroom', 'faucet')),
    CONSTRAINT chk_room_damage_details_severity CHECK (severity IN ('minor', 'moderate', 'severe')),
    CONSTRAINT chk_room_damage_details_cost CHECK (estimated_cost_cop >= 0)
);

CREATE TABLE IF NOT EXISTS laundry_damage_details (
    process_id           UUID PRIMARY KEY REFERENCES operational_processes(id) ON DELETE CASCADE,
    equipment_or_area    TEXT NOT NULL,
    affected_items       TEXT NOT NULL,
    quantity             INT NOT NULL,
    cause                TEXT NOT NULL,
    stage_where_occurred TEXT NOT NULL,
    operating_cost_cop   BIGINT NOT NULL,
    CONSTRAINT chk_laundry_damage_equipment CHECK (equipment_or_area IN ('washer_1', 'washer_2', 'dryer_1', 'dryer_2', 'industrial_iron', 'sorting_area')),
    CONSTRAINT chk_laundry_damage_affected_items_len CHECK (char_length(affected_items) BETWEEN 1 AND 300),
    CONSTRAINT chk_laundry_damage_quantity CHECK (quantity >= 1),
    CONSTRAINT chk_laundry_damage_cause CHECK (cause IN ('stain', 'tear', 'discoloration', 'loss', 'other')),
    CONSTRAINT chk_laundry_damage_stage CHECK (stage_where_occurred IN ('washing', 'drying', 'ironing', 'transport', 'other')),
    CONSTRAINT chk_laundry_damage_cost CHECK (operating_cost_cop >= 0)
);
`

const migrationAlterOperationalProcessesPhotoCheck = `
ALTER TABLE operational_processes DROP CONSTRAINT IF EXISTS chk_operational_processes_photo_https;
ALTER TABLE operational_processes ADD CONSTRAINT chk_operational_processes_photo_https CHECK (
    evidence_photo_url IS NULL
    OR evidence_photo_url ~ '^https://'
    OR evidence_photo_url ~ '^http://(127\.0\.0\.1|localhost|\[::1\])(:[0-9]+)?(/|$)'
);
`

const migrationCreateInventory = `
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
    CONSTRAINT chk_storage_locations_status CHECK (status IN ('active', 'inactive'))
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
    CONSTRAINT chk_inventory_documents_type CHECK (type IN ('receipt', 'issue', 'transfer', 'adjustment', 'count', 'return')),
    CONSTRAINT chk_inventory_documents_status CHECK (status IN ('draft', 'posted', 'in_transit', 'received', 'voided', 'canceled'))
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
`

func Migrate(ctx context.Context, conn *pgxpool.Pool) error {
	if err := migrateLegacyUsers(ctx, conn); err != nil {
		return err
	}
	for _, ddl := range []string{
		migrationCreateRoles,
		migrationCreateHeadquarters,
		migrationCreateSubHeadquarters,
		migrationCreateUsers,
		migrationCreatePermissionAssignments,
		migrationCreatePalettes,
		migrationCreatePaletteColors,
		migrationCreateModules,
		migrationCreateResources,
		migrationCreatePermissionResources,
		migrationAlterModulesAddCodeAndSortOrder,
		migrationAlterResourcesAddCodeSortOrderShowInMenu,
		migrationAlterPermissionResourcesAddActionAndDescription,
		migrationCreateRolePermissions,
		migrationCreateRoleLimits,
		migrationCreateUserLimits,
		migrationCreateRoomTypes,
		buildingSchema,
		migrationCreateRooms,
		migrationAlterRoomsAddBuilding,
		migrationBackfillRoomsHeadquarters,
		migrationAlterRoomsAddReception,
		migrationCreateBedTypes,
		migrationCreateBeds,
		migrationCreateBedBedTypes,
		migrationBackfillBedBedTypes,
		migrationCreatePersons,
		migrationAlterPersonsAddPersonalData,
		migrationCreatePersonsRoles,
		ReserveSchemaDDL,
		StaySchemaDDL,
		migrationBackfillStayPersons,
		migrationDropStayPersonID,
		RateSchemaDDL,
		RoomTariffSchemaDDL,
		migrationMultiSedeAndAudit,
		migrationCreateOperationalProcesses,
		migrationAlterOperationalProcessesPhotoCheck,
		migrationCreateInventory,
	} {
		if _, err := conn.Exec(ctx, ddl); err != nil {
			return fmt.Errorf("run migration: %w", err)
		}
	}
	return nil
}
