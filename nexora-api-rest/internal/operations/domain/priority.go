package domain

import "strings"

// Priority represents the urgency level assigned to an operational process.
type Priority string

const (
	PriorityLow    Priority = "low"
	PriorityMedium Priority = "medium"
	PriorityHigh   Priority = "high"
)

// ParsePriority validates and normalizes a raw priority string.
func ParsePriority(raw string) (Priority, *FieldError) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", &FieldError{
			Field:   "priority",
			Code:    "required",
			Message: "priority is required",
		}
	}
	p := Priority(trimmed)
	if !p.IsValid() {
		return "", &FieldError{
			Field:   "priority",
			Code:    "invalid_enum",
			Message: "priority must be one of: low, medium, high",
		}
	}
	return p, nil
}

// IsValid reports whether the Priority belongs to the closed domain enum.
func (p Priority) IsValid() bool {
	switch p {
	case PriorityLow, PriorityMedium, PriorityHigh:
		return true
	default:
		return false
	}
}

// String returns the string representation of Priority.
func (p Priority) String() string {
	return string(p)
}
