package application

import (
	"context"

	"nexora-api-rest/internal/operations/domain"
)

// ProcessWriter persists a newly registered OperationalProcess aggregate (base + details).
type ProcessWriter interface {
	Save(ctx context.Context, process *domain.OperationalProcess) error
}

// RoomExistenceChecker verifies whether a room exists in the hotel catalog.
type RoomExistenceChecker interface {
	Exists(ctx context.Context, roomID domain.EntityID) (bool, error)
}

// ResponsibleExistenceChecker verifies whether a responsible staff member exists.
type ResponsibleExistenceChecker interface {
	Exists(ctx context.Context, responsibleID domain.EntityID) (bool, error)
}

// EventPublisher dispatches domain events after persistence commits.
type EventPublisher interface {
	Publish(ctx context.Context, events ...domain.DomainEvent) error
}

// TransactionRunner executes a unit of work atomically within a single transaction.
type TransactionRunner interface {
	RunInTx(ctx context.Context, fn func(ctx context.Context) error) error
}
