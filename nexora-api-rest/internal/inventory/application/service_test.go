package application_test

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"testing"
	"time"

	coredomain "nexora-api-rest/internal/domain"
	"nexora-api-rest/internal/inventory/application"
	invdomain "nexora-api-rest/internal/inventory/domain"
)

type memInventoryStore struct {
	mu        sync.Mutex
	locations map[string]invdomain.StorageLocation
	units     map[string]invdomain.UnitOfMeasure
	items     map[string]invdomain.Item
	suppliers map[string]invdomain.Supplier
	docs      map[string]invdomain.Document
	byIdemp   map[string]string
	balances  map[invdomain.BalanceKey]invdomain.StockBalance
	movements []invdomain.StockMovement
	counts    map[string]invdomain.StockCount
	outbox    []invdomain.OutboxEvent
	seq       int
}

func newMemInventoryStore() *memInventoryStore {
	return &memInventoryStore{
		locations: map[string]invdomain.StorageLocation{
			"loc-central": {ID: "loc-central", HeadquartersID: "hq-1", Name: "Bodega Central", Kind: invdomain.LocationKindCentral, Status: invdomain.LocationStatusActive},
			"loc-hk":      {ID: "loc-hk", HeadquartersID: "hq-1", Name: "Housekeeping N1", Kind: invdomain.LocationKindHousekeeping, Status: invdomain.LocationStatusActive},
			"loc-off":     {ID: "loc-off", HeadquartersID: "hq-1", Name: "Cerrada", Kind: invdomain.LocationKindOther, Status: invdomain.LocationStatusInactive},
		},
		units: map[string]invdomain.UnitOfMeasure{
			"u-und": {ID: "u-und", Code: "UND", Name: "Unidad", AllowsDecimals: false},
			"u-l":   {ID: "u-l", Code: "L", Name: "Litro", AllowsDecimals: true},
		},
		items: map[string]invdomain.Item{
			"itm-shampoo": {ID: "itm-shampoo", SKU: "SH-30", Name: "Shampoo 30ml", CategoryID: "cat-1", UnitID: "u-und", Kind: invdomain.ItemKindConsumable, Tracking: invdomain.ItemTrackingNone, ReorderPoint: invdomain.QuantityFromInt(10), IsActive: true},
			"itm-soap":    {ID: "itm-soap", SKU: "JB-L", Name: "Jabon Liquido", CategoryID: "cat-1", UnitID: "u-l", Kind: invdomain.ItemKindConsumable, Tracking: invdomain.ItemTrackingNone, ReorderPoint: invdomain.QuantityFromInt(2), IsActive: true},
		},
		suppliers: map[string]invdomain.Supplier{
			"sup-1": {ID: "sup-1", Name: "Proveedor Hotelero", Status: "active"},
		},
		docs:     make(map[string]invdomain.Document),
		byIdemp:  make(map[string]string),
		balances: make(map[invdomain.BalanceKey]invdomain.StockBalance),
		counts:   make(map[string]invdomain.StockCount),
	}
}

func (m *memInventoryStore) NewID(prefix string) string {
	m.seq++
	return fmt.Sprintf("%s-%d", prefix, m.seq)
}

func (m *memInventoryStore) WithinTx(ctx context.Context, fn func(context.Context) error) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	return fn(ctx)
}

func (m *memInventoryStore) CreateLocation(_ context.Context, loc invdomain.StorageLocation) (invdomain.StorageLocation, error) {
	m.locations[loc.ID] = loc
	return loc, nil
}
func (m *memInventoryStore) UpdateLocation(_ context.Context, loc invdomain.StorageLocation) (invdomain.StorageLocation, error) {
	m.locations[loc.ID] = loc
	return loc, nil
}
func (m *memInventoryStore) GetLocation(_ context.Context, id string) (invdomain.StorageLocation, error) {
	l, ok := m.locations[id]
	if !ok {
		return invdomain.StorageLocation{}, invdomain.NewNotFoundError("location_not_found", "not found")
	}
	return l, nil
}
func (m *memInventoryStore) ListLocations(_ context.Context, _ string) ([]invdomain.StorageLocation, error) {
	return nil, nil
}
func (m *memInventoryStore) ValidateLocationHierarchy(_ context.Context, _ string, _, _ *string) error {
	return nil
}
func (m *memInventoryStore) CreateCategory(_ context.Context, c invdomain.ItemCategory) (invdomain.ItemCategory, error) {
	return c, nil
}
func (m *memInventoryStore) ListCategories(_ context.Context) ([]invdomain.ItemCategory, error) {
	return nil, nil
}
func (m *memInventoryStore) CreateUnit(_ context.Context, u invdomain.UnitOfMeasure) (invdomain.UnitOfMeasure, error) {
	return u, nil
}
func (m *memInventoryStore) GetUnit(_ context.Context, id string) (invdomain.UnitOfMeasure, error) {
	u, ok := m.units[id]
	if !ok {
		return invdomain.UnitOfMeasure{}, invdomain.NewNotFoundError("unit_not_found", "not found")
	}
	return u, nil
}
func (m *memInventoryStore) ListUnits(_ context.Context) ([]invdomain.UnitOfMeasure, error) {
	return nil, nil
}
func (m *memInventoryStore) CreateItem(_ context.Context, i invdomain.Item) (invdomain.Item, error) {
	return i, nil
}
func (m *memInventoryStore) UpdateItem(_ context.Context, i invdomain.Item) (invdomain.Item, error) {
	return i, nil
}
func (m *memInventoryStore) GetItem(_ context.Context, id string) (invdomain.Item, error) {
	i, ok := m.items[id]
	if !ok {
		return invdomain.Item{}, invdomain.NewNotFoundError("item_not_found", "not found")
	}
	return i, nil
}
func (m *memInventoryStore) ListItems(_ context.Context) ([]invdomain.Item, error) { return nil, nil }
func (m *memInventoryStore) CreateSupplier(_ context.Context, s invdomain.Supplier) (invdomain.Supplier, error) {
	return s, nil
}
func (m *memInventoryStore) GetSupplier(_ context.Context, id string) (invdomain.Supplier, error) {
	s, ok := m.suppliers[id]
	if !ok {
		return invdomain.Supplier{}, invdomain.NewNotFoundError("supplier_not_found", "not found")
	}
	return s, nil
}
func (m *memInventoryStore) ListSuppliers(_ context.Context) ([]invdomain.Supplier, error) {
	return nil, nil
}

func (m *memInventoryStore) FindByIdempotencyKey(_ context.Context, key string) (invdomain.Document, bool, error) {
	id, ok := m.byIdemp[key]
	if !ok {
		return invdomain.Document{}, false, nil
	}
	return m.docs[id], true, nil
}
func (m *memInventoryStore) GetDocument(_ context.Context, id string) (invdomain.Document, error) {
	d, ok := m.docs[id]
	if !ok {
		return invdomain.Document{}, invdomain.NewNotFoundError("document_not_found", "not found")
	}
	return d, nil
}
func (m *memInventoryStore) ListDocuments(_ context.Context, _ application.DocumentFilter) ([]invdomain.Document, error) {
	return nil, nil
}
func (m *memInventoryStore) SaveDocument(_ context.Context, doc invdomain.Document) error {
	m.docs[doc.ID] = doc
	if doc.IdempotencyKey != nil {
		m.byIdemp[*doc.IdempotencyKey] = doc.ID
	}
	return nil
}
func (m *memInventoryStore) UpdateDocumentStatus(_ context.Context, doc invdomain.Document) error {
	m.docs[doc.ID] = doc
	return nil
}
func (m *memInventoryStore) UpdateDocumentLinesReceipt(_ context.Context, docID string, lines []invdomain.DocumentLine) error {
	d := m.docs[docID]
	d.Lines = lines
	m.docs[docID] = d
	return nil
}
func (m *memInventoryStore) LockBalances(_ context.Context, keys []invdomain.BalanceKey) (map[invdomain.BalanceKey]invdomain.StockBalance, error) {
	out := make(map[invdomain.BalanceKey]invdomain.StockBalance, len(keys))
	for _, k := range keys {
		out[k] = m.balances[k]
	}
	return out, nil
}
func (m *memInventoryStore) UpsertBalance(_ context.Context, bal invdomain.StockBalance) error {
	m.balances[invdomain.BalanceKey{ItemID: bal.ItemID, LocationID: bal.LocationID}] = bal
	return nil
}
func (m *memInventoryStore) InsertMovement(_ context.Context, mov invdomain.StockMovement) error {
	m.movements = append(m.movements, mov)
	return nil
}
func (m *memInventoryStore) ListMovementsByDocument(_ context.Context, docID string) ([]invdomain.StockMovement, error) {
	var out []invdomain.StockMovement
	for _, mov := range m.movements {
		if mov.DocumentID == docID {
			out = append(out, mov)
		}
	}
	return out, nil
}
func (m *memInventoryStore) SaveCount(_ context.Context, c invdomain.StockCount) error {
	m.counts[c.ID] = c
	return nil
}
func (m *memInventoryStore) GetCount(_ context.Context, id string) (invdomain.StockCount, error) {
	c, ok := m.counts[id]
	if !ok {
		return invdomain.StockCount{}, invdomain.NewNotFoundError("count_not_found", "not found")
	}
	return c, nil
}
func (m *memInventoryStore) UpsertCountLines(_ context.Context, countID string, lines []invdomain.StockCountLine) error {
	c := m.counts[countID]
	byItem := make(map[string]invdomain.StockCountLine)
	for _, l := range c.Lines {
		byItem[l.ItemID] = l
	}
	for _, l := range lines {
		byItem[l.ItemID] = l
	}
	var merged []invdomain.StockCountLine
	for _, l := range byItem {
		merged = append(merged, l)
	}
	c.Lines = merged
	m.counts[countID] = c
	return nil
}
func (m *memInventoryStore) CloseCount(_ context.Context, count invdomain.StockCount) error {
	m.counts[count.ID] = count
	return nil
}
func (m *memInventoryStore) AppendOutbox(_ context.Context, evt invdomain.OutboxEvent) error {
	m.outbox = append(m.outbox, evt)
	return nil
}

func (m *memInventoryStore) ListStock(_ context.Context, f application.StockFilter) ([]invdomain.StockBalance, error) {
	var out []invdomain.StockBalance
	for _, b := range m.balances {
		if f.LocationID != "" && b.LocationID != f.LocationID {
			continue
		}
		out = append(out, b)
	}
	return out, nil
}
func (m *memInventoryStore) ListMovements(_ context.Context, _ application.MovementFilter) ([]invdomain.StockMovement, error) {
	return m.movements, nil
}
func (m *memInventoryStore) GetKardex(_ context.Context, _ application.KardexFilter) ([]invdomain.KardexEntry, error) {
	return nil, nil
}
func (m *memInventoryStore) GetLowStock(_ context.Context, _ string) ([]invdomain.LowStockAlert, error) {
	return nil, nil
}
func (m *memInventoryStore) GetValuation(_ context.Context, _ string) (invdomain.ValuationReport, error) {
	return invdomain.ValuationReport{}, nil
}
func (m *memInventoryStore) GetConsumption(_ context.Context, _ application.ConsumptionFilter) ([]invdomain.ConsumptionSummaryRow, error) {
	return nil, nil
}
func (m *memInventoryStore) FindReconciliationMismatches(_ context.Context) ([]invdomain.ReconciliationMismatch, error) {
	return nil, nil
}

type fixedClock struct{ t time.Time }

func (c fixedClock) Now() time.Time { return c.t }

func TestInventoryService_ReceiptIssueTransferVoidCount(t *testing.T) {
	store := newMemInventoryStore()
	svc := application.NewService(store, store, store, store, store, fixedClock{t: time.Date(2026, 12, 9, 10, 0, 0, 0, time.UTC)})
	ctx := context.Background()

	// 1. Receipt with Idempotency-Key
	sup := "sup-1"
	doc, dup, err := svc.PostReceipt(ctx, application.PostReceiptCmd{
		IdempotencyKey: "k-rcp-1",
		LocationID:     "loc-central",
		SupplierID:     &sup,
		ReasonCode:     "purchase",
		Lines: []application.ReceiptLineCmd{
			{ItemID: "itm-shampoo", Quantity: invdomain.QuantityFromInt(20), UnitCost: 500},
		},
	})
	if err != nil || dup {
		t.Fatalf("unexpected receipt error=%v dup=%v", err, dup)
	}

	// Retry same key -> duplicate flagged, balance stays 20
	doc2, dup2, err := svc.PostReceipt(ctx, application.PostReceiptCmd{
		IdempotencyKey: "k-rcp-1",
		LocationID:     "loc-central",
		SupplierID:     &sup,
		Lines:          []application.ReceiptLineCmd{{ItemID: "itm-shampoo", Quantity: invdomain.QuantityFromInt(20), UnitCost: 500}},
	})
	if err != nil || !dup2 || doc2.ID != doc.ID {
		t.Fatalf("expected idempotent replay, got dup=%v id1=%s id2=%s err=%v", dup2, doc.ID, doc2.ID, err)
	}

	bal := store.balances[invdomain.BalanceKey{ItemID: "itm-shampoo", LocationID: "loc-central"}]
	if bal.Quantity != invdomain.QuantityFromInt(20) || bal.AvgCost != 500 {
		t.Fatalf("expected 20 @ 500, got %s @ %d", bal.Quantity.String(), bal.AvgCost)
	}

	// 2. Reject fractional quantity for integer-only unit
	fracQty, _ := invdomain.ParseQuantity("1.5")
	_, _, err = svc.PostIssue(ctx, application.PostIssueCmd{
		LocationID: "loc-central",
		ReasonCode: "room_cleaning",
		Lines:      []application.IssueLineCmd{{ItemID: "itm-shampoo", Quantity: fracQty}},
	})
	var domErr *invdomain.DomainError
	if !errors.As(err, &domErr) || domErr.Code != "invalid_quantity" {
		t.Fatalf("expected invalid_quantity error, got %v", err)
	}

	// 3. Reject inactive location
	_, _, err = svc.PostReceipt(ctx, application.PostReceiptCmd{
		LocationID: "loc-off",
		Lines:      []application.ReceiptLineCmd{{ItemID: "itm-shampoo", Quantity: invdomain.QuantityFromInt(5), UnitCost: 500}},
	})
	if !errors.As(err, &domErr) || domErr.Code != "location_inactive" {
		t.Fatalf("expected location_inactive, got %v", err)
	}

	// 4. Transfer 15 -> dispatch -> receive 12 (discrepancy -3)
	trf, _, err := svc.CreateTransfer(ctx, application.CreateTransferCmd{
		FromLocationID: "loc-central",
		ToLocationID:   "loc-hk",
		ReasonCode:     "restock",
		Lines:          []application.IssueLineCmd{{ItemID: "itm-shampoo", Quantity: invdomain.QuantityFromInt(15)}},
	})
	if err != nil {
		t.Fatalf("create transfer: %v", err)
	}
	if _, err := svc.DispatchTransfer(ctx, trf.ID); err != nil {
		t.Fatalf("dispatch transfer: %v", err)
	}
	// Stock at central is now 5 (below reorder_point 10). Issuing 6 must fail with insufficient_stock
	_, _, err = svc.PostIssue(ctx, application.PostIssueCmd{
		LocationID: "loc-central",
		ReasonCode: "room_cleaning",
		Lines:      []application.IssueLineCmd{{ItemID: "itm-shampoo", Quantity: invdomain.QuantityFromInt(6)}},
	})
	if !errors.As(err, &domErr) || domErr.Code != "insufficient_stock" {
		t.Fatalf("expected insufficient_stock, got %v", err)
	}

	recTrf, err := svc.ReceiveTransfer(ctx, application.ReceiveTransferCmd{
		DocumentID: trf.ID,
		Lines:      []application.ReceiveLineCmd{{ItemID: "itm-shampoo", ReceivedQuantity: invdomain.QuantityFromInt(12)}},
	})
	if err != nil {
		t.Fatalf("receive transfer: %v", err)
	}
	if recTrf.Status != invdomain.DocumentStatusReceived || recTrf.Lines[0].Discrepancy != invdomain.QuantityFromInt(-3) {
		t.Fatalf("expected received with discrepancy -3, got status=%s disc=%s", recTrf.Status, recTrf.Lines[0].Discrepancy.String())
	}

	// 5. Issue 4 units at loc-hk (12 -> 8 <= reorder_point 10 -> triggers StockLow outbox), then void it (8 -> 12)
	iss, _, err := svc.PostIssue(ctx, application.PostIssueCmd{
		LocationID: "loc-hk",
		ReasonCode: "room_cleaning",
		Lines:      []application.IssueLineCmd{{ItemID: "itm-shampoo", Quantity: invdomain.QuantityFromInt(4)}},
	})
	if err != nil {
		t.Fatalf("post issue: %v", err)
	}
	if store.balances[invdomain.BalanceKey{ItemID: "itm-shampoo", LocationID: "loc-hk"}].Quantity != invdomain.QuantityFromInt(8) {
		t.Fatalf("expected 8 units in loc-hk after issue")
	}

	foundLow := false
	for _, ev := range store.outbox {
		if ev.EventType == "StockLow" {
			foundLow = true
		}
	}
	if !foundLow {
		t.Fatalf("expected StockLow event in outbox")
	}

	revDoc, err := svc.VoidDocument(ctx, iss.ID, "wrong room count")
	if err != nil {
		t.Fatalf("void document: %v", err)
	}
	if revDoc.VoidedDocumentID == nil || *revDoc.VoidedDocumentID != iss.ID {
		t.Fatalf("expected voided reference to %s", iss.ID)
	}
	if store.balances[invdomain.BalanceKey{ItemID: "itm-shampoo", LocationID: "loc-hk"}].Quantity != invdomain.QuantityFromInt(12) {
		t.Fatalf("expected 12 units restored in loc-hk after void")
	}

	// 6. Physical count -> difference creates pending adjustment -> supervisor approves -> balance matches counted
	cnt, err := svc.CreateCount(ctx, application.CreateCountCmd{LocationID: "loc-hk", Blind: true})
	if err != nil {
		t.Fatalf("create count: %v", err)
	}
	if _, err := svc.SetCountLines(ctx, cnt.ID, []application.CountLineInput{{ItemID: "itm-shampoo", Counted: invdomain.QuantityFromInt(11)}}); err != nil {
		t.Fatalf("set count lines: %v", err)
	}
	closedCnt, err := svc.CloseCount(ctx, cnt.ID)
	if err != nil || closedCnt.AdjustmentDocumentID == nil {
		t.Fatalf("close count: err=%v adj=%v", err, closedCnt.AdjustmentDocumentID)
	}
	if _, err := svc.ApproveDocument(ctx, *closedCnt.AdjustmentDocumentID); err != nil {
		t.Fatalf("approve adjustment: %v", err)
	}
	if got := store.balances[invdomain.BalanceKey{ItemID: "itm-shampoo", LocationID: "loc-hk"}].Quantity; got != invdomain.QuantityFromInt(11) {
		t.Fatalf("expected 11 units after approved count adjustment, got %s", got.String())
	}
}

func TestInventoryService_LocationAccessContext(t *testing.T) {
	store := newMemInventoryStore()
	svc := application.NewService(store, store, store, store, store, fixedClock{t: time.Date(2026, 12, 9, 10, 0, 0, 0, time.UTC)})
	cmd := application.PostReceiptCmd{
		LocationID: "loc-central",
		Lines:      []application.ReceiptLineCmd{{ItemID: "itm-shampoo", Quantity: invdomain.QuantityFromInt(2), UnitCost: 500}},
	}

	// Header-only X-Headquarter-ID (UserID empty) matching location HQ -> allowed
	ctxMatchingHQ := coredomain.WithActor(context.Background(), coredomain.Actor{ActiveHeadquarterID: "hq-1"})
	if _, _, err := svc.PostReceipt(ctxMatchingHQ, cmd); err != nil {
		t.Fatalf("expected header-only matching HQ to be allowed, got %v", err)
	}

	// Header-only X-Headquarter-ID for another HQ -> 403 location_not_allowed
	ctxOtherHQ := coredomain.WithActor(context.Background(), coredomain.Actor{ActiveHeadquarterID: "hq-other"})
	_, _, err := svc.PostReceipt(ctxOtherHQ, cmd)
	var domErr *invdomain.DomainError
	if !errors.As(err, &domErr) || domErr.Code != "location_not_allowed" {
		t.Fatalf("expected location_not_allowed for mismatched header HQ, got %v", err)
	}
}
