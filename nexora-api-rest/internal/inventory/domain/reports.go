package domain

import "time"

type KardexEntry struct {
	MovementID   string            `json:"movement_id"`
	DocumentID   string            `json:"document_id"`
	DocumentNum  string            `json:"document_number"`
	DocumentType DocumentType      `json:"document_type"`
	ReasonCode   string            `json:"reason_code"`
	ItemID       string            `json:"item_id"`
	LocationID   string            `json:"location_id"`
	Direction    MovementDirection `json:"direction"`
	Quantity     Quantity          `json:"quantity"`
	UnitCost     int64             `json:"unit_cost"`
	TotalCost    int64             `json:"total_cost"`
	BalanceAfter Quantity          `json:"balance_after"`
	OccurredAt   time.Time         `json:"occurred_at"`
	CreatedBy    string            `json:"created_by"`
}

type LowStockAlert struct {
	ItemID       string   `json:"item_id"`
	ItemSKU      string   `json:"item_sku"`
	ItemName     string   `json:"item_name"`
	UnitCode     string   `json:"unit_code"`
	LocationID   string   `json:"location_id"`
	LocationName string   `json:"location_name"`
	Quantity     Quantity `json:"quantity"`
	MinStock     Quantity `json:"min_stock"`
	ReorderPoint Quantity `json:"reorder_point"`
	Deficit      Quantity `json:"deficit"`
	AvgCost      int64    `json:"avg_cost"`
}

type ValuationItem struct {
	ItemID       string   `json:"item_id"`
	ItemSKU      string   `json:"item_sku"`
	ItemName     string   `json:"item_name"`
	LocationID   string   `json:"location_id"`
	LocationName string   `json:"location_name"`
	Quantity     Quantity `json:"quantity"`
	AvgCost      int64    `json:"avg_cost"`
	TotalValue   int64    `json:"total_value"`
}

type ValuationReport struct {
	TotalValue int64           `json:"total_value"`
	Lines      []ValuationItem `json:"lines"`
}

type ConsumptionSummaryRow struct {
	GroupKey      string   `json:"group_key"`
	Movements     int      `json:"movements"`
	TotalQuantity Quantity `json:"total_quantity"`
	TotalCost     int64    `json:"total_cost"`
}

type ReconciliationMismatch struct {
	ItemID        string   `json:"item_id"`
	LocationID    string   `json:"location_id"`
	StoredBalance Quantity `json:"stored_balance"`
	LedgerBalance Quantity `json:"ledger_balance"`
}
