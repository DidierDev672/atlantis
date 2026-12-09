package http

import (
	"context"
	"errors"
	"log/slog"
	"net/http"

	"nexora-api-rest/internal/operations/domain"
)

const (
	errorCodeBadRequest      = "BAD_REQUEST"
	errorCodeValidationError = "VALIDATION_ERROR"
	errorCodeInternalError   = "INTERNAL_ERROR"
)

func writeMappedError(ctx context.Context, w http.ResponseWriter, logger *slog.Logger, err error) {
	if errors.Is(err, ErrMalformedJSON) {
		writeJSON(w, http.StatusBadRequest, ErrorEnvelope{
			Error: ErrorBody{
				Code:    errorCodeBadRequest,
				Message: "Invalid JSON payload, type mismatch, or unknown field",
			},
		})
		return
	}

	var validationErr *domain.ValidationError
	if errors.As(err, &validationErr) {
		fields := make([]ErrorFieldDetail, 0, len(validationErr.Fields))
		for _, f := range validationErr.Fields {
			fields = append(fields, ErrorFieldDetail{
				Field:   f.Field,
				Code:    f.Code,
				Message: f.Message,
			})
		}
		writeJSON(w, http.StatusUnprocessableEntity, ErrorEnvelope{
			Error: ErrorBody{
				Code:    errorCodeValidationError,
				Message: "One or more fields are invalid",
				Fields:  fields,
			},
		})
		return
	}

	if logger == nil {
		logger = slog.Default()
	}
	logger.ErrorContext(
		ctx,
		"unexpected error registering operational process",
		slog.String("error", err.Error()),
	)

	writeJSON(w, http.StatusInternalServerError, ErrorEnvelope{
		Error: ErrorBody{
			Code:    errorCodeInternalError,
			Message: "An unexpected internal error occurred",
		},
	})
}
