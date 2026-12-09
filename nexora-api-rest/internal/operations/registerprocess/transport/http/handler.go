package http

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"

	"nexora-api-rest/internal/operations/registerprocess/application"
)

const maxRequestBodyBytes = 1 << 20 // 1 MiB

// CommandExecutor is the narrow inbound port consumed by the HTTP handler.
type CommandExecutor interface {
	Execute(ctx context.Context, cmd application.RegisterProcessCommand) (application.RegisterProcessResult, error)
}

// Handler serves POST /api/v1/operational-processes.
// Note: Support for the optional Idempotency-Key header is documented as a future enhancement
// (backed by an idempotency_keys table storing key, request hash, status, and response snapshot).
type Handler struct {
	executor CommandExecutor
	decoders *DetailsDecoderRegistry
	logger   *slog.Logger
}

// NewHandler constructs the HTTP handler with its command executor, detail decoders, and logger.
func NewHandler(
	executor CommandExecutor,
	decoders *DetailsDecoderRegistry,
	logger *slog.Logger,
) *Handler {
	if logger == nil {
		logger = slog.Default()
	}
	return &Handler{
		executor: executor,
		decoders: decoders,
		logger:   logger,
	}
}

// Handle decodes the JSON payload, delegates execution to the use case, and writes the HTTP response.
func (h *Handler) Handle(w http.ResponseWriter, r *http.Request) {
	body := http.MaxBytesReader(w, r.Body, maxRequestBodyBytes)
	defer body.Close()

	var req RegisterProcessRequest
	if err := decodeStrictReader(body, &req); err != nil {
		writeMappedError(r.Context(), w, h.logger, err)
		return
	}

	detailsInput, err := h.decoders.Decode(req.ProcessType, req.Details)
	if err != nil {
		writeMappedError(r.Context(), w, h.logger, err)
		return
	}

	result, err := h.executor.Execute(r.Context(), application.RegisterProcessCommand{
		ProcessType:      req.ProcessType,
		RoomID:           req.RoomID,
		ResponsibleID:    req.ResponsibleID,
		Priority:         req.Priority,
		TimeSpentMinutes: req.TimeSpentMinutes,
		Description:      req.Description,
		Steps:            req.Steps,
		Observations:     req.Observations,
		EvidencePhotoURL: req.EvidencePhotoURL,
		Details:          detailsInput,
	})
	if err != nil {
		writeMappedError(r.Context(), w, h.logger, err)
		return
	}

	w.Header().Set("Location", fmt.Sprintf("/api/v1/operational-processes/%s", result.ID.String()))
	writeJSON(w, http.StatusCreated, RegisterProcessResponse{
		ID:          result.ID.String(),
		ProcessType: result.ProcessType.String(),
		CreatedAt:   result.CreatedAt,
	})
}
