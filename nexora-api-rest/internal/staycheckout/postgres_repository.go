package staycheckout

import (
	"context"
	"errors"
	"fmt"
	"sync"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// StayCheckoutSchemaDDL define la estructura de la tabla stay_checkouts en PostgreSQL.
// Se ejecuta automáticamente en el primer consumo del endpoint mediante EnsureTable + sync.Once.
const StayCheckoutSchemaDDL = `
CREATE TABLE IF NOT EXISTS stay_checkouts (
    id                 VARCHAR(36) PRIMARY KEY,
    id_stay            VARCHAR(36) NOT NULL,
    id_room            VARCHAR(36) NOT NULL,
    id_person          TEXT[]      NOT NULL DEFAULT '{}',
    id_service_request VARCHAR(36) NOT NULL DEFAULT '',
    payment_deposits   VARCHAR(100) NOT NULL,
    amount             NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    condition_room     VARCHAR(100) NOT NULL,
    comments           TEXT        NOT NULL DEFAULT '',
    created_by         VARCHAR(100) NOT NULL DEFAULT '',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE stay_checkouts DROP CONSTRAINT IF EXISTS stay_checkouts_condition_room_check;
ALTER TABLE stay_checkouts DROP CONSTRAINT IF EXISTS stay_checkouts_payment_deposits_check;
ALTER TABLE stay_checkouts ALTER COLUMN condition_room TYPE VARCHAR(100);
ALTER TABLE stay_checkouts ALTER COLUMN payment_deposits TYPE VARCHAR(100);
CREATE INDEX IF NOT EXISTS idx_stay_checkouts_id_stay ON stay_checkouts(id_stay);
CREATE INDEX IF NOT EXISTS idx_stay_checkouts_id_room ON stay_checkouts(id_room);
`

// PostgresRepository implementa Repository usando pgxpool (LSP + DIP).
type PostgresRepository struct {
	pool      *pgxpool.Pool
	initOnce  sync.Once
	initError error
}

// NewPostgresRepository construye el adaptador de persistencia para PostgreSQL.
func NewPostgresRepository(pool *pgxpool.Pool) *PostgresRepository {
	return &PostgresRepository{pool: pool}
}

var _ Repository = (*PostgresRepository)(nil)

// EnsureTable crea la tabla stay_checkouts y sus índices de forma automática e idempotente
// la primera vez que se consume el endpoint.
func (r *PostgresRepository) EnsureTable(ctx context.Context) error {
	r.initOnce.Do(func() {
		_, r.initError = r.pool.Exec(ctx, StayCheckoutSchemaDDL)
	})
	return r.initError
}

const stayCheckoutColumns = `
	id, id_stay, id_room, id_person, id_service_request,
	payment_deposits, amount, condition_room, comments,
	created_by, created_at, updated_at
`

// Create persiste un nuevo registro de salida de recepción (checkout).
// En el primer consumo del endpoint, dispara EnsureTable automáticamente.
func (r *PostgresRepository) Create(ctx context.Context, c StayCheckout) error {
	if err := r.EnsureTable(ctx); err != nil {
		return fmt.Errorf("ensure stay_checkouts table: %w", err)
	}

	query := fmt.Sprintf(`
		INSERT INTO stay_checkouts (%s)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
	`, stayCheckoutColumns)

	_, err := r.pool.Exec(ctx, query,
		string(c.ID),
		c.StayID,
		c.RoomID,
		c.PersonIDs,
		c.ServiceRequestID,
		string(c.PaymentDeposits),
		c.Amount,
		string(c.ConditionRoom),
		c.Comments,
		c.CreatedBy,
		c.CreatedAt,
		c.UpdatedAt,
	)
	if err != nil {
		return fmt.Errorf("insert stay_checkout: %w", err)
	}

	return nil
}

// GetByStayID obtiene el último checkout registrado para un id_stay.
func (r *PostgresRepository) GetByStayID(ctx context.Context, stayID string) (StayCheckout, error) {
	if err := r.EnsureTable(ctx); err != nil {
		return StayCheckout{}, fmt.Errorf("ensure stay_checkouts table: %w", err)
	}

	query := fmt.Sprintf(`
		SELECT %s
		FROM stay_checkouts
		WHERE id_stay = $1
		ORDER BY created_at DESC
		LIMIT 1
	`, stayCheckoutColumns)

	row := r.pool.QueryRow(ctx, query, stayID)
	return scanStayCheckout(row)
}

// List obtiene todos los checkouts registrados ordenados del más reciente al más antiguo.
func (r *PostgresRepository) List(ctx context.Context) ([]StayCheckout, error) {
	if err := r.EnsureTable(ctx); err != nil {
		return nil, fmt.Errorf("ensure stay_checkouts table: %w", err)
	}

	query := fmt.Sprintf(`
		SELECT %s
		FROM stay_checkouts
		ORDER BY created_at DESC
	`, stayCheckoutColumns)

	rows, err := r.pool.Query(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("query stay_checkouts: %w", err)
	}
	defer rows.Close()

	list := make([]StayCheckout, 0)
	for rows.Next() {
		item, err := scanStayCheckout(rows)
		if err != nil {
			return nil, fmt.Errorf("scan stay_checkout: %w", err)
		}
		list = append(list, item)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate stay_checkouts: %w", err)
	}

	return list, nil
}

func scanStayCheckout(row pgx.Row) (StayCheckout, error) {
	var c StayCheckout
	var idStr, paymentStr, conditionStr string
	var persons []string

	err := row.Scan(
		&idStr,
		&c.StayID,
		&c.RoomID,
		&persons,
		&c.ServiceRequestID,
		&paymentStr,
		&c.Amount,
		&conditionStr,
		&c.Comments,
		&c.CreatedBy,
		&c.CreatedAt,
		&c.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return StayCheckout{}, ErrNotFound
		}
		return StayCheckout{}, err
	}

	c.ID = ID(idStr)
	if persons == nil {
		persons = []string{}
	}
	c.PersonIDs = persons
	c.PaymentDeposits = PaymentDeposit(paymentStr)
	c.ConditionRoom = RoomCondition(conditionStr)
	return c, nil
}
