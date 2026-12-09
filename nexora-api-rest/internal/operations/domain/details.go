package domain

// ReferencedRoom pairs a detail field path with a room EntityID whose existence must be verified.
type ReferencedRoom struct {
	Field string
	ID    EntityID
}

// ProcessDetails models the polymorphic detail payload attached to an OperationalProcess.
// Every implementation is interchangeable (LSP) so the aggregate never inspects concrete types.
type ProcessDetails interface {
	Kind() ProcessType
	RequiresRoomID() bool
	ReferencedRoomIDs() []ReferencedRoom
	Validate() *ValidationError
	Events(roomID *EntityID) []DomainEvent
}
