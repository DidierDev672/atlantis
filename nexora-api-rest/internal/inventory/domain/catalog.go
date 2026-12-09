package domain

import (
	"strings"
	"time"
)

type LocationKind string

const (
	LocationKindCentral      LocationKind = "central"
	LocationKindKitchen      LocationKind = "kitchen"
	LocationKindHousekeeping LocationKind = "housekeeping"
	LocationKindLaundry      LocationKind = "laundry"
	LocationKindMaintenance  LocationKind = "maintenance"
	LocationKindMinibar      LocationKind = "minibar"
	LocationKindOther        LocationKind = "other"
)

func (k LocationKind) IsValid() bool {
	switch k {
	case LocationKindCentral, LocationKindKitchen, LocationKindHousekeeping,
		LocationKindLaundry, LocationKindMaintenance, LocationKindMinibar, LocationKindOther:
		return true
	default:
		return false
	}
}

type LocationStatus string

const (
	LocationStatusActive   LocationStatus = "active"
	LocationStatusInactive LocationStatus = "inactive"
)

func (s LocationStatus) IsValid() bool {
	return s == LocationStatusActive || s == LocationStatusInactive
}

type StorageLocation struct {
	ID                string         `json:"id"`
	HeadquartersID    string         `json:"headquarters_id"`
	SubHeadquartersID *string        `json:"sub_headquarters_id"`
	BuildingID        *string        `json:"building_id"`
	Name              string         `json:"name"`
	Kind              LocationKind   `json:"kind"`
	Status            LocationStatus `json:"status"`
	CreatedBy         string         `json:"created_by"`
	CreatedAt         time.Time      `json:"created_at"`
	UpdatedAt         time.Time      `json:"updated_at"`
}

func (l StorageLocation) Validate() error {
	if strings.TrimSpace(l.HeadquartersID) == "" {
		return NewValidationProblem("invalid_headquarters_id", "headquarters_id is required")
	}
	if strings.TrimSpace(l.Name) == "" {
		return NewValidationProblem("invalid_location_name", "storage location name is required")
	}
	if !l.Kind.IsValid() {
		return NewValidationProblem("invalid_location_kind", "kind must be one of: central, kitchen, housekeeping, laundry, maintenance, minibar, other")
	}
	if !l.Status.IsValid() {
		return NewValidationProblem("invalid_location_status", "status must be active or inactive")
	}
	return nil
}

type ItemCategory struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	ParentID  *string   `json:"parent_id"`
	CreatedBy string    `json:"created_by"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (c ItemCategory) Validate() error {
	if strings.TrimSpace(c.Name) == "" {
		return NewValidationProblem("invalid_category_name", "category name is required")
	}
	return nil
}

type UnitOfMeasure struct {
	ID             string    `json:"id"`
	Code           string    `json:"code"`
	Name           string    `json:"name"`
	AllowsDecimals bool      `json:"allows_decimals"`
	CreatedBy      string    `json:"created_by"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

func (u UnitOfMeasure) Validate() error {
	if strings.TrimSpace(u.Code) == "" {
		return NewValidationProblem("invalid_unit_code", "unit code is required")
	}
	if strings.TrimSpace(u.Name) == "" {
		return NewValidationProblem("invalid_unit_name", "unit name is required")
	}
	return nil
}

type ItemKind string

const (
	ItemKindConsumable ItemKind = "consumable"
	ItemKindLinen      ItemKind = "linen"
	ItemKindSparePart  ItemKind = "spare_part"
	ItemKindDurable    ItemKind = "durable"
)

func (k ItemKind) IsValid() bool {
	switch k {
	case ItemKindConsumable, ItemKindLinen, ItemKindSparePart, ItemKindDurable:
		return true
	default:
		return false
	}
}

type ItemTracking string

const (
	ItemTrackingNone   ItemTracking = "none"
	ItemTrackingLot    ItemTracking = "lot"
	ItemTrackingSerial ItemTracking = "serial"
)

func (t ItemTracking) IsValid() bool {
	return t == ItemTrackingNone || t == ItemTrackingLot || t == ItemTrackingSerial
}

type Item struct {
	ID           string       `json:"id"`
	SKU          string       `json:"sku"`
	Name         string       `json:"name"`
	CategoryID   string       `json:"category_id"`
	UnitID       string       `json:"unit_id"`
	Kind         ItemKind     `json:"kind"`
	Tracking     ItemTracking `json:"tracking"`
	MinStock     Quantity     `json:"min_stock"`
	ReorderPoint Quantity     `json:"reorder_point"`
	IsActive     bool         `json:"is_active"`
	CreatedBy    string       `json:"created_by"`
	CreatedAt    time.Time    `json:"created_at"`
	UpdatedAt    time.Time    `json:"updated_at"`
}

func (i Item) Validate() error {
	if strings.TrimSpace(i.SKU) == "" {
		return NewValidationProblem("invalid_sku", "sku is required")
	}
	if strings.TrimSpace(i.Name) == "" {
		return NewValidationProblem("invalid_item_name", "item name is required")
	}
	if strings.TrimSpace(i.CategoryID) == "" {
		return NewValidationProblem("invalid_category_id", "category_id is required")
	}
	if strings.TrimSpace(i.UnitID) == "" {
		return NewValidationProblem("invalid_unit_id", "unit_id is required")
	}
	if !i.Kind.IsValid() {
		return NewValidationProblem("invalid_item_kind", "kind must be one of: consumable, linen, spare_part, durable")
	}
	if !i.Tracking.IsValid() {
		return NewValidationProblem("invalid_item_tracking", "tracking must be one of: none, lot, serial")
	}
	if i.MinStock < 0 || i.ReorderPoint < 0 {
		return NewInvalidQuantityError("min_stock and reorder_point must be >= 0")
	}
	return nil
}

type Supplier struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	TaxID     string    `json:"tax_id"`
	Phone     string    `json:"phone"`
	Email     string    `json:"email"`
	Status    string    `json:"status"`
	CreatedBy string    `json:"created_by"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (s Supplier) Validate() error {
	if strings.TrimSpace(s.Name) == "" {
		return NewValidationProblem("invalid_supplier_name", "supplier name is required")
	}
	if s.Status != "active" && s.Status != "inactive" {
		return NewValidationProblem("invalid_supplier_status", "status must be active or inactive")
	}
	return nil
}
