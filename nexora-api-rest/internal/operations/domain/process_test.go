package domain_test

import (
	"strings"
	"testing"
	"time"

	"nexora-api-rest/internal/operations/domain"
)

func intPtr(v int) *int       { return &v }
func int64Ptr(v int64) *int64 { return &v }
func boolPtr(v bool) *bool    { return &v }
func strPtr(v string) *string { return &v }

const (
	validRoomUUID        = "3f1b7c0e-6a1c-4c3e-9d7a-0a8f1f6d2b11"
	validResponsibleUUID = "9a2e5d44-1b7f-4e0a-8c55-2f4f7a3c9e10"
	validHexRoomID       = "2a45ac749faa2848"
)

func TestCleaningDetails_Validate(t *testing.T) {
	tests := []struct {
		name       string
		details    domain.CleaningDetails
		wantFields []string
	}{
		{
			name: "valid checkout cleaning details",
			details: domain.NewCleaningDetails("checkout", []domain.CleaningChecklistItem{
				domain.NewCleaningChecklistItem("bed", boolPtr(true)),
				domain.NewCleaningChecklistItem("bathroom", boolPtr(false)),
			}),
			wantFields: nil,
		},
		{
			name:       "missing cleaning_type and empty checklist",
			details:    domain.NewCleaningDetails("", nil),
			wantFields: []string{"details.cleaning_type", "details.checklist"},
		},
		{
			name: "invalid cleaning_type, invalid item, duplicate item, and missing checked",
			details: domain.NewCleaningDetails("express", []domain.CleaningChecklistItem{
				domain.NewCleaningChecklistItem("bed", boolPtr(true)),
				domain.NewCleaningChecklistItem("bed", nil),
				domain.NewCleaningChecklistItem("pool", boolPtr(false)),
			}),
			wantFields: []string{
				"details.cleaning_type",
				"details.checklist[1].item",
				"details.checklist[1].checked",
				"details.checklist[2].item",
			},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.details.Validate()
			assertValidationFields(t, err, tc.wantFields)
		})
	}
}

func TestLaundryDetails_Validate(t *testing.T) {
	tests := []struct {
		name       string
		details    domain.LaundryDetails
		wantFields []string
	}{
		{
			name:       "valid laundry details with UUID",
			details:    domain.NewLaundryDetails("sheets", validRoomUUID),
			wantFields: nil,
		},
		{
			name:       "valid laundry details with 16-char hex ID",
			details:    domain.NewLaundryDetails("washing", validHexRoomID),
			wantFields: nil,
		},
		{
			name:       "missing laundry_type and origin_room_id",
			details:    domain.NewLaundryDetails("", ""),
			wantFields: []string{"details.laundry_type", "details.origin_room_id"},
		},
		{
			name:       "invalid laundry_type and malformed origin_room_id",
			details:    domain.NewLaundryDetails("bleaching", "invalid-room-id"),
			wantFields: []string{"details.laundry_type", "details.origin_room_id"},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.details.Validate()
			assertValidationFields(t, err, tc.wantFields)
		})
	}
}

func TestMaintenanceDetails_ValidateAndEvents(t *testing.T) {
	tests := []struct {
		name       string
		details    domain.MaintenanceDetails
		wantFields []string
		wantEvents int
	}{
		{
			name:       "valid maintenance with block_room true emits RoomBlockRequested",
			details:    domain.NewMaintenanceDetails("plumbing", "corrective", boolPtr(true), int64Ptr(125000)),
			wantFields: nil,
			wantEvents: 1,
		},
		{
			name:       "valid maintenance with block_room false emits no event",
			details:    domain.NewMaintenanceDetails("electrical", "preventive", boolPtr(false), int64Ptr(0)),
			wantFields: nil,
			wantEvents: 0,
		},
		{
			name:       "invalid enums, missing block_room, and negative cost",
			details:    domain.NewMaintenanceDetails("roofing", "urgent", nil, int64Ptr(-500)),
			wantFields: []string{"details.category", "details.maintenance_type", "details.block_room", "details.estimated_cost_cop"},
		},
	}

	roomID := domain.EntityID(validRoomUUID)
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.details.Validate()
			assertValidationFields(t, err, tc.wantFields)
			if len(tc.wantFields) == 0 {
				evs := tc.details.Events(&roomID)
				if len(evs) != tc.wantEvents {
					t.Fatalf("expected %d events, got %d", tc.wantEvents, len(evs))
				}
			}
		})
	}
}

func TestRoomDamageDetails_ValidateAndEvents(t *testing.T) {
	tests := []struct {
		name       string
		details    domain.RoomDamageDetails
		wantFields []string
		wantEvents int
	}{
		{
			name:       "valid room_damage with create_maintenance_order true emits MaintenanceOrderRequested",
			details:    domain.NewRoomDamageDetails("television", "severe", boolPtr(true), int64Ptr(950000)),
			wantFields: nil,
			wantEvents: 1,
		},
		{
			name:       "valid room_damage with create_maintenance_order false emits no event",
			details:    domain.NewRoomDamageDetails("faucet", "minor", boolPtr(false), int64Ptr(20000)),
			wantFields: nil,
			wantEvents: 0,
		},
		{
			name:       "invalid enums, missing create_maintenance_order, and negative cost",
			details:    domain.NewRoomDamageDetails("window", "critical", nil, int64Ptr(-1)),
			wantFields: []string{"details.affected_element", "details.severity", "details.create_maintenance_order", "details.estimated_cost_cop"},
		},
	}

	roomID := domain.EntityID(validRoomUUID)
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.details.Validate()
			assertValidationFields(t, err, tc.wantFields)
			if len(tc.wantFields) == 0 {
				evs := tc.details.Events(&roomID)
				if len(evs) != tc.wantEvents {
					t.Fatalf("expected %d events, got %d", tc.wantEvents, len(evs))
				}
			}
		})
	}
}

func TestLaundryDamageDetails_Validate(t *testing.T) {
	tests := []struct {
		name       string
		details    domain.LaundryDamageDetails
		wantFields []string
	}{
		{
			name: "valid laundry_damage details",
			details: domain.NewLaundryDamageDetails(
				"dryer_2",
				"King size sheets",
				intPtr(4),
				"tear",
				"drying",
				int64Ptr(180000),
			),
			wantFields: nil,
		},
		{
			name: "all laundry_damage rules violated simultaneously",
			details: domain.NewLaundryDamageDetails(
				"washer_99",
				strings.Repeat("x", 301),
				intPtr(0),
				"fire",
				"folding",
				int64Ptr(-10),
			),
			wantFields: []string{
				"details.equipment_or_area",
				"details.affected_items",
				"details.quantity",
				"details.cause",
				"details.stage_where_occurred",
				"details.operating_cost_cop",
			},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.details.Validate()
			assertValidationFields(t, err, tc.wantFields)
		})
	}
}

func TestNewOperationalProcess_AggregateInvariantsAndEvents(t *testing.T) {
	fixedTime := time.Date(2026, 12, 7, 20, 0, 0, 0, time.UTC)

	t.Run("room_id required for cleaning, maintenance, room_damage and forbidden for laundry, laundry_damage", func(t *testing.T) {
		// Missing room_id for cleaning -> error on room_id
		_, err := domain.NewOperationalProcess(domain.NewProcessParams{
			ProcessType:      "cleaning",
			RoomID:           nil,
			ResponsibleID:    validResponsibleUUID,
			Priority:         "medium",
			TimeSpentMinutes: intPtr(30),
			Description:      "Checkout cleaning",
			Details: domain.NewCleaningDetails("checkout", []domain.CleaningChecklistItem{
				domain.NewCleaningChecklistItem("bed", boolPtr(true)),
			}),
			CreatedAt: fixedTime,
		})
		assertErrorContainsFields(t, err, []string{"room_id"})

		// Provided room_id for laundry -> forbidden error on room_id
		_, err = domain.NewOperationalProcess(domain.NewProcessParams{
			ProcessType:      "laundry",
			RoomID:           strPtr(validRoomUUID),
			ResponsibleID:    validResponsibleUUID,
			Priority:         "low",
			TimeSpentMinutes: intPtr(45),
			Description:      "Sheet washing batch",
			Details:          domain.NewLaundryDetails("washing", validRoomUUID),
			CreatedAt:        fixedTime,
		})
		assertErrorContainsFields(t, err, []string{"room_id"})

		// Provided room_id for laundry_damage -> forbidden error on room_id
		_, err = domain.NewOperationalProcess(domain.NewProcessParams{
			ProcessType:      "laundry_damage",
			RoomID:           strPtr(validRoomUUID),
			ResponsibleID:    validResponsibleUUID,
			Priority:         "high",
			TimeSpentMinutes: intPtr(10),
			Description:      "Torn towels",
			Details: domain.NewLaundryDamageDetails(
				"washer_1", "Bath towels", intPtr(2), "tear", "washing", int64Ptr(40000),
			),
			CreatedAt: fixedTime,
		})
		assertErrorContainsFields(t, err, []string{"room_id"})
	})

	t.Run("accumulates multiple common and detail errors in a single ValidationError", func(t *testing.T) {
		tooManySteps := make([]string, 31)
		for i := range tooManySteps {
			tooManySteps[i] = "Valid step"
		}
		tooManySteps[0] = "   "

		_, err := domain.NewOperationalProcess(domain.NewProcessParams{
			ProcessType:      "maintenance",
			RoomID:           nil,
			ResponsibleID:    "not-a-uuid",
			Priority:         "urgent",
			TimeSpentMinutes: intPtr(1500),
			Description:      "",
			Steps:            tooManySteps,
			Observations:     strPtr(strings.Repeat("a", 2001)),
			EvidencePhotoURL: strPtr("http://insecure.example.com/photo.jpg"),
			Details:          domain.NewMaintenanceDetails("unknown", "invalid", nil, int64Ptr(-100)),
			CreatedAt:        fixedTime,
		})

		assertErrorContainsFields(t, err, []string{
			"room_id",
			"responsible_id",
			"priority",
			"time_spent_minutes",
			"description",
			"steps",
			"steps[0]",
			"observations",
			"evidence_photo_url",
			"details.category",
			"details.maintenance_type",
			"details.block_room",
			"details.estimated_cost_cop",
		})
	})

	t.Run("maintenance with block_room true records RoomBlockRequested with aggregate context", func(t *testing.T) {
		proc, err := domain.NewOperationalProcess(domain.NewProcessParams{
			ProcessType:      "maintenance",
			RoomID:           strPtr(validRoomUUID),
			ResponsibleID:    validResponsibleUUID,
			Priority:         "high",
			TimeSpentMinutes: intPtr(60),
			Description:      "Replace leaking pipe",
			EvidencePhotoURL: strPtr("https://cdn.example.com/evidence/204.jpg"),
			Details:          domain.NewMaintenanceDetails("plumbing", "corrective", boolPtr(true), int64Ptr(250000)),
			CreatedAt:        fixedTime,
		})
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}

		events := proc.PullEvents()
		if len(events) != 1 {
			t.Fatalf("expected 1 event, got %d", len(events))
		}
		rb, ok := events[0].(domain.RoomBlockRequested)
		if !ok {
			t.Fatalf("expected RoomBlockRequested, got %T", events[0])
		}
		if rb.ProcessID != proc.ID() || rb.RoomID.String() != validRoomUUID || !rb.OccurredAt.Equal(fixedTime) {
			t.Fatalf("unexpected event payload: %+v", rb)
		}
		if secondPull := proc.PullEvents(); len(secondPull) != 0 {
			t.Fatalf("expected PullEvents to clear recorded events, got %d", len(secondPull))
		}
	})

	t.Run("room_damage with create_maintenance_order true records MaintenanceOrderRequested", func(t *testing.T) {
		proc, err := domain.NewOperationalProcess(domain.NewProcessParams{
			ProcessType:      "room_damage",
			RoomID:           strPtr(validRoomUUID),
			ResponsibleID:    validResponsibleUUID,
			Priority:         "medium",
			TimeSpentMinutes: intPtr(20),
			Description:      "Broken AC unit",
			Details:          domain.NewRoomDamageDetails("air_conditioning", "moderate", boolPtr(true), int64Ptr(400000)),
			CreatedAt:        fixedTime,
		})
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}

		events := proc.PullEvents()
		if len(events) != 1 {
			t.Fatalf("expected 1 event, got %d", len(events))
		}
		if _, ok := events[0].(domain.MaintenanceOrderRequested); !ok {
			t.Fatalf("expected MaintenanceOrderRequested, got %T", events[0])
		}
	})

	t.Run("cleaning accepts local loopback http evidence URL and amenities_restocked alias", func(t *testing.T) {
		proc, err := domain.NewOperationalProcess(domain.NewProcessParams{
			ProcessType:      "cleaning",
			RoomID:           strPtr(validRoomUUID),
			ResponsibleID:    validResponsibleUUID,
			Priority:         "medium",
			TimeSpentMinutes: intPtr(25),
			Description:      "Checkout cleaning",
			EvidencePhotoURL: strPtr("http://127.0.0.1:54321/storage/v1/object/public/room_service_nexora/photo.webp"),
			Details: domain.NewCleaningDetails("checkout", []domain.CleaningChecklistItem{
				domain.NewCleaningChecklistItem("bed", boolPtr(true)),
				domain.NewCleaningChecklistItem("amenities_restocked", boolPtr(false)),
			}),
			CreatedAt: fixedTime,
		})
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		cleaningDetails, ok := proc.Details().(domain.CleaningDetails)
		if !ok {
			t.Fatalf("expected CleaningDetails, got %T", proc.Details())
		}
		if cleaningDetails.Checklist[1].Item != domain.ChecklistItemRestockedAmenities {
			t.Fatalf("expected %q, got %q", domain.ChecklistItemRestockedAmenities, cleaningDetails.Checklist[1].Item)
		}
	})
}

func assertValidationFields(t *testing.T, vErr *domain.ValidationError, wantFields []string) {
	t.Helper()
	if len(wantFields) == 0 {
		if vErr.HasErrors() {
			t.Fatalf("expected no validation errors, got %v", vErr)
		}
		return
	}
	if !vErr.HasErrors() {
		t.Fatalf("expected validation errors on %v, got none", wantFields)
	}
	assertErrorContainsFields(t, vErr, wantFields)
}

func assertErrorContainsFields(t *testing.T, err error, wantFields []string) {
	t.Helper()
	if err == nil {
		t.Fatalf("expected ValidationError with fields %v, got nil", wantFields)
	}
	vErr, ok := err.(*domain.ValidationError)
	if !ok {
		t.Fatalf("expected *domain.ValidationError, got %T: %v", err, err)
	}
	gotSet := make(map[string]struct{}, len(vErr.Fields))
	for _, f := range vErr.Fields {
		gotSet[f.Field] = struct{}{}
	}
	for _, want := range wantFields {
		if _, exists := gotSet[want]; !exists {
			t.Errorf("missing expected field error %q in %v", want, vErr.Fields)
		}
	}
}
