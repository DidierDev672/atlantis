package http_test

import (
	"bytes"
	"context"
	"encoding/json"
	nethttp "net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"nexora-api-rest/internal/inventory/application"
	invdomain "nexora-api-rest/internal/inventory/domain"
	invhttp "nexora-api-rest/internal/inventory/transport/http"
)

type httpFakeStore struct {
	locations map[string]invdomain.StorageLocation
	units     map[string]invdomain.UnitOfMeasure
	items     map[string]invdomain.Item
	suppliers map[string]invdomain.Supplier
	docs      map[string]invdomain.Document
	byIdemp   map[string]string
	balances  map[invdomain.BalanceKey]invdomain.StockBalance
	seq       int
}

func newHTTPFakeStore() *httpFakeStore {
	return &httpFakeStore{
		locations: map[string]invdomain.StorageLocation{
			"loc-1": {ID: "loc-1", HeadquartersID: "hq-1", Name: "Central", Kind: invdomain.LocationKindCentral, Status: invdomain.LocationStatusActive},
		},
		units: map[string]invdomain.UnitOfMeasure{
			"u-1": {ID: "u-1", Code: "UND", Name: "Unidad", AllowsDecimals: false},
		},
		items: map[string]invdomain.Item{
			"itm-1": {ID: "itm-1", SKU: "T-01", Name: "Toalla", CategoryID: "c-1", UnitID: "u-1", Kind: invdomain.ItemKindLinen, Tracking: invdomain.ItemTrackingNone, IsActive: true},
		},
		suppliers: map[string]invdomain.Supplier{"sup-1": {ID: "sup-1", Name: "Textiles", Status: "active"}},
		docs:      make(map[string]invdomain.Document),
		byIdemp:   make(map[string]string),
		balances:  make(map[invdomain.BalanceKey]invdomain.StockBalance),
	}
}

func (f *httpFakeStore) NewID(prefix string) string {
	f.seq++
	return prefix + "-" + string(rune('a'+f.seq))
}
func (f *httpFakeStore) WithinTx(ctx context.Context, fn func(context.Context) error) error {
	return fn(ctx)
}
func (f *httpFakeStore) CreateLocation(_ context.Context, l invdomain.StorageLocation) (invdomain.StorageLocation, error) {
	return l, nil
}
func (f *httpFakeStore) UpdateLocation(_ context.Context, l invdomain.StorageLocation) (invdomain.StorageLocation, error) {
	return l, nil
}
func (f *httpFakeStore) GetLocation(_ context.Context, id string) (invdomain.StorageLocation, error) {
	l, ok := f.locations[id]
	if !ok {
		return invdomain.StorageLocation{}, invdomain.NewNotFoundError("location_not_found", "not found")
	}
	return l, nil
}
func (f *httpFakeStore) ListLocations(_ context.Context, _ string) ([]invdomain.StorageLocation, error) {
	return []invdomain.StorageLocation{f.locations["loc-1"]}, nil
}
func (f *httpFakeStore) ValidateLocationHierarchy(_ context.Context, _ string, _, _ *string) error {
	return nil
}
func (f *httpFakeStore) CreateCategory(_ context.Context, c invdomain.ItemCategory) (invdomain.ItemCategory, error) {
	return c, nil
}
func (f *httpFakeStore) ListCategories(_ context.Context) ([]invdomain.ItemCategory, error) {
	return nil, nil
}
func (f *httpFakeStore) CreateUnit(_ context.Context, u invdomain.UnitOfMeasure) (invdomain.UnitOfMeasure, error) {
	return u, nil
}
func (f *httpFakeStore) GetUnit(_ context.Context, id string) (invdomain.UnitOfMeasure, error) {
	return f.units[id], nil
}
func (f *httpFakeStore) ListUnits(_ context.Context) ([]invdomain.UnitOfMeasure, error) {
	return []invdomain.UnitOfMeasure{f.units["u-1"]}, nil
}
func (f *httpFakeStore) CreateItem(_ context.Context, i invdomain.Item) (invdomain.Item, error) {
	return i, nil
}
func (f *httpFakeStore) UpdateItem(_ context.Context, i invdomain.Item) (invdomain.Item, error) {
	return i, nil
}
func (f *httpFakeStore) GetItem(_ context.Context, id string) (invdomain.Item, error) {
	i, ok := f.items[id]
	if !ok {
		return invdomain.Item{}, invdomain.NewNotFoundError("item_not_found", "not found")
	}
	return i, nil
}
func (f *httpFakeStore) ListItems(_ context.Context) ([]invdomain.Item, error) {
	return []invdomain.Item{f.items["itm-1"]}, nil
}
func (f *httpFakeStore) CreateSupplier(_ context.Context, s invdomain.Supplier) (invdomain.Supplier, error) {
	return s, nil
}
func (f *httpFakeStore) GetSupplier(_ context.Context, id string) (invdomain.Supplier, error) {
	return f.suppliers[id], nil
}
func (f *httpFakeStore) ListSuppliers(_ context.Context) ([]invdomain.Supplier, error) {
	return nil, nil
}
func (f *httpFakeStore) FindByIdempotencyKey(_ context.Context, key string) (invdomain.Document, bool, error) {
	if id, ok := f.byIdemp[key]; ok {
		return f.docs[id], true, nil
	}
	return invdomain.Document{}, false, nil
}
func (f *httpFakeStore) GetDocument(_ context.Context, id string) (invdomain.Document, error) {
	return f.docs[id], nil
}
func (f *httpFakeStore) ListDocuments(_ context.Context, _ application.DocumentFilter) ([]invdomain.Document, error) {
	return nil, nil
}
func (f *httpFakeStore) SaveDocument(_ context.Context, d invdomain.Document) error {
	f.docs[d.ID] = d
	if d.IdempotencyKey != nil {
		f.byIdemp[*d.IdempotencyKey] = d.ID
	}
	return nil
}
func (f *httpFakeStore) UpdateDocumentStatus(_ context.Context, d invdomain.Document) error {
	f.docs[d.ID] = d
	return nil
}
func (f *httpFakeStore) UpdateDocumentLinesReceipt(_ context.Context, _ string, _ []invdomain.DocumentLine) error {
	return nil
}
func (f *httpFakeStore) LockBalances(_ context.Context, keys []invdomain.BalanceKey) (map[invdomain.BalanceKey]invdomain.StockBalance, error) {
	out := make(map[invdomain.BalanceKey]invdomain.StockBalance)
	for _, k := range keys {
		out[k] = f.balances[k]
	}
	return out, nil
}
func (f *httpFakeStore) UpsertBalance(_ context.Context, b invdomain.StockBalance) error {
	f.balances[invdomain.BalanceKey{ItemID: b.ItemID, LocationID: b.LocationID}] = b
	return nil
}
func (f *httpFakeStore) InsertMovement(_ context.Context, _ invdomain.StockMovement) error { return nil }
func (f *httpFakeStore) ListMovementsByDocument(_ context.Context, _ string) ([]invdomain.StockMovement, error) {
	return nil, nil
}
func (f *httpFakeStore) SaveCount(_ context.Context, _ invdomain.StockCount) error  { return nil }
func (f *httpFakeStore) GetCount(_ context.Context, _ string) (invdomain.StockCount, error) {
	return invdomain.StockCount{}, nil
}
func (f *httpFakeStore) UpsertCountLines(_ context.Context, _ string, _ []invdomain.StockCountLine) error {
	return nil
}
func (f *httpFakeStore) CloseCount(_ context.Context, _ invdomain.StockCount) error  { return nil }
func (f *httpFakeStore) AppendOutbox(_ context.Context, _ invdomain.OutboxEvent) error {
	return nil
}
func (f *httpFakeStore) ListStock(_ context.Context, _ application.StockFilter) ([]invdomain.StockBalance, error) {
	return nil, nil
}
func (f *httpFakeStore) ListMovements(_ context.Context, _ application.MovementFilter) ([]invdomain.StockMovement, error) {
	return nil, nil
}
func (f *httpFakeStore) GetKardex(_ context.Context, _ application.KardexFilter) ([]invdomain.KardexEntry, error) {
	return nil, nil
}
func (f *httpFakeStore) GetLowStock(_ context.Context, _ string) ([]invdomain.LowStockAlert, error) {
	return nil, nil
}
func (f *httpFakeStore) GetValuation(_ context.Context, _ string) (invdomain.ValuationReport, error) {
	return invdomain.ValuationReport{}, nil
}
func (f *httpFakeStore) GetConsumption(_ context.Context, _ application.ConsumptionFilter) ([]invdomain.ConsumptionSummaryRow, error) {
	return nil, nil
}
func (f *httpFakeStore) FindReconciliationMismatches(_ context.Context) ([]invdomain.ReconciliationMismatch, error) {
	return nil, nil
}

type staticClock struct{}

func (staticClock) Now() time.Time { return time.Date(2026, 12, 9, 12, 0, 0, 0, time.UTC) }

func TestInventoryHTTP_EndpointsAndProblemJSON(t *testing.T) {
	store := newHTTPFakeStore()
	svc := application.NewService(store, store, store, store, store, staticClock{})
	h := invhttp.NewHandler(svc, nil)
	mux := nethttp.NewServeMux()
	h.RegisterRoutes(mux)

	receiptBody := `{
		"location_id": "loc-1",
		"supplier_id": "sup-1",
		"reference": { "type": "supplier_invoice", "number": "FV-2231" },
		"lines": [{ "item_id": "itm-1", "quantity": 10, "unit_cost": 18500 }]
	}`

	// First receipt -> 201 Created
	req := httptest.NewRequest(nethttp.MethodPost, "/api/v1/inventory/receipts", strings.NewReader(receiptBody))
	req.Header.Set("Idempotency-Key", "idem-1")
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != nethttp.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", rec.Code, rec.Body.String())
	}

	// Replay same Idempotency-Key -> 409 duplicate_request with application/problem+json
	reqDup := httptest.NewRequest(nethttp.MethodPost, "/api/v1/inventory/receipts", strings.NewReader(receiptBody))
	reqDup.Header.Set("Idempotency-Key", "idem-1")
	recDup := httptest.NewRecorder()
	mux.ServeHTTP(recDup, reqDup)
	if recDup.Code != nethttp.StatusConflict {
		t.Fatalf("expected 409 on duplicate idempotency key, got %d", recDup.Code)
	}
	if ct := recDup.Header().Get("Content-Type"); !strings.Contains(ct, "application/problem+json") {
		t.Fatalf("expected application/problem+json, got %q", ct)
	}

	// Issue exceeding available stock -> 422 insufficient_stock
	issueBody := `{
		"location_id": "loc-1",
		"reason_code": "room_cleaning",
		"lines": [{ "item_id": "itm-1", "quantity": 25 }]
	}`
	reqIss := httptest.NewRequest(nethttp.MethodPost, "/api/v1/inventory/issues", bytes.NewBufferString(issueBody))
	recIss := httptest.NewRecorder()
	mux.ServeHTTP(recIss, reqIss)
	if recIss.Code != nethttp.StatusUnprocessableEntity {
		t.Fatalf("expected 422 insufficient_stock, got %d: %s", recIss.Code, recIss.Body.String())
	}
	var prob map[string]any
	if err := json.Unmarshal(recIss.Body.Bytes(), &prob); err != nil {
		t.Fatalf("unmarshal problem json: %v", err)
	}
	if prob["code"] != "insufficient_stock" || prob["available"] != "10" || prob["requested"] != "25" {
		t.Fatalf("unexpected problem payload: %+v", prob)
	}
}
