package http

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	invdomain "nexora-api-rest/internal/inventory/domain"
)

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeProblem(ctx context.Context, w http.ResponseWriter, logger *slog.Logger, err error) {
	var domErr *invdomain.DomainError
	if errors.As(err, &domErr) {
		body := map[string]any{
			"type":   "https://nexora.hotel/errors/" + domErr.Code,
			"title":  domErr.Title,
			"status": domErr.Status,
			"code":   domErr.Code,
			"detail": domErr.Detail,
		}
		for k, v := range domErr.Extensions {
			body[k] = v
		}
		w.Header().Set("Content-Type", "application/problem+json; charset=utf-8")
		w.WriteHeader(domErr.Status)
		_ = json.NewEncoder(w).Encode(body)
		return
	}

	if logger == nil {
		logger = slog.Default()
	}
	logger.ErrorContext(ctx, "inventory unexpected error", slog.String("error", err.Error()))
	w.Header().Set("Content-Type", "application/problem+json; charset=utf-8")
	w.WriteHeader(http.StatusInternalServerError)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"type":   "https://nexora.hotel/errors/internal_error",
		"title":  "Internal Server Error",
		"status": http.StatusInternalServerError,
		"code":   "internal_error",
		"detail": "An unexpected error occurred while processing inventory request",
	})
}

func writeBadRequest(w http.ResponseWriter, detail string) {
	w.Header().Set("Content-Type", "application/problem+json; charset=utf-8")
	w.WriteHeader(http.StatusBadRequest)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"type":   "https://nexora.hotel/errors/bad_request",
		"title":  "Bad Request",
		"status": http.StatusBadRequest,
		"code":   "bad_request",
		"detail": detail,
	})
}

func writeDuplicateRequest(w http.ResponseWriter, doc invdomain.Document) {
	w.Header().Set("Content-Type", "application/problem+json; charset=utf-8")
	w.WriteHeader(http.StatusConflict)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"type":     "https://nexora.hotel/errors/duplicate_request",
		"title":    "Duplicate idempotency key",
		"status":   http.StatusConflict,
		"code":     "duplicate_request",
		"detail":   "Request already processed for this Idempotency-Key; returning original document",
		"document": doc,
	})
}
