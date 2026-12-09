package infrastructure

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"

	"nexora-api-rest/internal/operations/domain"
	"nexora-api-rest/internal/operations/registerprocess/application"
)

// PostgresRoomChecker verifies room existence against the rooms catalog table.
type PostgresRoomChecker struct {
	pool *pgxpool.Pool
}

// NewPostgresRoomChecker creates a RoomExistenceChecker backed by PostgreSQL.
func NewPostgresRoomChecker(pool *pgxpool.Pool) *PostgresRoomChecker {
	return &PostgresRoomChecker{pool: pool}
}

var _ application.RoomExistenceChecker = (*PostgresRoomChecker)(nil)

// Exists returns true if an active (non-deleted) room with roomID exists.
func (c *PostgresRoomChecker) Exists(ctx context.Context, roomID domain.EntityID) (bool, error) {
	var exists bool
	err := c.pool.QueryRow(
		ctx,
		`SELECT EXISTS (SELECT 1 FROM rooms WHERE id = $1 AND deleted_at IS NULL)`,
		roomID.String(),
	).Scan(&exists)
	if err != nil {
		return false, fmt.Errorf("query room existence: %w", err)
	}
	return exists, nil
}
