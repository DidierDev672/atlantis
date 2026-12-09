package application

import (
	"time"

	"nexora-api-rest/internal/operations/domain"
)

// RegisterProcessResult contains the output projection returned after registering an operational process.
type RegisterProcessResult struct {
	ID          domain.UUID
	ProcessType domain.ProcessType
	CreatedAt   time.Time
}
