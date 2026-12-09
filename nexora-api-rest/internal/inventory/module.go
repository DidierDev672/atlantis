package inventory

import (
	"log/slog"
	nethttp "net/http"

	"github.com/jackc/pgx/v5/pgxpool"

	"nexora-api-rest/internal/inventory/application"
	"nexora-api-rest/internal/inventory/infrastructure/postgres"
	transporthttp "nexora-api-rest/internal/inventory/transport/http"
)

// Module is the composition root for the inventory vertical slice.
type Module struct {
	service *application.Service
	handler *transporthttp.Handler
}

func NewModule(pool *pgxpool.Pool, logger *slog.Logger) *Module {
	txRunner := postgres.NewTxRunner(pool)
	catalogRepo := postgres.NewCatalogRepository(pool)
	docRepo := postgres.NewDocumentRepository(pool)
	queryRepo := postgres.NewQueryRepository(pool)

	svc := application.NewService(
		txRunner,
		catalogRepo,
		docRepo,
		queryRepo,
		application.CryptoIDGenerator{},
		application.SystemClock{},
	)
	handler := transporthttp.NewHandler(svc, logger)
	return &Module{service: svc, handler: handler}
}

func (m *Module) RegisterRoutes(mux *nethttp.ServeMux) {
	if m == nil || m.handler == nil || mux == nil {
		return
	}
	m.handler.RegisterRoutes(mux)
}
