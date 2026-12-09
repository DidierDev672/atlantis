package domain

import (
	"fmt"
	"strings"
)

// ErrNotFound indicates that a requested domain resource does not exist.
var ErrNotFound = fmt.Errorf("resource not found")

// FieldError describes a single validation failure on an input attribute.
type FieldError struct {
	Field   string
	Code    string
	Message string
}

// ValidationError aggregates one or more field-level domain invariant failures.
type ValidationError struct {
	Fields []FieldError
}

// NewValidationError creates an empty ValidationError accumulator.
func NewValidationError() *ValidationError {
	return &ValidationError{
		Fields: make([]FieldError, 0),
	}
}

// Add appends a field validation error to the accumulator.
func (e *ValidationError) Add(field, code, message string) {
	if e == nil {
		return
	}
	e.Fields = append(e.Fields, FieldError{
		Field:   field,
		Code:    code,
		Message: message,
	})
}

// Merge appends all field errors from another ValidationError into this accumulator.
func (e *ValidationError) Merge(other *ValidationError) {
	if e == nil || other == nil || len(other.Fields) == 0 {
		return
	}
	e.Fields = append(e.Fields, other.Fields...)
}

// HasErrors reports whether at least one validation failure was recorded.
func (e *ValidationError) HasErrors() bool {
	return e != nil && len(e.Fields) > 0
}

// Error implements the standard error interface.
func (e *ValidationError) Error() string {
	if !e.HasErrors() {
		return "validation failed"
	}
	parts := make([]string, 0, len(e.Fields))
	for _, f := range e.Fields {
		parts = append(parts, fmt.Sprintf("%s (%s): %s", f.Field, f.Code, f.Message))
	}
	return "validation failed: " + strings.Join(parts, "; ")
}
