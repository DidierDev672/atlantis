package infrastructure

import (
	"context"
	"log/slog"

	"nexora-api-rest/internal/operations/domain"
	"nexora-api-rest/internal/operations/registerprocess/application"
)

// LogEventPublisher is the default EventPublisher adapter that records domain events to structured logs.
type LogEventPublisher struct {
	logger *slog.Logger
}

// NewLogEventPublisher creates a LogEventPublisher using the provided slog.Logger (or slog.Default if nil).
func NewLogEventPublisher(logger *slog.Logger) *LogEventPublisher {
	if logger == nil {
		logger = slog.Default()
	}
	return &LogEventPublisher{logger: logger}
}

var _ application.EventPublisher = (*LogEventPublisher)(nil)

// Publish logs each emitted domain event with structured context attributes.
func (p *LogEventPublisher) Publish(ctx context.Context, events ...domain.DomainEvent) error {
	for _, ev := range events {
		switch e := ev.(type) {
		case domain.RoomBlockRequested:
			p.logger.InfoContext(
				ctx,
				"domain event published",
				slog.String("event_name", e.EventName()),
				slog.String("process_id", e.ProcessID.String()),
				slog.String("room_id", e.RoomID.String()),
				slog.String("category", string(e.Category)),
				slog.String("maintenance_type", string(e.MaintenanceType)),
				slog.String("priority", e.Priority.String()),
				slog.Time("occurred_at", e.OccurredAtUTC()),
			)
		case domain.MaintenanceOrderRequested:
			p.logger.InfoContext(
				ctx,
				"domain event published",
				slog.String("event_name", e.EventName()),
				slog.String("process_id", e.ProcessID.String()),
				slog.String("room_id", e.RoomID.String()),
				slog.String("affected_element", string(e.AffectedElement)),
				slog.String("severity", string(e.Severity)),
				slog.Int64("estimated_cost_cop", e.EstimatedCostCOP.Int64()),
				slog.String("priority", e.Priority.String()),
				slog.Time("occurred_at", e.OccurredAtUTC()),
			)
		default:
			p.logger.InfoContext(
				ctx,
				"domain event published",
				slog.String("event_name", ev.EventName()),
				slog.String("process_id", ev.AggregateID().String()),
				slog.Time("occurred_at", ev.OccurredAtUTC()),
			)
		}
	}
	return nil
}
