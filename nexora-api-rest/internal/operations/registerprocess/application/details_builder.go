package application

import (
	"fmt"

	"nexora-api-rest/internal/operations/domain"
)

// DetailsBuilderFunc converts a typed DetailsInput into a domain.ProcessDetails value.
type DetailsBuilderFunc func(input DetailsInput) (domain.ProcessDetails, error)

type registeredDetailsBuilder struct {
	requiresRoomID bool
	build          DetailsBuilderFunc
}

// DetailsBuilderRegistry maps each ProcessType to its domain ProcessDetails builder (OCP).
type DetailsBuilderRegistry struct {
	entries map[domain.ProcessType]registeredDetailsBuilder
}

// NewDetailsBuilderRegistry creates an empty DetailsBuilderRegistry.
func NewDetailsBuilderRegistry() *DetailsBuilderRegistry {
	return &DetailsBuilderRegistry{
		entries: make(map[domain.ProcessType]registeredDetailsBuilder),
	}
}

// Register binds a ProcessType to its room requirement metadata and DetailsBuilderFunc.
func (r *DetailsBuilderRegistry) Register(
	processType domain.ProcessType,
	requiresRoomID bool,
	fn DetailsBuilderFunc,
) {
	r.entries[processType] = registeredDetailsBuilder{
		requiresRoomID: requiresRoomID,
		build:          fn,
	}
}

// Lookup retrieves the registered builder entry for the given ProcessType.
func (r *DetailsBuilderRegistry) Lookup(processType domain.ProcessType) (DetailsBuilderFunc, bool, bool) {
	if r == nil {
		return nil, false, false
	}
	entry, ok := r.entries[processType]
	if !ok {
		return nil, false, false
	}
	return entry.build, entry.requiresRoomID, true
}

// NewDefaultDetailsBuilderRegistry constructs a registry preloaded with all five built-in process types.
func NewDefaultDetailsBuilderRegistry() *DetailsBuilderRegistry {
	reg := NewDetailsBuilderRegistry()

	reg.Register(domain.ProcessTypeCleaning, true, func(input DetailsInput) (domain.ProcessDetails, error) {
		in, ok := input.(CleaningDetailsInput)
		if !ok {
			return nil, fmt.Errorf("unexpected details input type %T for cleaning", input)
		}
		items := make([]domain.CleaningChecklistItem, 0, len(in.Checklist))
		for _, it := range in.Checklist {
			items = append(items, domain.NewCleaningChecklistItem(it.Item, it.Checked))
		}
		return domain.NewCleaningDetails(in.CleaningType, items), nil
	})

	reg.Register(domain.ProcessTypeLaundry, false, func(input DetailsInput) (domain.ProcessDetails, error) {
		in, ok := input.(LaundryDetailsInput)
		if !ok {
			return nil, fmt.Errorf("unexpected details input type %T for laundry", input)
		}
		return domain.NewLaundryDetails(in.LaundryType, in.OriginRoomID), nil
	})

	reg.Register(domain.ProcessTypeMaintenance, true, func(input DetailsInput) (domain.ProcessDetails, error) {
		in, ok := input.(MaintenanceDetailsInput)
		if !ok {
			return nil, fmt.Errorf("unexpected details input type %T for maintenance", input)
		}
		return domain.NewMaintenanceDetails(in.Category, in.MaintenanceType, in.BlockRoom, in.EstimatedCostCOP), nil
	})

	reg.Register(domain.ProcessTypeRoomDamage, true, func(input DetailsInput) (domain.ProcessDetails, error) {
		in, ok := input.(RoomDamageDetailsInput)
		if !ok {
			return nil, fmt.Errorf("unexpected details input type %T for room_damage", input)
		}
		return domain.NewRoomDamageDetails(in.AffectedElement, in.Severity, in.CreateMaintenanceOrder, in.EstimatedCostCOP), nil
	})

	reg.Register(domain.ProcessTypeLaundryDamage, false, func(input DetailsInput) (domain.ProcessDetails, error) {
		in, ok := input.(LaundryDamageDetailsInput)
		if !ok {
			return nil, fmt.Errorf("unexpected details input type %T for laundry_damage", input)
		}
		return domain.NewLaundryDamageDetails(
			in.EquipmentOrArea,
			in.AffectedItems,
			in.Quantity,
			in.Cause,
			in.StageWhereOccurred,
			in.OperatingCostCOP,
		), nil
	})

	return reg
}
