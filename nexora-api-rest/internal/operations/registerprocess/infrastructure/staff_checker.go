package infrastructure

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"

	"nexora-api-rest/internal/operations/domain"
	"nexora-api-rest/internal/operations/registerprocess/application"
)

// PostgresResponsibleChecker verifies responsible staff existence against persons and users tables.
type PostgresResponsibleChecker struct {
	pool *pgxpool.Pool
}

// NewPostgresResponsibleChecker creates a ResponsibleExistenceChecker backed by PostgreSQL.
func NewPostgresResponsibleChecker(pool *pgxpool.Pool) *PostgresResponsibleChecker {
	return &PostgresResponsibleChecker{pool: pool}
}

var _ application.ResponsibleExistenceChecker = (*PostgresResponsibleChecker)(nil)

// Exists returns true if an active staff member exists in persons or users with responsibleID.
func (c *PostgresResponsibleChecker) Exists(ctx context.Context, responsibleID domain.EntityID) (bool, error) {
	var exists bool
	err := c.pool.QueryRow(
		ctx,
		`SELECT
			EXISTS (SELECT 1 FROM persons WHERE id = $1 AND deleted_at IS NULL)
			OR EXISTS (SELECT 1 FROM users WHERE id = $1 AND deleted_at IS NULL)`,
		responsibleID.String(),
	).Scan(&exists)
	if err != nil {
		return false, fmt.Errorf("query responsible existence: %w", err)
	}
	return exists, nil
}
