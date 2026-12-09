package domain

import (
	"strings"
	"unicode/utf8"
)

// LaundryEquipmentOrArea enumerates laundry machines and zones where damage can occur.
type LaundryEquipmentOrArea string

const (
	EquipmentWasher1        LaundryEquipmentOrArea = "washer_1"
	EquipmentWasher2        LaundryEquipmentOrArea = "washer_2"
	EquipmentDryer1         LaundryEquipmentOrArea = "dryer_1"
	EquipmentDryer2         LaundryEquipmentOrArea = "dryer_2"
	EquipmentIndustrialIron LaundryEquipmentOrArea = "industrial_iron"
	EquipmentSortingArea    LaundryEquipmentOrArea = "sorting_area"
)

// IsValid reports whether the LaundryEquipmentOrArea belongs to the closed enum.
func (e LaundryEquipmentOrArea) IsValid() bool {
	switch e {
	case EquipmentWasher1,
		EquipmentWasher2,
		EquipmentDryer1,
		EquipmentDryer2,
		EquipmentIndustrialIron,
		EquipmentSortingArea:
		return true
	default:
		return false
	}
}

// LaundryDamageCause enumerates root causes of textile damage in laundry operations.
type LaundryDamageCause string

const (
	LaundryCauseStain         LaundryDamageCause = "stain"
	LaundryCauseTear          LaundryDamageCause = "tear"
	LaundryCauseDiscoloration LaundryDamageCause = "discoloration"
	LaundryCauseLoss          LaundryDamageCause = "loss"
	LaundryCauseOther         LaundryDamageCause = "other"
)

// IsValid reports whether the LaundryDamageCause belongs to the closed enum.
func (c LaundryDamageCause) IsValid() bool {
	switch c {
	case LaundryCauseStain,
		LaundryCauseTear,
		LaundryCauseDiscoloration,
		LaundryCauseLoss,
		LaundryCauseOther:
		return true
	default:
		return false
	}
}

// LaundryDamageStage enumerates operational stages where laundry damage occurred.
type LaundryDamageStage string

const (
	LaundryStageWashing   LaundryDamageStage = "washing"
	LaundryStageDrying    LaundryDamageStage = "drying"
	LaundryStageIroning   LaundryDamageStage = "ironing"
	LaundryStageTransport LaundryDamageStage = "transport"
	LaundryStageOther     LaundryDamageStage = "other"
)

// IsValid reports whether the LaundryDamageStage belongs to the closed enum.
func (s LaundryDamageStage) IsValid() bool {
	switch s {
	case LaundryStageWashing,
		LaundryStageDrying,
		LaundryStageIroning,
		LaundryStageTransport,
		LaundryStageOther:
		return true
	default:
		return false
	}
}

// LaundryDamageDetails holds the detail attributes specific to a laundry damage incident.
type LaundryDamageDetails struct {
	EquipmentOrArea      LaundryEquipmentOrArea
	AffectedItems        string
	Quantity             int
	Cause                LaundryDamageCause
	StageWhereOccurred   LaundryDamageStage
	OperatingCostCOP     Money
	missingQuantity      bool
	missingOperatingCost bool
}

// NewLaundryDamageDetails constructs LaundryDamageDetails from raw inputs prior to domain validation.
func NewLaundryDamageDetails(
	rawEquipmentOrArea string,
	rawAffectedItems string,
	quantity *int,
	rawCause string,
	rawStageWhereOccurred string,
	operatingCostCOP *int64,
) LaundryDamageDetails {
	d := LaundryDamageDetails{
		EquipmentOrArea:      LaundryEquipmentOrArea(strings.TrimSpace(rawEquipmentOrArea)),
		AffectedItems:        strings.TrimSpace(rawAffectedItems),
		Cause:                LaundryDamageCause(strings.TrimSpace(rawCause)),
		StageWhereOccurred:   LaundryDamageStage(strings.TrimSpace(rawStageWhereOccurred)),
		missingQuantity:      quantity == nil,
		missingOperatingCost: operatingCostCOP == nil,
	}
	if quantity != nil {
		d.Quantity = *quantity
	}
	if operatingCostCOP != nil {
		d.OperatingCostCOP = Money(*operatingCostCOP)
	}
	return d
}

func (d LaundryDamageDetails) Kind() ProcessType                   { return ProcessTypeLaundryDamage }
func (d LaundryDamageDetails) RequiresRoomID() bool                { return false }
func (d LaundryDamageDetails) ReferencedRoomIDs() []ReferencedRoom { return nil }
func (d LaundryDamageDetails) Events(_ *EntityID) []DomainEvent    { return nil }

// Validate checks all laundry damage detail invariants, accumulating errors prefixed with "details.".
func (d LaundryDamageDetails) Validate() *ValidationError {
	errs := NewValidationError()

	eq := LaundryEquipmentOrArea(strings.TrimSpace(string(d.EquipmentOrArea)))
	switch {
	case eq == "":
		errs.Add("details.equipment_or_area", "required", "equipment_or_area is required")
	case !eq.IsValid():
		errs.Add("details.equipment_or_area", "invalid_enum", "equipment_or_area must be one of: washer_1, washer_2, dryer_1, dryer_2, industrial_iron, sorting_area")
	}

	items := strings.TrimSpace(d.AffectedItems)
	switch {
	case items == "":
		errs.Add("details.affected_items", "required", "affected_items is required")
	case utf8.RuneCountInString(items) > 300:
		errs.Add("details.affected_items", "too_long", "affected_items must not exceed 300 characters")
	}

	if d.missingQuantity {
		errs.Add("details.quantity", "required", "quantity is required")
	} else if d.Quantity < 1 {
		errs.Add("details.quantity", "must_be_positive", "quantity must be >= 1")
	}

	cause := LaundryDamageCause(strings.TrimSpace(string(d.Cause)))
	switch {
	case cause == "":
		errs.Add("details.cause", "required", "cause is required")
	case !cause.IsValid():
		errs.Add("details.cause", "invalid_enum", "cause must be one of: stain, tear, discoloration, loss, other")
	}

	stage := LaundryDamageStage(strings.TrimSpace(string(d.StageWhereOccurred)))
	switch {
	case stage == "":
		errs.Add("details.stage_where_occurred", "required", "stage_where_occurred is required")
	case !stage.IsValid():
		errs.Add("details.stage_where_occurred", "invalid_enum", "stage_where_occurred must be one of: washing, drying, ironing, transport, other")
	}

	if d.missingOperatingCost {
		errs.Add("details.operating_cost_cop", "required", "operating_cost_cop is required")
	} else if _, err := NewMoney(d.OperatingCostCOP.Int64(), "operating_cost_cop"); err != nil {
		errs.Fields = append(errs.Fields, *err)
	}

	return errs
}
