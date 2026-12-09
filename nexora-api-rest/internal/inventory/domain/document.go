package domain

import (
	"fmt"
	"strings"
	"time"
)

type DocumentType string

const (
	DocumentTypeReceipt    DocumentType = "receipt"
	DocumentTypeIssue      DocumentType = "issue"
	DocumentTypeTransfer   DocumentType = "transfer"
	DocumentTypeAdjustment DocumentType = "adjustment"
	DocumentTypeCount      DocumentType = "count"
	DocumentTypeReturn     DocumentType = "return"
)

type DocumentStatus string

const (
	DocumentStatusDraft     DocumentStatus = "draft"
	DocumentStatusPosted    DocumentStatus = "posted"
	DocumentStatusInTransit DocumentStatus = "in_transit"
	DocumentStatusReceived  DocumentStatus = "received"
	DocumentStatusVoided    DocumentStatus = "voided"
	DocumentStatusCanceled  DocumentStatus = "canceled"
)

type MovementDirection string

const (
	MovementIn  MovementDirection = "in"
	MovementOut MovementDirection = "out"
)

type DocumentLine struct {
	ID               string    `json:"id"`
	DocumentID       string    `json:"document_id"`
	LineNo           int       `json:"line_no"`
	ItemID           string    `json:"item_id"`
	Quantity         Quantity  `json:"quantity"`
	ReceivedQuantity *Quantity `json:"received_quantity,omitempty"`
	Discrepancy      Quantity  `json:"discrepancy"`
	UnitCost         int64     `json:"unit_cost"`
	TotalCost        int64     `json:"total_cost"`
	LotCode          *string   `json:"lot_code,omitempty"`
	Notes            string    `json:"notes,omitempty"`
}

type Document struct {
	ID               string         `json:"id"`
	Number           string         `json:"number"`
	Type             DocumentType   `json:"type"`
	Status           DocumentStatus `json:"status"`
	SupplierID       *string        `json:"supplier_id,omitempty"`
	FromLocationID   *string        `json:"from_location_id,omitempty"`
	ToLocationID     *string        `json:"to_location_id,omitempty"`
	ReasonCode       string         `json:"reason_code"`
	ReferenceType    *string        `json:"reference_type,omitempty"`
	ReferenceID      *string        `json:"reference_id,omitempty"`
	ReferenceNumber  *string        `json:"reference_number,omitempty"`
	Notes            string         `json:"notes,omitempty"`
	IdempotencyKey   *string        `json:"idempotency_key,omitempty"`
	RequiresApproval bool           `json:"requires_approval"`
	VoidedDocumentID *string        `json:"voided_document_id,omitempty"`
	CreatedBy        string         `json:"created_by"`
	ApprovedBy       *string        `json:"approved_by,omitempty"`
	PostedBy         *string        `json:"posted_by,omitempty"`
	PostedAt         *time.Time     `json:"posted_at,omitempty"`
	Lines            []DocumentLine `json:"lines"`
	CreatedAt        time.Time      `json:"created_at"`
	UpdatedAt        time.Time      `json:"updated_at"`
}

// ValidateQuantityRule enforces positivity and unit decimal precision rules.
func ValidateQuantityRule(qty Quantity, allowsDecimals bool, field string) error {
	if qty <= 0 {
		return NewInvalidQuantityError(fmt.Sprintf("%s quantity must be greater than zero", field))
	}
	if !allowsDecimals && qty.HasFractionalPart() {
		return NewInvalidQuantityError(fmt.Sprintf("%s unit does not allow decimal quantities", field))
	}
	return nil
}

// RequiresApprovalForIssue returns true when a write-off reason exceeds the single-document threshold.
func RequiresApprovalForIssue(reasonCode string, totalCost int64, thresholdCOP int64) bool {
	switch strings.TrimSpace(strings.ToLower(reasonCode)) {
	case "damage", "loss", "expired":
		return thresholdCOP <= 0 || totalCost >= thresholdCOP
	default:
		return false
	}
}

type StockMovement struct {
	ID           string            `json:"id"`
	DocumentID   string            `json:"document_id"`
	ItemID       string            `json:"item_id"`
	LocationID   string            `json:"location_id"`
	Direction    MovementDirection `json:"direction"`
	Quantity     Quantity          `json:"quantity"`
	UnitCost     int64             `json:"unit_cost"`
	TotalCost    int64             `json:"total_cost"`
	BalanceAfter Quantity          `json:"balance_after"`
	LotID        *string           `json:"lot_id,omitempty"`
	OccurredAt   time.Time         `json:"occurred_at"`
	CreatedBy    string            `json:"created_by"`
}

type BalanceKey struct {
	ItemID     string
	LocationID string
}

type StockBalance struct {
	ItemID       string    `json:"item_id"`
	ItemSKU      string    `json:"item_sku,omitempty"`
	ItemName     string    `json:"item_name,omitempty"`
	UnitCode     string    `json:"unit_code,omitempty"`
	CategoryID   string    `json:"category_id,omitempty"`
	LocationID   string    `json:"location_id"`
	LocationName string    `json:"location_name,omitempty"`
	Quantity     Quantity  `json:"quantity"`
	Reserved     Quantity  `json:"reserved"`
	MinStock     Quantity  `json:"min_stock,omitempty"`
	ReorderPoint Quantity  `json:"reorder_point,omitempty"`
	AvgCost      int64     `json:"avg_cost"`
	TotalValue   int64     `json:"total_value"`
	Version      int       `json:"version"`
	StockStatus  string    `json:"stock_status,omitempty"`
	UpdatedAt    time.Time `json:"updated_at"`
}

// ComputeStockStatus returns "out_of_stock", "low", or "normal".
func ComputeStockStatus(qty, reorderPoint Quantity) string {
	if qty <= 0 {
		return "out_of_stock"
	}
	if reorderPoint > 0 && qty <= reorderPoint {
		return "low"
	}
	return "normal"
}

type StockCountStatus string

const (
	StockCountOpen     StockCountStatus = "open"
	StockCountClosed   StockCountStatus = "closed"
	StockCountApproved StockCountStatus = "approved"
)

type StockCountLine struct {
	CountID    string   `json:"count_id"`
	ItemID     string   `json:"item_id"`
	ItemSKU    string   `json:"item_sku,omitempty"`
	ItemName   string   `json:"item_name,omitempty"`
	Expected   Quantity `json:"expected"`
	Counted    Quantity `json:"counted"`
	Difference Quantity `json:"difference"`
}

type StockCount struct {
	ID                   string           `json:"id"`
	LocationID           string           `json:"location_id"`
	Status               StockCountStatus `json:"status"`
	Blind                bool             `json:"blind"`
	CountedBy            string           `json:"counted_by"`
	ApprovedBy           *string          `json:"approved_by,omitempty"`
	AdjustmentDocumentID *string          `json:"adjustment_document_id,omitempty"`
	Lines                []StockCountLine `json:"lines"`
	CreatedAt            time.Time        `json:"created_at"`
	ClosedAt             *time.Time       `json:"closed_at,omitempty"`
}

type OutboxEvent struct {
	ID             string         `json:"id"`
	EventType      string         `json:"event_type"`
	AggregateID    string         `json:"aggregate_id"`
	Payload        map[string]any `json:"payload"`
	IdempotencyKey *string        `json:"idempotency_key,omitempty"`
	Status         string         `json:"status"`
	CreatedAt      time.Time      `json:"created_at"`
}
