package http

import (
	"encoding/json"
	"net/http"

	invdomain "nexora-api-rest/internal/inventory/domain"
)

func decodeJSON(r *http.Request, dst any) error {
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	return dec.Decode(dst)
}

type createLocationRequest struct {
	HeadquartersID    string  `json:"headquarters_id"`
	SubHeadquartersID *string `json:"sub_headquarters_id"`
	BuildingID        *string `json:"building_id"`
	Name              string  `json:"name"`
	Kind              string  `json:"kind"`
	Status            string  `json:"status"`
}

type updateLocationRequest struct {
	SubHeadquartersID *string `json:"sub_headquarters_id"`
	BuildingID        *string `json:"building_id"`
	Name              string  `json:"name"`
	Kind              string  `json:"kind"`
	Status            string  `json:"status"`
}

type createCategoryRequest struct {
	Name     string  `json:"name"`
	ParentID *string `json:"parent_id"`
}

type createUnitRequest struct {
	Code           string `json:"code"`
	Name           string `json:"name"`
	AllowsDecimals bool   `json:"allows_decimals"`
}

type createItemRequest struct {
	SKU          string             `json:"sku"`
	Name         string             `json:"name"`
	CategoryID   string             `json:"category_id"`
	UnitID       string             `json:"unit_id"`
	Kind         string             `json:"kind"`
	Tracking     string             `json:"tracking"`
	MinStock     invdomain.Quantity `json:"min_stock"`
	ReorderPoint invdomain.Quantity `json:"reorder_point"`
}

type updateItemRequest struct {
	Name         string             `json:"name"`
	CategoryID   string             `json:"category_id"`
	UnitID       string             `json:"unit_id"`
	Kind         string             `json:"kind"`
	Tracking     string             `json:"tracking"`
	MinStock     invdomain.Quantity `json:"min_stock"`
	ReorderPoint invdomain.Quantity `json:"reorder_point"`
	IsActive     *bool              `json:"is_active"`
}

type createSupplierRequest struct {
	Name   string `json:"name"`
	TaxID  string `json:"tax_id"`
	Phone  string `json:"phone"`
	Email  string `json:"email"`
	Status string `json:"status"`
}

type referenceDTO struct {
	Type   string `json:"type"`
	ID     string `json:"id"`
	Number string `json:"number"`
}

type receiptLineDTO struct {
	ItemID   string             `json:"item_id"`
	Quantity invdomain.Quantity `json:"quantity"`
	UnitCost int64              `json:"unit_cost"`
	LotCode  *string            `json:"lot_code"`
	Notes    string             `json:"notes"`
}

type postReceiptRequest struct {
	LocationID string           `json:"location_id"`
	SupplierID *string          `json:"supplier_id"`
	ReasonCode string           `json:"reason_code"`
	Reference  *referenceDTO    `json:"reference"`
	Notes      string           `json:"notes"`
	Lines      []receiptLineDTO `json:"lines"`
}

type issueLineDTO struct {
	ItemID   string             `json:"item_id"`
	Quantity invdomain.Quantity `json:"quantity"`
	Notes    string             `json:"notes"`
}

type postIssueRequest struct {
	LocationID string         `json:"location_id"`
	ReasonCode string         `json:"reason_code"`
	Reference  *referenceDTO  `json:"reference"`
	Notes      string         `json:"notes"`
	Lines      []issueLineDTO `json:"lines"`
}

type createTransferRequest struct {
	FromLocationID string         `json:"from_location_id"`
	ToLocationID   string         `json:"to_location_id"`
	ReasonCode     string         `json:"reason_code"`
	Notes          string         `json:"notes"`
	Lines          []issueLineDTO `json:"lines"`
}

type receiveTransferLineDTO struct {
	ItemID           string             `json:"item_id"`
	ReceivedQuantity invdomain.Quantity `json:"received_quantity"`
}

type receiveTransferRequest struct {
	Notes string                   `json:"notes"`
	Lines []receiveTransferLineDTO `json:"lines"`
}

type adjustmentLineDTO struct {
	ItemID    string                      `json:"item_id"`
	Direction invdomain.MovementDirection `json:"direction"`
	Quantity  invdomain.Quantity          `json:"quantity"`
	UnitCost  int64                       `json:"unit_cost"`
	Notes     string                      `json:"notes"`
}

type createAdjustmentRequest struct {
	LocationID string              `json:"location_id"`
	ReasonCode string              `json:"reason_code"`
	Reference  *referenceDTO       `json:"reference"`
	Notes      string              `json:"notes"`
	Lines      []adjustmentLineDTO `json:"lines"`
}

type voidDocumentRequest struct {
	Reason string `json:"reason"`
}

type createCountRequest struct {
	LocationID string `json:"location_id"`
	Blind      bool   `json:"blind"`
}

type countLineDTO struct {
	ItemID  string             `json:"item_id"`
	Counted invdomain.Quantity `json:"counted"`
}

type setCountLinesRequest struct {
	Lines []countLineDTO `json:"lines"`
}
