package postgres

import (
	"context"
	"fmt"

	"nexora-api-rest/internal/operations/domain"
)

// DetailsPersisterFunc persists a concrete ProcessDetails row (and child rows) within an active DBTX.
type DetailsPersisterFunc func(
	ctx context.Context,
	db DBTX,
	processID domain.UUID,
	details domain.ProcessDetails,
) error

// DetailsPersisterRegistry maps each ProcessType to its class-table-inheritance SQL persister (OCP).
type DetailsPersisterRegistry struct {
	persisters map[domain.ProcessType]DetailsPersisterFunc
}

// NewDetailsPersisterRegistry creates an empty DetailsPersisterRegistry.
func NewDetailsPersisterRegistry() *DetailsPersisterRegistry {
	return &DetailsPersisterRegistry{
		persisters: make(map[domain.ProcessType]DetailsPersisterFunc),
	}
}

// Register binds a ProcessType to its SQL detail persister function.
func (r *DetailsPersisterRegistry) Register(processType domain.ProcessType, fn DetailsPersisterFunc) {
	r.persisters[processType] = fn
}

// Lookup retrieves the SQL detail persister registered for processType.
func (r *DetailsPersisterRegistry) Lookup(processType domain.ProcessType) (DetailsPersisterFunc, bool) {
	if r == nil {
		return nil, false
	}
	fn, ok := r.persisters[processType]
	return fn, ok
}

// NewDefaultDetailsPersisterRegistry creates a registry with SQL persisters for all five process types.
func NewDefaultDetailsPersisterRegistry() *DetailsPersisterRegistry {
	reg := NewDetailsPersisterRegistry()

	reg.Register(domain.ProcessTypeCleaning, persistCleaningDetails)
	reg.Register(domain.ProcessTypeLaundry, persistLaundryDetails)
	reg.Register(domain.ProcessTypeMaintenance, persistMaintenanceDetails)
	reg.Register(domain.ProcessTypeRoomDamage, persistRoomDamageDetails)
	reg.Register(domain.ProcessTypeLaundryDamage, persistLaundryDamageDetails)

	return reg
}

func persistCleaningDetails(
	ctx context.Context,
	db DBTX,
	processID domain.UUID,
	details domain.ProcessDetails,
) error {
	d, ok := details.(domain.CleaningDetails)
	if !ok {
		return fmt.Errorf("expected domain.CleaningDetails, got %T", details)
	}

	_, err := db.Exec(
		ctx,
		`INSERT INTO cleaning_details (process_id, cleaning_type) VALUES ($1, $2)`,
		processID.String(),
		string(d.CleaningType),
	)
	if err != nil {
		return fmt.Errorf("insert cleaning_details: %w", err)
	}

	for _, item := range d.Checklist {
		_, err := db.Exec(
			ctx,
			`INSERT INTO cleaning_checklist_items (process_id, item, checked) VALUES ($1, $2, $3)`,
			processID.String(),
			string(item.Item),
			item.Checked,
		)
		if err != nil {
			return fmt.Errorf("insert cleaning_checklist_items (%s): %w", item.Item, err)
		}
	}

	return nil
}

func persistLaundryDetails(
	ctx context.Context,
	db DBTX,
	processID domain.UUID,
	details domain.ProcessDetails,
) error {
	d, ok := details.(domain.LaundryDetails)
	if !ok {
		return fmt.Errorf("expected domain.LaundryDetails, got %T", details)
	}

	_, err := db.Exec(
		ctx,
		`INSERT INTO laundry_details (process_id, laundry_type, origin_room_id) VALUES ($1, $2, $3)`,
		processID.String(),
		string(d.LaundryType),
		d.OriginRoomID.String(),
	)
	if err != nil {
		return fmt.Errorf("insert laundry_details: %w", err)
	}

	return nil
}

func persistMaintenanceDetails(
	ctx context.Context,
	db DBTX,
	processID domain.UUID,
	details domain.ProcessDetails,
) error {
	d, ok := details.(domain.MaintenanceDetails)
	if !ok {
		return fmt.Errorf("expected domain.MaintenanceDetails, got %T", details)
	}

	_, err := db.Exec(
		ctx,
		`INSERT INTO maintenance_details (process_id, category, maintenance_type, block_room, estimated_cost_cop)
		 VALUES ($1, $2, $3, $4, $5)`,
		processID.String(),
		string(d.Category),
		string(d.MaintenanceType),
		d.BlockRoom,
		d.EstimatedCostCOP.Int64(),
	)
	if err != nil {
		return fmt.Errorf("insert maintenance_details: %w", err)
	}

	return nil
}

func persistRoomDamageDetails(
	ctx context.Context,
	db DBTX,
	processID domain.UUID,
	details domain.ProcessDetails,
) error {
	d, ok := details.(domain.RoomDamageDetails)
	if !ok {
		return fmt.Errorf("expected domain.RoomDamageDetails, got %T", details)
	}

	_, err := db.Exec(
		ctx,
		`INSERT INTO room_damage_details (process_id, affected_element, severity, create_maintenance_order, estimated_cost_cop)
		 VALUES ($1, $2, $3, $4, $5)`,
		processID.String(),
		string(d.AffectedElement),
		string(d.Severity),
		d.CreateMaintenanceOrder,
		d.EstimatedCostCOP.Int64(),
	)
	if err != nil {
		return fmt.Errorf("insert room_damage_details: %w", err)
	}

	return nil
}

func persistLaundryDamageDetails(
	ctx context.Context,
	db DBTX,
	processID domain.UUID,
	details domain.ProcessDetails,
) error {
	d, ok := details.(domain.LaundryDamageDetails)
	if !ok {
		return fmt.Errorf("expected domain.LaundryDamageDetails, got %T", details)
	}

	_, err := db.Exec(
		ctx,
		`INSERT INTO laundry_damage_details (
			process_id, equipment_or_area, affected_items, quantity, cause, stage_where_occurred, operating_cost_cop
		) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		processID.String(),
		string(d.EquipmentOrArea),
		d.AffectedItems,
		d.Quantity,
		string(d.Cause),
		string(d.StageWhereOccurred),
		d.OperatingCostCOP.Int64(),
	)
	if err != nil {
		return fmt.Errorf("insert laundry_damage_details: %w", err)
	}

	return nil
}
