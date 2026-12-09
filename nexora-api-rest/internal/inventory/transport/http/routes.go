package http

import nethttp "net/http"

// RegisterRoutes mounts all inventory catalog, movement, count, and report endpoints under /api/v1.
func (h *Handler) RegisterRoutes(mux *nethttp.ServeMux) {
	if h == nil || mux == nil {
		return
	}

	// Catalogs
	mux.HandleFunc("GET /api/v1/items", h.ListItems)
	mux.HandleFunc("POST /api/v1/items", h.CreateItem)
	mux.HandleFunc("GET /api/v1/items/{id}", h.GetItem)
	mux.HandleFunc("PUT /api/v1/items/{id}", h.UpdateItem)

	mux.HandleFunc("GET /api/v1/item-categories", h.ListCategories)
	mux.HandleFunc("POST /api/v1/item-categories", h.CreateCategory)

	mux.HandleFunc("GET /api/v1/units", h.ListUnits)
	mux.HandleFunc("POST /api/v1/units", h.CreateUnit)

	mux.HandleFunc("GET /api/v1/suppliers", h.ListSuppliers)
	mux.HandleFunc("POST /api/v1/suppliers", h.CreateSupplier)

	mux.HandleFunc("GET /api/v1/storage-locations", h.ListLocations)
	mux.HandleFunc("POST /api/v1/storage-locations", h.CreateLocation)
	mux.HandleFunc("GET /api/v1/storage-locations/{id}", h.GetLocation)
	mux.HandleFunc("PUT /api/v1/storage-locations/{id}", h.UpdateLocation)

	// Stock & Documents
	mux.HandleFunc("GET /api/v1/stock", h.ListStock)
	mux.HandleFunc("GET /api/v1/stock-movements", h.ListMovements)
	mux.HandleFunc("GET /api/v1/inventory/documents", h.ListDocuments)
	mux.HandleFunc("GET /api/v1/inventory/documents/{id}", h.GetDocument)
	mux.HandleFunc("POST /api/v1/inventory/receipts", h.PostReceipt)
	mux.HandleFunc("POST /api/v1/inventory/issues", h.PostIssue)
	mux.HandleFunc("POST /api/v1/inventory/transfers", h.CreateTransfer)
	mux.HandleFunc("POST /api/v1/inventory/transfers/{id}/dispatch", h.DispatchTransfer)
	mux.HandleFunc("POST /api/v1/inventory/transfers/{id}/receive", h.ReceiveTransfer)
	mux.HandleFunc("POST /api/v1/inventory/transfers/{id}/cancel", h.CancelTransfer)
	mux.HandleFunc("POST /api/v1/inventory/adjustments", h.CreateAdjustment)
	mux.HandleFunc("POST /api/v1/inventory/documents/{id}/approve", h.ApproveDocument)
	mux.HandleFunc("POST /api/v1/inventory/documents/{id}/void", h.VoidDocument)

	// Physical Counts
	mux.HandleFunc("POST /api/v1/inventory/counts", h.CreateCount)
	mux.HandleFunc("GET /api/v1/inventory/counts/{id}", h.GetCount)
	mux.HandleFunc("PUT /api/v1/inventory/counts/{id}/lines", h.SetCountLines)
	mux.HandleFunc("POST /api/v1/inventory/counts/{id}/close", h.CloseCount)

	// Reports & Reconciliation
	mux.HandleFunc("GET /api/v1/reports/kardex", h.GetKardex)
	mux.HandleFunc("GET /api/v1/reports/low-stock", h.GetLowStock)
	mux.HandleFunc("GET /api/v1/reports/valuation", h.GetValuation)
	mux.HandleFunc("GET /api/v1/reports/consumption", h.GetConsumption)
	mux.HandleFunc("GET /api/v1/reports/reconciliation", h.GetReconciliation)
}
