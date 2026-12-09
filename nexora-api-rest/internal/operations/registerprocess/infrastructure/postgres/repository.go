package postgres

import (
	"context"
	"fmt"

	"nexora-api-rest/internal/operations/domain"
	"nexora-api-rest/internal/operations/registerprocess/application"
)

// Repository implements application.ProcessWriter using PostgreSQL class table inheritance.
type Repository struct {
	db         DBTX
	persisters *DetailsPersisterRegistry
}

// NewRepository constructs a PostgreSQL operational process repository.
func NewRepository(db DBTX, persisters *DetailsPersisterRegistry) *Repository {
	return &Repository{
		db:         db,
		persisters: persisters,
	}
}

var _ application.ProcessWriter = (*Repository)(nil)

// Save inserts the base operational_processes row and delegates detail persistence
// to the registered type-specific persister using the active transaction in ctx.
func (r *Repository) Save(ctx context.Context, process *domain.OperationalProcess) error {
	if process == nil {
		return fmt.Errorf("process aggregate must not be nil")
	}

	persisterFn, ok := r.persisters.Lookup(process.ProcessType())
	if !ok {
		return fmt.Errorf("no detail persister registered for process_type %q", process.ProcessType())
	}

	exec := extractDBTX(ctx, r.db)

	var roomIDParam *string
	if rid := process.RoomID(); rid != nil {
		val := rid.String()
		roomIDParam = &val
	}

	steps := process.Steps()
	if steps == nil {
		steps = []string{}
	}

	_, err := exec.Exec(
		ctx,
		`INSERT INTO operational_processes (
			id,
			process_type,
			room_id,
			responsible_id,
			priority,
			time_spent_minutes,
			description,
			steps,
			observations,
			evidence_photo_url,
			created_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
		process.ID().String(),
		process.ProcessType().String(),
		roomIDParam,
		process.ResponsibleID().String(),
		process.Priority().String(),
		process.TimeSpentMinutes(),
		process.Description(),
		steps,
		process.Observations(),
		process.EvidencePhotoURL(),
		process.CreatedAt(),
	)
	if err != nil {
		return fmt.Errorf("insert operational_processes: %w", err)
	}

	if err := persisterFn(ctx, exec, process.ID(), process.Details()); err != nil {
		return fmt.Errorf("persist %s details: %w", process.ProcessType(), err)
	}

	return nil
}
