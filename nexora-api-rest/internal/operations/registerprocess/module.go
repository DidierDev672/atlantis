package registerprocess

import (
	"log/slog"
	nethttp "net/http"

	"github.com/jackc/pgx/v5/pgxpool"

	"nexora-api-rest/internal/operations/registerprocess/application"
	"nexora-api-rest/internal/operations/registerprocess/infrastructure"
	"nexora-api-rest/internal/operations/registerprocess/infrastructure/postgres"
	transporthttp "nexora-api-rest/internal/operations/registerprocess/transport/http"
)

// Module is the composition root for the registerprocess vertical slice.
type Module struct {
	handler *transporthttp.Handler
}

// NewModule wires all default registries, PostgreSQL adapters, use case, and HTTP handler.
func NewModule(pool *pgxpool.Pool, logger *slog.Logger) *Module {
	if logger == nil {
		logger = slog.Default()
	}

	persisters := postgres.NewDefaultDetailsPersisterRegistry()
	repo := postgres.NewRepository(pool, persisters)
	txManager := postgres.NewTxManager(pool)

	roomChecker := infrastructure.NewPostgresRoomChecker(pool)
	staffChecker := infrastructure.NewPostgresResponsibleChecker(pool)
	eventPublisher := infrastructure.NewLogEventPublisher(logger)

	builders := application.NewDefaultDetailsBuilderRegistry()
	useCase := application.NewRegisterProcessUseCase(
		repo,
		roomChecker,
		staffChecker,
		txManager,
		eventPublisher,
		builders,
	)

	decoders := transporthttp.NewDefaultDetailsDecoderRegistry()
	handler := transporthttp.NewHandler(useCase, decoders, logger)

	return &Module{handler: handler}
}

// Handler returns the HTTP handler for POST /api/v1/operational-processes.
func (m *Module) Handler() *transporthttp.Handler {
	return m.handler
}

// RegisterRoutes mounts the slice endpoints onto a standard library ServeMux.
func (m *Module) RegisterRoutes(mux *nethttp.ServeMux) {
	if m == nil || m.handler == nil || mux == nil {
		return
	}
	mux.HandleFunc("POST /api/v1/operational-processes", m.handler.Handle)
}
