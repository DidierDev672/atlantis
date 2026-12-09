package http

import (
	"log/slog"
	nethttp "net/http"

	"nexora-api-rest/internal/inventory/application"
)

type Handler struct {
	svc    *application.Service
	logger *slog.Logger
}

func NewHandler(svc *application.Service, logger *slog.Logger) *Handler {
	if logger == nil {
		logger = slog.Default()
	}
	return &Handler{svc: svc, logger: logger}
}

func (h *Handler) ListLocations(w nethttp.ResponseWriter, r *nethttp.Request) {
	items, err := h.svc.ListLocations(r.Context(), r.URL.Query().Get("headquarters_id"))
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, items)
}

func (h *Handler) CreateLocation(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req createLocationRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid storage location payload")
		return
	}
	created, err := h.svc.CreateLocation(r.Context(), application.CreateLocationCmd{
		HeadquartersID:    req.HeadquartersID,
		SubHeadquartersID: req.SubHeadquartersID,
		BuildingID:        req.BuildingID,
		Name:              req.Name,
		Kind:              req.Kind,
		Status:            req.Status,
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusCreated, created)
}

func (h *Handler) GetLocation(w nethttp.ResponseWriter, r *nethttp.Request) {
	item, err := h.svc.GetLocation(r.Context(), r.PathValue("id"))
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, item)
}

func (h *Handler) UpdateLocation(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req updateLocationRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid storage location update payload")
		return
	}
	updated, err := h.svc.UpdateLocation(r.Context(), application.UpdateLocationCmd{
		ID:                r.PathValue("id"),
		SubHeadquartersID: req.SubHeadquartersID,
		BuildingID:        req.BuildingID,
		Name:              req.Name,
		Kind:              req.Kind,
		Status:            req.Status,
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, updated)
}

func (h *Handler) ListCategories(w nethttp.ResponseWriter, r *nethttp.Request) {
	items, err := h.svc.ListCategories(r.Context())
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, items)
}

func (h *Handler) CreateCategory(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req createCategoryRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid item category payload")
		return
	}
	created, err := h.svc.CreateCategory(r.Context(), application.CreateCategoryCmd{
		Name:     req.Name,
		ParentID: req.ParentID,
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusCreated, created)
}

func (h *Handler) ListUnits(w nethttp.ResponseWriter, r *nethttp.Request) {
	items, err := h.svc.ListUnits(r.Context())
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, items)
}

func (h *Handler) CreateUnit(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req createUnitRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid unit payload")
		return
	}
	created, err := h.svc.CreateUnit(r.Context(), application.CreateUnitCmd{
		Code:           req.Code,
		Name:           req.Name,
		AllowsDecimals: req.AllowsDecimals,
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusCreated, created)
}

func (h *Handler) ListItems(w nethttp.ResponseWriter, r *nethttp.Request) {
	items, err := h.svc.ListItems(r.Context())
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, items)
}

func (h *Handler) CreateItem(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req createItemRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid item payload")
		return
	}
	created, err := h.svc.CreateItem(r.Context(), application.CreateItemCmd{
		SKU:          req.SKU,
		Name:         req.Name,
		CategoryID:   req.CategoryID,
		UnitID:       req.UnitID,
		Kind:         req.Kind,
		Tracking:     req.Tracking,
		MinStock:     req.MinStock,
		ReorderPoint: req.ReorderPoint,
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusCreated, created)
}

func (h *Handler) GetItem(w nethttp.ResponseWriter, r *nethttp.Request) {
	item, err := h.svc.GetItem(r.Context(), r.PathValue("id"))
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, item)
}

func (h *Handler) UpdateItem(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req updateItemRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid item update payload")
		return
	}
	active := true
	if req.IsActive != nil {
		active = *req.IsActive
	}
	updated, err := h.svc.UpdateItem(r.Context(), application.UpdateItemCmd{
		ID:           r.PathValue("id"),
		Name:         req.Name,
		CategoryID:   req.CategoryID,
		UnitID:       req.UnitID,
		Kind:         req.Kind,
		Tracking:     req.Tracking,
		MinStock:     req.MinStock,
		ReorderPoint: req.ReorderPoint,
		IsActive:     active,
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, updated)
}

func (h *Handler) ListSuppliers(w nethttp.ResponseWriter, r *nethttp.Request) {
	items, err := h.svc.ListSuppliers(r.Context())
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, items)
}

func (h *Handler) CreateSupplier(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req createSupplierRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid supplier payload")
		return
	}
	created, err := h.svc.CreateSupplier(r.Context(), application.CreateSupplierCmd{
		Name:   req.Name,
		TaxID:  req.TaxID,
		Phone:  req.Phone,
		Email:  req.Email,
		Status: req.Status,
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusCreated, created)
}
