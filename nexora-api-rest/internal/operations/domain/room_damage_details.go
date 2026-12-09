package domain

import "strings"

// AffectedRoomElement enumerates room fixtures or equipment subject to damage reports.
type AffectedRoomElement string

const (
	AffectedElementTelevision      AffectedRoomElement = "television"
	AffectedElementAirConditioning AffectedRoomElement = "air_conditioning"
	AffectedElementLock            AffectedRoomElement = "lock"
	AffectedElementFurniture       AffectedRoomElement = "furniture"
	AffectedElementBathroom        AffectedRoomElement = "bathroom"
	AffectedElementFaucet          AffectedRoomElement = "faucet"
)

// IsValid reports whether the AffectedRoomElement belongs to the closed enum.
func (e AffectedRoomElement) IsValid() bool {
	switch e {
	case AffectedElementTelevision,
		AffectedElementAirConditioning,
		AffectedElementLock,
		AffectedElementFurniture,
		AffectedElementBathroom,
		AffectedElementFaucet:
		return true
	default:
		return false
	}
}

// DamageSeverity enumerates the severity scale of a room damage incident.
type DamageSeverity string

const (
	DamageSeverityMinor    DamageSeverity = "minor"
	DamageSeverityModerate DamageSeverity = "moderate"
	DamageSeveritySevere   DamageSeverity = "severe"
)

// IsValid reports whether the DamageSeverity belongs to the closed enum.
func (s DamageSeverity) IsValid() bool {
	switch s {
	case DamageSeverityMinor, DamageSeverityModerate, DamageSeveritySevere:
		return true
	default:
		return false
	}
}

// RoomDamageDetails holds the detail attributes specific to a room damage process.
type RoomDamageDetails struct {
	AffectedElement               AffectedRoomElement
	Severity                      DamageSeverity
	CreateMaintenanceOrder        bool
	EstimatedCostCOP              Money
	missingCreateMaintenanceOrder bool
	missingEstimatedCost          bool
}

// NewRoomDamageDetails constructs RoomDamageDetails from raw inputs prior to domain validation.
func NewRoomDamageDetails(
	rawAffectedElement string,
	rawSeverity string,
	createMaintenanceOrder *bool,
	estimatedCostCOP *int64,
) RoomDamageDetails {
	d := RoomDamageDetails{
		AffectedElement:               AffectedRoomElement(strings.TrimSpace(rawAffectedElement)),
		Severity:                      DamageSeverity(strings.TrimSpace(rawSeverity)),
		missingCreateMaintenanceOrder: createMaintenanceOrder == nil,
		missingEstimatedCost:          estimatedCostCOP == nil,
	}
	if createMaintenanceOrder != nil {
		d.CreateMaintenanceOrder = *createMaintenanceOrder
	}
	if estimatedCostCOP != nil {
		d.EstimatedCostCOP = Money(*estimatedCostCOP)
	}
	return d
}

func (d RoomDamageDetails) Kind() ProcessType                   { return ProcessTypeRoomDamage }
func (d RoomDamageDetails) RequiresRoomID() bool                { return true }
func (d RoomDamageDetails) ReferencedRoomIDs() []ReferencedRoom { return nil }

// Validate checks all room damage detail invariants, accumulating errors prefixed with "details.".
func (d RoomDamageDetails) Validate() *ValidationError {
	errs := NewValidationError()

	elem := AffectedRoomElement(strings.TrimSpace(string(d.AffectedElement)))
	switch {
	case elem == "":
		errs.Add("details.affected_element", "required", "affected_element is required")
	case !elem.IsValid():
		errs.Add("details.affected_element", "invalid_enum", "affected_element must be one of: television, air_conditioning, lock, furniture, bathroom, faucet")
	}

	sev := DamageSeverity(strings.TrimSpace(string(d.Severity)))
	switch {
	case sev == "":
		errs.Add("details.severity", "required", "severity is required")
	case !sev.IsValid():
		errs.Add("details.severity", "invalid_enum", "severity must be one of: minor, moderate, severe")
	}

	if d.missingCreateMaintenanceOrder {
		errs.Add("details.create_maintenance_order", "required", "create_maintenance_order is required")
	}

	if d.missingEstimatedCost {
		errs.Add("details.estimated_cost_cop", "required", "estimated_cost_cop is required")
	} else if _, err := NewMoney(d.EstimatedCostCOP.Int64(), "estimated_cost_cop"); err != nil {
		errs.Fields = append(errs.Fields, *err)
	}

	return errs
}

// Events emits MaintenanceOrderRequested when CreateMaintenanceOrder is true and a valid roomID is attached.
func (d RoomDamageDetails) Events(roomID *EntityID) []DomainEvent {
	if !d.CreateMaintenanceOrder || roomID == nil {
		return nil
	}
	return []DomainEvent{
		MaintenanceOrderRequested{
			RoomID:           *roomID,
			AffectedElement:  d.AffectedElement,
			Severity:         d.Severity,
			EstimatedCostCOP: d.EstimatedCostCOP,
		},
	}
}
