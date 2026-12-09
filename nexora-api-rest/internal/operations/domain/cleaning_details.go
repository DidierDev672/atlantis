package domain

import (
	"fmt"
	"strings"
)

// CleaningType enumerates the supported cleaning modalities.
type CleaningType string

const (
	CleaningTypeCheckout CleaningType = "checkout"
	CleaningTypeStayover CleaningType = "stayover"
	CleaningTypeDeep     CleaningType = "deep"
)

// IsValid reports whether the CleaningType is valid.
func (t CleaningType) IsValid() bool {
	switch t {
	case CleaningTypeCheckout, CleaningTypeStayover, CleaningTypeDeep:
		return true
	default:
		return false
	}
}

// CleaningChecklistItemType enumerates the allowed room cleaning verification items.
type CleaningChecklistItemType string

const (
	ChecklistItemBed                CleaningChecklistItemType = "bed"
	ChecklistItemBathroom           CleaningChecklistItemType = "bathroom"
	ChecklistItemRestockedAmenities CleaningChecklistItemType = "restocked_amenities"
	ChecklistItemTrashRemoved       CleaningChecklistItemType = "trash_removed"
	ChecklistItemBedLinen           CleaningChecklistItemType = "bed_linen"
	ChecklistItemFloorsAndSurfaces  CleaningChecklistItemType = "floors_and_surfaces"
	ChecklistItemMinibarChecked     CleaningChecklistItemType = "minibar_checked"
)

// IsValid reports whether the checklist item type belongs to the closed enum.
func (i CleaningChecklistItemType) IsValid() bool {
	switch i {
	case ChecklistItemBed,
		ChecklistItemBathroom,
		ChecklistItemRestockedAmenities,
		ChecklistItemTrashRemoved,
		ChecklistItemBedLinen,
		ChecklistItemFloorsAndSurfaces,
		ChecklistItemMinibarChecked:
		return true
	default:
		return false
	}
}

// CleaningChecklistItem represents a single checklist entry and its completion status.
type CleaningChecklistItem struct {
	Item           CleaningChecklistItemType
	Checked        bool
	missingChecked bool
}

// normalizeChecklistItem trims whitespace and maps accepted client aliases to canonical enum values.
func normalizeChecklistItem(raw string) CleaningChecklistItemType {
	trimmed := CleaningChecklistItemType(strings.TrimSpace(raw))
	if trimmed == "amenities_restocked" {
		return ChecklistItemRestockedAmenities
	}
	return trimmed
}

// NewCleaningChecklistItem constructs a checklist item preserving presence tracking for Checked.
func NewCleaningChecklistItem(rawItem string, checked *bool) CleaningChecklistItem {
	entry := CleaningChecklistItem{
		Item:           normalizeChecklistItem(rawItem),
		missingChecked: checked == nil,
	}
	if checked != nil {
		entry.Checked = *checked
	}
	return entry
}

// CleaningDetails holds the detail attributes specific to a room cleaning process.
type CleaningDetails struct {
	CleaningType CleaningType
	Checklist    []CleaningChecklistItem
}

// NewCleaningDetails constructs CleaningDetails from raw inputs prior to domain validation.
func NewCleaningDetails(rawCleaningType string, checklist []CleaningChecklistItem) CleaningDetails {
	copied := make([]CleaningChecklistItem, len(checklist))
	copy(copied, checklist)
	return CleaningDetails{
		CleaningType: CleaningType(strings.TrimSpace(rawCleaningType)),
		Checklist:    copied,
	}
}

func (d CleaningDetails) Kind() ProcessType                   { return ProcessTypeCleaning }
func (d CleaningDetails) RequiresRoomID() bool                { return true }
func (d CleaningDetails) ReferencedRoomIDs() []ReferencedRoom { return nil }
func (d CleaningDetails) Events(_ *EntityID) []DomainEvent    { return nil }

// Validate checks all cleaning detail invariants, accumulating errors prefixed with "details.".
func (d CleaningDetails) Validate() *ValidationError {
	errs := NewValidationError()

	ct := CleaningType(strings.TrimSpace(string(d.CleaningType)))
	switch {
	case ct == "":
		errs.Add("details.cleaning_type", "required", "cleaning_type is required")
	case !ct.IsValid():
		errs.Add("details.cleaning_type", "invalid_enum", "cleaning_type must be one of: checkout, stayover, deep")
	}

	if len(d.Checklist) == 0 {
		errs.Add("details.checklist", "required", "checklist must contain at least 1 item")
		return errs
	}

	seen := make(map[CleaningChecklistItemType]struct{}, len(d.Checklist))
	for idx, entry := range d.Checklist {
		itemField := fmt.Sprintf("details.checklist[%d].item", idx)
		trimmedItem := normalizeChecklistItem(string(entry.Item))

		switch {
		case trimmedItem == "":
			errs.Add(itemField, "required", "checklist item is required")
		case !trimmedItem.IsValid():
			errs.Add(itemField, "invalid_enum", "checklist item must be one of: bed, bathroom, restocked_amenities, trash_removed, bed_linen, floors_and_surfaces, minibar_checked")
		default:
			if _, exists := seen[trimmedItem]; exists {
				errs.Add(itemField, "duplicate_item", fmt.Sprintf("duplicate checklist item %q is not allowed", trimmedItem))
			} else {
				seen[trimmedItem] = struct{}{}
			}
		}

		if entry.missingChecked {
			errs.Add(fmt.Sprintf("details.checklist[%d].checked", idx), "required", "checked is required")
		}
	}

	return errs
}
