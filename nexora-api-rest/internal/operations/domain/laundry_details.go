package domain

import "strings"

// LaundryType enumerates the supported laundry stages or item categories.
type LaundryType string

const (
	LaundryTypeSheets    LaundryType = "sheets"
	LaundryTypeWashing   LaundryType = "washing"
	LaundryTypeDrying    LaundryType = "drying"
	LaundryTypeIroning   LaundryType = "ironing"
	LaundryTypeDelivered LaundryType = "delivered"
)

// IsValid reports whether the LaundryType belongs to the closed enum.
func (t LaundryType) IsValid() bool {
	switch t {
	case LaundryTypeSheets,
		LaundryTypeWashing,
		LaundryTypeDrying,
		LaundryTypeIroning,
		LaundryTypeDelivered:
		return true
	default:
		return false
	}
}

// LaundryDetails holds the detail attributes specific to a laundry process.
type LaundryDetails struct {
	LaundryType     LaundryType
	OriginRoomID    EntityID
	rawOriginRoomID string
	hasRawOrigin    bool
}

// NewLaundryDetails constructs LaundryDetails from raw inputs prior to domain validation.
func NewLaundryDetails(rawLaundryType, rawOriginRoomID string) LaundryDetails {
	trimmedOrigin := strings.TrimSpace(rawOriginRoomID)
	parsedID, _ := ParseEntityID(trimmedOrigin)
	return LaundryDetails{
		LaundryType:     LaundryType(strings.TrimSpace(rawLaundryType)),
		OriginRoomID:    parsedID,
		rawOriginRoomID: trimmedOrigin,
		hasRawOrigin:    true,
	}
}

func (d LaundryDetails) Kind() ProcessType                { return ProcessTypeLaundry }
func (d LaundryDetails) RequiresRoomID() bool             { return false }
func (d LaundryDetails) Events(_ *EntityID) []DomainEvent { return nil }

// ReferencedRoomIDs returns the origin_room_id reference to be verified by the application layer.
func (d LaundryDetails) ReferencedRoomIDs() []ReferencedRoom {
	if d.OriginRoomID == "" {
		return nil
	}
	return []ReferencedRoom{
		{
			Field: "details.origin_room_id",
			ID:    d.OriginRoomID,
		},
	}
}

// Validate checks all laundry detail invariants, accumulating errors prefixed with "details.".
func (d LaundryDetails) Validate() *ValidationError {
	errs := NewValidationError()

	lt := LaundryType(strings.TrimSpace(string(d.LaundryType)))
	switch {
	case lt == "":
		errs.Add("details.laundry_type", "required", "laundry_type is required")
	case !lt.IsValid():
		errs.Add("details.laundry_type", "invalid_enum", "laundry_type must be one of: sheets, washing, drying, ironing, delivered")
	}

	rawOrigin := d.rawOriginRoomID
	if !d.hasRawOrigin {
		rawOrigin = strings.TrimSpace(string(d.OriginRoomID))
	}
	switch {
	case rawOrigin == "":
		errs.Add("details.origin_room_id", "required", "origin_room_id is required")
	default:
		if _, ok := ParseEntityID(rawOrigin); !ok {
			errs.Add("details.origin_room_id", "invalid_format", "origin_room_id must be a valid UUID or identifier")
		}
	}

	return errs
}
