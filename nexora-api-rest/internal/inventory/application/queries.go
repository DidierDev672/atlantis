package application

import (
	"context"

	invdomain "nexora-api-rest/internal/inventory/domain"
)

func (s *Service) ListStock(ctx context.Context, filter StockFilter) ([]invdomain.StockBalance, error) {
	if filter.PageSize <= 0 {
		filter.PageSize = 50
	}
	if filter.Page <= 0 {
		filter.Page = 1
	}
	return s.queries.ListStock(ctx, filter)
}

func (s *Service) ListMovements(ctx context.Context, filter MovementFilter) ([]invdomain.StockMovement, error) {
	if filter.Limit <= 0 || filter.Limit > 200 {
		filter.Limit = 50
	}
	return s.queries.ListMovements(ctx, filter)
}

func (s *Service) ListDocuments(ctx context.Context, filter DocumentFilter) ([]invdomain.Document, error) {
	if filter.Limit <= 0 || filter.Limit > 200 {
		filter.Limit = 50
	}
	return s.docs.ListDocuments(ctx, filter)
}

func (s *Service) GetDocument(ctx context.Context, id string) (invdomain.Document, error) {
	return s.docs.GetDocument(ctx, id)
}

func (s *Service) GetKardex(ctx context.Context, filter KardexFilter) ([]invdomain.KardexEntry, error) {
	return s.queries.GetKardex(ctx, filter)
}

func (s *Service) GetLowStock(ctx context.Context, locationID string) ([]invdomain.LowStockAlert, error) {
	return s.queries.GetLowStock(ctx, locationID)
}

func (s *Service) GetValuation(ctx context.Context, locationID string) (invdomain.ValuationReport, error) {
	return s.queries.GetValuation(ctx, locationID)
}

func (s *Service) GetConsumption(ctx context.Context, filter ConsumptionFilter) ([]invdomain.ConsumptionSummaryRow, error) {
	return s.queries.GetConsumption(ctx, filter)
}

func (s *Service) CheckBalanceReconciliation(ctx context.Context) ([]invdomain.ReconciliationMismatch, error) {
	return s.queries.FindReconciliationMismatches(ctx)
}
