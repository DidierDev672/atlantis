package http

import (
	"encoding/json"
	"net/http"
	"time"
)

// RegisterProcessResponse is the 201 Created JSON body returned on successful registration.
type RegisterProcessResponse struct {
	ID          string    `json:"id"`
	ProcessType string    `json:"process_type"`
	CreatedAt   time.Time `json:"created_at"`
}

// ErrorFieldDetail represents a single field-level error entry inside ErrorBody.
type ErrorFieldDetail struct {
	Field   string `json:"field"`
	Code    string `json:"code"`
	Message string `json:"message"`
}

// ErrorBody defines the canonical error payload returned across all failure responses.
type ErrorBody struct {
	Code    string             `json:"code"`
	Message string             `json:"message"`
	Fields  []ErrorFieldDetail `json:"fields,omitempty"`
}

// ErrorEnvelope wraps ErrorBody under the single top-level "error" key.
type ErrorEnvelope struct {
	Error ErrorBody `json:"error"`
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
