package domain

import "strings"

// MaintenanceCategory enumerates the technical specialties for maintenance interventions.
type MaintenanceCategory string

const (
	MaintenanceCategoryElectrical      MaintenanceCategory = "electrical"
	MaintenanceCategoryPlumbing        MaintenanceCategory = "plumbing"
	MaintenanceCategoryAirConditioning MaintenanceCategory = "air_conditioning"
	MaintenanceCategoryFurniture       MaintenanceCategory = "furniture"
	MaintenanceCategoryOther           MaintenanceCategory = "other"
)

// IsValid reports whether the MaintenanceCategory belongs to the closed enum.
func (c MaintenanceCategory) IsValid() bool {
	switch c {
	case MaintenanceCategoryElectrical,
		MaintenanceCategoryPlumbing,
		MaintenanceCategoryAirConditioning,
		MaintenanceCategoryFurniture,
		MaintenanceCategoryOther:
		return true
	default:
		return false
	}
}

// MaintenanceType enumerates preventive vs corrective maintenance interventions.
type MaintenanceType string

const (
	MaintenanceTypePreventive MaintenanceType = "preventive"
	MaintenanceTypeCorrective MaintenanceType = "corrective"
)

// IsValid reports whether the MaintenanceType belongs to the closed enum.
func (t MaintenanceType) IsValid() bool {
	switch t {
	case MaintenanceTypePreventive, MaintenanceTypeCorrective:
		return true
	default:
		return false
	}
}

// MaintenanceDetails holds the detail attributes specific to a room maintenance process.
type MaintenanceDetails struct {
	Category             MaintenanceCategory
	MaintenanceType      MaintenanceType
	BlockRoom            bool
	EstimatedCostCOP     Money
	missingBlockRoom     bool
	missingEstimatedCost bool
}

// NewMaintenanceDetails constructs MaintenanceDetails from raw inputs prior to domain validation.
func NewMaintenanceDetails(
	rawCategory string,
	rawMaintenanceType string,
	blockRoom *bool,
	estimatedCostCOP *int64,
) MaintenanceDetails {
	d := MaintenanceDetails{
		Category:             MaintenanceCategory(strings.TrimSpace(rawCategory)),
		MaintenanceType:      MaintenanceType(strings.TrimSpace(rawMaintenanceType)),
		missingBlockRoom:     blockRoom == nil,
		missingEstimatedCost: estimatedCostCOP == nil,
	}
	if blockRoom != nil {
		d.BlockRoom = *blockRoom
	}
	if estimatedCostCOP != nil {
		d.EstimatedCostCOP = Money(*estimatedCostCOP)
	}
	return d
}

func (d MaintenanceDetails) Kind() ProcessType                   { return ProcessTypeMaintenance }
func (d MaintenanceDetails) RequiresRoomID() bool                { return true }
func (d MaintenanceDetails) ReferencedRoomIDs() []ReferencedRoom { return nil }

// Validate checks all maintenance detail invariants, accumulating errors prefixed with "details.".
func (d MaintenanceDetails) Validate() *ValidationError {
	errs := NewValidationError()

	cat := MaintenanceCategory(strings.TrimSpace(string(d.Category)))
	switch {
	case cat == "":
		errs.Add("details.category", "required", "category is required")
	case !cat.IsValid():
		errs.Add("details.category", "invalid_enum", "category must be one of: electrical, plumbing, air_conditioning, furniture, other")
	}

	mt := MaintenanceType(strings.TrimSpace(string(d.MaintenanceType)))
	switch {
	case mt == "":
		errs.Add("details.maintenance_type", "required", "maintenance_type is required")
	case !mt.IsValid():
		errs.Add("details.maintenance_type", "invalid_enum", "maintenance_type must be one of: preventive, corrective")
	}

	if d.missingBlockRoom {
		errs.Add("details.block_room", "required", "block_room is required")
	}

	if d.missingEstimatedCost {
		errs.Add("details.estimated_cost_cop", "required", "estimated_cost_cop is required")
	} else if _, err := NewMoney(d.EstimatedCostCOP.Int64(), "estimated_cost_cop"); err != nil {
		errs.Fields = append(errs.Fields, *err)
	}

	return errs
}

// Events emits RoomBlockRequested when BlockRoom is true and a valid roomID is attached.
func (d MaintenanceDetails) Events(roomID *EntityID) []DomainEvent {
	if !d.BlockRoom || roomID == nil {
		return nil
	}
	return []DomainEvent{
		RoomBlockRequested{
			RoomID:          *roomID,
			Category:        d.Category,
			MaintenanceType: d.MaintenanceType,
		},
	}
}
