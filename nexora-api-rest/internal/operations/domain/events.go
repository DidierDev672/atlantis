package domain

import "time"

// DomainEvent represents a business fact emitted by an OperationalProcess aggregate.
type DomainEvent interface {
	EventName() string
	AggregateID() UUID
	OccurredAtUTC() time.Time
}

type contextualEvent interface {
	DomainEvent
	withProcessContext(processID UUID, priority Priority, occurredAt time.Time) DomainEvent
}

// RoomBlockRequested is raised when a maintenance process requests blocking the room.
type RoomBlockRequested struct {
	ProcessID       UUID
	RoomID          EntityID
	Category        MaintenanceCategory
	MaintenanceType MaintenanceType
	Priority        Priority
	OccurredAt      time.Time
}

func (e RoomBlockRequested) EventName() string        { return "operations.room_block_requested" }
func (e RoomBlockRequested) AggregateID() UUID        { return e.ProcessID }
func (e RoomBlockRequested) OccurredAtUTC() time.Time { return e.OccurredAt }

func (e RoomBlockRequested) withProcessContext(processID UUID, priority Priority, occurredAt time.Time) DomainEvent {
	e.ProcessID = processID
	e.Priority = priority
	e.OccurredAt = occurredAt
	return e
}

// MaintenanceOrderRequested is raised when a room damage report requests creating a maintenance order.
type MaintenanceOrderRequested struct {
	ProcessID        UUID
	RoomID           EntityID
	AffectedElement  AffectedRoomElement
	Severity         DamageSeverity
	EstimatedCostCOP Money
	Priority         Priority
	OccurredAt       time.Time
}

func (e MaintenanceOrderRequested) EventName() string        { return "operations.maintenance_order_requested" }
func (e MaintenanceOrderRequested) AggregateID() UUID        { return e.ProcessID }
func (e MaintenanceOrderRequested) OccurredAtUTC() time.Time { return e.OccurredAt }

func (e MaintenanceOrderRequested) withProcessContext(processID UUID, priority Priority, occurredAt time.Time) DomainEvent {
	e.ProcessID = processID
	e.Priority = priority
	e.OccurredAt = occurredAt
	return e
}
