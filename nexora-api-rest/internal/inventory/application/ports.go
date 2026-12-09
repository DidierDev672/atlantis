package application

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"time"

	invdomain "nexora-api-rest/internal/inventory/domain"
)

// TxRunner runs a unit of work inside a single atomic transaction.
type TxRunner interface {
	WithinTx(ctx context.Context, fn func(txCtx context.Context) error) error
}

// IDGenerator produces opaque unique identifiers for inventory entities.
type IDGenerator interface {
	NewID(prefix string) string
}

// CryptoIDGenerator generates random hex IDs with a readable entity prefix.
type CryptoIDGenerator struct{}

func (CryptoIDGenerator) NewID(prefix string) string {
	var b [6]byte
	if _, err := rand.Read(b[:]); err != nil {
		return prefix + "-" + time.Now().UTC().Format("20060102150405")
	}
	return prefix + "-" + hex.EncodeToString(b[:])
}

// Clock provides the current UTC timestamp.
type Clock interface {
	Now() time.Time
}

// SystemClock returns time.Now().UTC().
type SystemClock struct{}

func (SystemClock) Now() time.Time { return time.Now().UTC() }

// CatalogStore manages inventory master catalogs and hierarchy validations.
type CatalogStore interface {
	CreateLocation(ctx context.Context, loc invdomain.StorageLocation) (invdomain.StorageLocation, error)
	UpdateLocation(ctx context.Context, loc invdomain.StorageLocation) (invdomain.StorageLocation, error)
	GetLocation(ctx context.Context, id string) (invdomain.StorageLocation, error)
	ListLocations(ctx context.Context, headquarterID string) ([]invdomain.StorageLocation, error)
	ValidateLocationHierarchy(ctx context.Context, headquartersID string, subHeadquartersID, buildingID *string) error

	CreateCategory(ctx context.Context, cat invdomain.ItemCategory) (invdomain.ItemCategory, error)
	ListCategories(ctx context.Context) ([]invdomain.ItemCategory, error)

	CreateUnit(ctx context.Context, u invdomain.UnitOfMeasure) (invdomain.UnitOfMeasure, error)
	GetUnit(ctx context.Context, id string) (invdomain.UnitOfMeasure, error)
	ListUnits(ctx context.Context) ([]invdomain.UnitOfMeasure, error)

	CreateItem(ctx context.Context, item invdomain.Item) (invdomain.Item, error)
	UpdateItem(ctx context.Context, item invdomain.Item) (invdomain.Item, error)
	GetItem(ctx context.Context, id string) (invdomain.Item, error)
	ListItems(ctx context.Context) ([]invdomain.Item, error)

	CreateSupplier(ctx context.Context, s invdomain.Supplier) (invdomain.Supplier, error)
	GetSupplier(ctx context.Context, id string) (invdomain.Supplier, error)
	ListSuppliers(ctx context.Context) ([]invdomain.Supplier, error)
}

// DocumentStore manages documents, ordered balance locking, movements, counts, and outbox.
type DocumentStore interface {
	FindByIdempotencyKey(ctx context.Context, key string) (invdomain.Document, bool, error)
	GetDocument(ctx context.Context, id string) (invdomain.Document, error)
	ListDocuments(ctx context.Context, filter DocumentFilter) ([]invdomain.Document, error)
	SaveDocument(ctx context.Context, doc invdomain.Document) error
	UpdateDocumentStatus(ctx context.Context, doc invdomain.Document) error
	UpdateDocumentLinesReceipt(ctx context.Context, docID string, lines []invdomain.DocumentLine) error

	LockBalances(ctx context.Context, keys []invdomain.BalanceKey) (map[invdomain.BalanceKey]invdomain.StockBalance, error)
	UpsertBalance(ctx context.Context, bal invdomain.StockBalance) error
	InsertMovement(ctx context.Context, mov invdomain.StockMovement) error
	ListMovementsByDocument(ctx context.Context, docID string) ([]invdomain.StockMovement, error)

	SaveCount(ctx context.Context, count invdomain.StockCount) error
	GetCount(ctx context.Context, id string) (invdomain.StockCount, error)
	UpsertCountLines(ctx context.Context, countID string, lines []invdomain.StockCountLine) error
	CloseCount(ctx context.Context, count invdomain.StockCount) error

	AppendOutbox(ctx context.Context, event invdomain.OutboxEvent) error
}

// QueryStore serves stock read projections and industrial engineering reports.
type QueryStore interface {
	ListStock(ctx context.Context, filter StockFilter) ([]invdomain.StockBalance, error)
	ListMovements(ctx context.Context, filter MovementFilter) ([]invdomain.StockMovement, error)
	GetKardex(ctx context.Context, filter KardexFilter) ([]invdomain.KardexEntry, error)
	GetLowStock(ctx context.Context, locationID string) ([]invdomain.LowStockAlert, error)
	GetValuation(ctx context.Context, locationID string) (invdomain.ValuationReport, error)
	GetConsumption(ctx context.Context, filter ConsumptionFilter) ([]invdomain.ConsumptionSummaryRow, error)
	FindReconciliationMismatches(ctx context.Context) ([]invdomain.ReconciliationMismatch, error)
}

type DocumentFilter struct {
	Type       string
	Status     string
	LocationID string
	Limit      int
}

type StockFilter struct {
	LocationID string
	ItemID     string
	CategoryID string
	LowOnly    bool
	Query      string
	Page       int
	PageSize   int
}

type MovementFilter struct {
	ItemID     string
	LocationID string
	Type       string
	ReasonCode string
	From       *time.Time
	To         *time.Time
	Cursor     string
	Limit      int
}

type KardexFilter struct {
	ItemID     string
	LocationID string
	From       *time.Time
	To         *time.Time
}

type ConsumptionFilter struct {
	GroupBy string // reason_code | location | item
	From    *time.Time
	To      *time.Time
}
