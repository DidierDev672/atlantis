package application

// DetailsInput is a marker interface implemented by typed detail command payloads.
type DetailsInput interface {
	isDetailsInput()
}

// RegisterProcessCommand carries typed, transport-agnostic input data for registering an operational process.
type RegisterProcessCommand struct {
	ProcessType      string
	RoomID           *string
	ResponsibleID    string
	Priority         string
	TimeSpentMinutes *int
	Description      string
	Steps            []string
	Observations     *string
	EvidencePhotoURL *string
	Details          DetailsInput
}

// CleaningChecklistItemInput holds a single checklist entry within CleaningDetailsInput.
type CleaningChecklistItemInput struct {
	Item    string
	Checked *bool
}

// CleaningDetailsInput holds typed parameters for a cleaning process.
type CleaningDetailsInput struct {
	CleaningType string
	Checklist    []CleaningChecklistItemInput
}

func (CleaningDetailsInput) isDetailsInput() {}

// LaundryDetailsInput holds typed parameters for a laundry process.
type LaundryDetailsInput struct {
	LaundryType  string
	OriginRoomID string
}

func (LaundryDetailsInput) isDetailsInput() {}

// MaintenanceDetailsInput holds typed parameters for a maintenance process.
type MaintenanceDetailsInput struct {
	Category         string
	MaintenanceType  string
	BlockRoom        *bool
	EstimatedCostCOP *int64
}

func (MaintenanceDetailsInput) isDetailsInput() {}

// RoomDamageDetailsInput holds typed parameters for a room damage process.
type RoomDamageDetailsInput struct {
	AffectedElement        string
	Severity               string
	CreateMaintenanceOrder *bool
	EstimatedCostCOP       *int64
}

func (RoomDamageDetailsInput) isDetailsInput() {}

// LaundryDamageDetailsInput holds typed parameters for a laundry damage process.
type LaundryDamageDetailsInput struct {
	EquipmentOrArea    string
	AffectedItems      string
	Quantity           *int
	Cause              string
	StageWhereOccurred string
	OperatingCostCOP   *int64
}

func (LaundryDamageDetailsInput) isDetailsInput() {}
