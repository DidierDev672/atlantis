package domain

import "strings"

// ProcessType identifies one of the supported hotel operational process categories.
type ProcessType string

const (
	ProcessTypeCleaning      ProcessType = "cleaning"
	ProcessTypeLaundry       ProcessType = "laundry"
	ProcessTypeMaintenance   ProcessType = "maintenance"
	ProcessTypeRoomDamage    ProcessType = "room_damage"
	ProcessTypeLaundryDamage ProcessType = "laundry_damage"
)

// ParseProcessType validates and normalizes a raw process_type string.
func ParseProcessType(raw string) (ProcessType, *FieldError) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", &FieldError{
			Field:   "process_type",
			Code:    "required",
			Message: "process_type is required",
		}
	}
	pt := ProcessType(trimmed)
	if !pt.IsValid() {
		return "", &FieldError{
			Field:   "process_type",
			Code:    "invalid_enum",
			Message: "process_type must be one of: cleaning, laundry, maintenance, room_damage, laundry_damage",
		}
	}
	return pt, nil
}

// IsValid reports whether the ProcessType belongs to the closed domain enum.
func (p ProcessType) IsValid() bool {
	switch p {
	case ProcessTypeCleaning,
		ProcessTypeLaundry,
		ProcessTypeMaintenance,
		ProcessTypeRoomDamage,
		ProcessTypeLaundryDamage:
		return true
	default:
		return false
	}
}

// String returns the string value of the ProcessType.
func (p ProcessType) String() string {
	return string(p)
}
