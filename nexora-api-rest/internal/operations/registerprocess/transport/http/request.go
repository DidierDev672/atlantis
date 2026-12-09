package http

import "encoding/json"

// RegisterProcessRequest is the top-level JSON payload for POST /api/v1/operational-processes.
type RegisterProcessRequest struct {
	ProcessType      string          `json:"process_type"`
	RoomID           *string         `json:"room_id"`
	ResponsibleID    string          `json:"responsible_id"`
	Priority         string          `json:"priority"`
	TimeSpentMinutes *int            `json:"time_spent_minutes"`
	Description      string          `json:"description"`
	Steps            []string        `json:"steps"`
	Observations     *string         `json:"observations"`
	EvidencePhotoURL *string         `json:"evidence_photo_url"`
	Details          json.RawMessage `json:"details"`
}

type cleaningChecklistItemDTO struct {
	Item    string `json:"item"`
	Checked *bool  `json:"checked"`
}

type cleaningDetailsDTO struct {
	CleaningType string                     `json:"cleaning_type"`
	Checklist    []cleaningChecklistItemDTO `json:"checklist"`
}

type laundryDetailsDTO struct {
	LaundryType  string `json:"laundry_type"`
	OriginRoomID string `json:"origin_room_id"`
}

type maintenanceDetailsDTO struct {
	Category         string `json:"category"`
	MaintenanceType  string `json:"maintenance_type"`
	BlockRoom        *bool  `json:"block_room"`
	EstimatedCostCOP *int64 `json:"estimated_cost_cop"`
}

type roomDamageDetailsDTO struct {
	AffectedElement        string `json:"affected_element"`
	Severity               string `json:"severity"`
	CreateMaintenanceOrder *bool  `json:"create_maintenance_order"`
	EstimatedCostCOP       *int64 `json:"estimated_cost_cop"`
}

type laundryDamageDetailsDTO struct {
	EquipmentOrArea    string `json:"equipment_or_area"`
	AffectedItems      string `json:"affected_items"`
	Quantity           *int   `json:"quantity"`
	Cause              string `json:"cause"`
	StageWhereOccurred string `json:"stage_where_occurred"`
	OperatingCostCOP   *int64 `json:"operating_cost_cop"`
}
