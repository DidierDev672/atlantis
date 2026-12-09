package domain

import (
	"fmt"
	"net/http"
)

// DomainError models RFC 9457 / application/problem+json inventory errors.
type DomainError struct {
	Status     int
	Code       string
	Title      string
	Detail     string
	Extensions map[string]any
}

func (e *DomainError) Error() string {
	if e.Detail != "" {
		return fmt.Sprintf("%s: %s", e.Code, e.Detail)
	}
	return e.Code
}

func NewInsufficientStockError(itemID string, available, requested Quantity) *DomainError {
	return &DomainError{
		Status: http.StatusUnprocessableEntity,
		Code:   "insufficient_stock",
		Title:  "Insufficient stock",
		Detail: fmt.Sprintf("Available %s units, requested %s", available.String(), requested.String()),
		Extensions: map[string]any{
			"item_id":   itemID,
			"available": available.String(),
			"requested": requested.String(),
		},
	}
}

func NewLocationInactiveError(locationID string) *DomainError {
	return &DomainError{
		Status: http.StatusUnprocessableEntity,
		Code:   "location_inactive",
		Title:  "Inactive storage location",
		Detail: "Selected storage location is inactive and cannot accept movements",
		Extensions: map[string]any{
			"location_id": locationID,
		},
	}
}

func NewInvalidQuantityError(detail string) *DomainError {
	return &DomainError{
		Status: http.StatusUnprocessableEntity,
		Code:   "invalid_quantity",
		Title:  "Invalid quantity",
		Detail: detail,
	}
}

func NewLocationNotAllowedError(locationID string) *DomainError {
	return &DomainError{
		Status: http.StatusForbidden,
		Code:   "location_not_allowed",
		Title:  "Location access denied",
		Detail: "User is not authorized to operate in this headquarter or storage location",
		Extensions: map[string]any{
			"location_id": locationID,
		},
	}
}

func NewDocumentNotPostableError(docID, status string) *DomainError {
	return &DomainError{
		Status: http.StatusConflict,
		Code:   "document_not_postable",
		Title:  "Document state conflict",
		Detail: fmt.Sprintf("Document %s is in status %q and cannot transition as requested", docID, status),
		Extensions: map[string]any{
			"document_id": docID,
			"status":      status,
		},
	}
}

func NewDuplicateRequestError(documentID string) *DomainError {
	return &DomainError{
		Status: http.StatusConflict,
		Code:   "duplicate_request",
		Title:  "Duplicate idempotency key",
		Detail: "A document with this Idempotency-Key already exists",
		Extensions: map[string]any{
			"document_id": documentID,
		},
	}
}

func NewValidationProblem(code, detail string) *DomainError {
	return &DomainError{
		Status: http.StatusUnprocessableEntity,
		Code:   code,
		Title:  "Validation error",
		Detail: detail,
	}
}

func NewNotFoundError(code, detail string) *DomainError {
	return &DomainError{
		Status: http.StatusNotFound,
		Code:   code,
		Title:  "Resource not found",
		Detail: detail,
	}
}

func NewConflictError(code, detail string) *DomainError {
	return &DomainError{
		Status: http.StatusConflict,
		Code:   code,
		Title:  "Conflict",
		Detail: detail,
	}
}
