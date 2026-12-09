package http

import (
	nethttp "net/http"
	"strconv"
	"time"

	"nexora-api-rest/internal/inventory/application"
)

func parseOptionalTime(raw string) *time.Time {
	if raw == "" {
		return nil
	}
	for _, layout := range []string{time.RFC3339, "2006-01-02"} {
		if t, err := time.Parse(layout, raw); err == nil {
			u := t.UTC()
			return &u
		}
	}
	return nil
}

func parseIntQuery(r *nethttp.Request, key string, fallback int) int {
	raw := r.URL.Query().Get(key)
	if raw == "" {
		return fallback
	}
	v, err := strconv.Atoi(raw)
	if err != nil {
		return fallback
	}
	return v
}

func (h *Handler) ListStock(w nethttp.ResponseWriter, r *nethttp.Request) {
	q := r.URL.Query()
	items, err := h.svc.ListStock(r.Context(), application.StockFilter{
		LocationID: q.Get("location_id"),
		ItemID:     q.Get("item_id"),
		CategoryID: q.Get("category_id"),
		LowOnly:    q.Get("low") == "true",
		Query:      q.Get("q"),
		Page:       parseIntQuery(r, "page", 1),
		PageSize:   parseIntQuery(r, "page_size", 50),
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, items)
}

func (h *Handler) ListMovements(w nethttp.ResponseWriter, r *nethttp.Request) {
	q := r.URL.Query()
	items, err := h.svc.ListMovements(r.Context(), application.MovementFilter{
		ItemID:     q.Get("item_id"),
		LocationID: q.Get("location_id"),
		Type:       q.Get("type"),
		ReasonCode: q.Get("reason_code"),
		From:       parseOptionalTime(q.Get("from")),
		To:         parseOptionalTime(q.Get("to")),
		Cursor:     q.Get("cursor"),
		Limit:      parseIntQuery(r, "limit", 50),
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, items)
}

func (h *Handler) ListDocuments(w nethttp.ResponseWriter, r *nethttp.Request) {
	q := r.URL.Query()
	items, err := h.svc.ListDocuments(r.Context(), application.DocumentFilter{
		Type:       q.Get("type"),
		Status:     q.Get("status"),
		LocationID: q.Get("location_id"),
		Limit:      parseIntQuery(r, "limit", 50),
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, items)
}

func (h *Handler) GetDocument(w nethttp.ResponseWriter, r *nethttp.Request) {
	doc, err := h.svc.GetDocument(r.Context(), r.PathValue("id"))
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, doc)
}

func (h *Handler) GetKardex(w nethttp.ResponseWriter, r *nethttp.Request) {
	q := r.URL.Query()
	entries, err := h.svc.GetKardex(r.Context(), application.KardexFilter{
		ItemID:     q.Get("item_id"),
		LocationID: q.Get("location_id"),
		From:       parseOptionalTime(q.Get("from")),
		To:         parseOptionalTime(q.Get("to")),
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, entries)
}

func (h *Handler) GetLowStock(w nethttp.ResponseWriter, r *nethttp.Request) {
	alerts, err := h.svc.GetLowStock(r.Context(), r.URL.Query().Get("location_id"))
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, alerts)
}

func (h *Handler) GetValuation(w nethttp.ResponseWriter, r *nethttp.Request) {
	rep, err := h.svc.GetValuation(r.Context(), r.URL.Query().Get("location_id"))
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, rep)
}

func (h *Handler) GetConsumption(w nethttp.ResponseWriter, r *nethttp.Request) {
	q := r.URL.Query()
	rows, err := h.svc.GetConsumption(r.Context(), application.ConsumptionFilter{
		GroupBy: q.Get("group_by"),
		From:    parseOptionalTime(q.Get("from")),
		To:      parseOptionalTime(q.Get("to")),
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, rows)
}

func (h *Handler) GetReconciliation(w nethttp.ResponseWriter, r *nethttp.Request) {
	mismatches, err := h.svc.CheckBalanceReconciliation(r.Context())
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, mismatches)
}
