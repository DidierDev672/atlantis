package postgres

import (
	"context"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"

	"nexora-api-rest/internal/inventory/application"
	invdomain "nexora-api-rest/internal/inventory/domain"
)

type QueryRepository struct {
	pool *pgxpool.Pool
}

func NewQueryRepository(pool *pgxpool.Pool) *QueryRepository {
	return &QueryRepository{pool: pool}
}

var _ application.QueryStore = (*QueryRepository)(nil)

func (r *QueryRepository) ListStock(ctx context.Context, filter application.StockFilter) ([]invdomain.StockBalance, error) {
	db := dbFromCtx(ctx, r.pool)
	query := `
		SELECT b.item_id, i.sku, i.name, u.code, i.category_id,
		       b.location_id, l.name,
		       b.quantity::text, b.reserved::text,
		       i.min_stock::text, i.reorder_point::text,
		       b.avg_cost, b.version, b.updated_at
		FROM stock_balances b
		JOIN items i ON i.id = b.item_id
		JOIN units_of_measure u ON u.id = i.unit_id
		JOIN storage_locations l ON l.id = b.location_id
		WHERE 1=1
	`
	var args []any
	if filter.LocationID != "" {
		args = append(args, filter.LocationID)
		query += fmt.Sprintf(" AND b.location_id = $%d", len(args))
	}
	if filter.ItemID != "" {
		args = append(args, filter.ItemID)
		query += fmt.Sprintf(" AND b.item_id = $%d", len(args))
	}
	if filter.CategoryID != "" {
		args = append(args, filter.CategoryID)
		query += fmt.Sprintf(" AND i.category_id = $%d", len(args))
	}
	if filter.LowOnly {
		query += " AND (b.quantity = 0 OR (i.reorder_point > 0 AND b.quantity <= i.reorder_point))"
	}
	if q := strings.TrimSpace(filter.Query); q != "" {
		args = append(args, "%"+q+"%")
		idx := len(args)
		query += fmt.Sprintf(" AND (LOWER(i.name) LIKE LOWER($%d) OR LOWER(i.sku) LIKE LOWER($%d))", idx, idx)
	}

	pageSize := filter.PageSize
	if pageSize <= 0 {
		pageSize = 50
	}
	page := filter.Page
	if page <= 0 {
		page = 1
	}
	offset := (page - 1) * pageSize
	args = append(args, pageSize, offset)
	query += fmt.Sprintf(" ORDER BY l.name ASC, i.name ASC LIMIT $%d OFFSET $%d", len(args)-1, len(args))

	rows, err := db.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("list stock_balances: %w", err)
	}
	defer rows.Close()

	out := make([]invdomain.StockBalance, 0)
	for rows.Next() {
		var b invdomain.StockBalance
		var qtyStr, resStr, minStr, reoStr string
		if err := rows.Scan(
			&b.ItemID, &b.ItemSKU, &b.ItemName, &b.UnitCode, &b.CategoryID,
			&b.LocationID, &b.LocationName,
			&qtyStr, &resStr, &minStr, &reoStr,
			&b.AvgCost, &b.Version, &b.UpdatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan stock_balance: %w", err)
		}
		if q, err := invdomain.ParseQuantity(qtyStr); err == nil {
			b.Quantity = q
		}
		if q, err := invdomain.ParseQuantity(resStr); err == nil {
			b.Reserved = q
		}
		if q, err := invdomain.ParseQuantity(minStr); err == nil {
			b.MinStock = q
		}
		if q, err := invdomain.ParseQuantity(reoStr); err == nil {
			b.ReorderPoint = q
		}
		b.TotalValue = b.Quantity.MulUnitCost(b.AvgCost)
		b.StockStatus = invdomain.ComputeStockStatus(b.Quantity, b.ReorderPoint)
		out = append(out, b)
	}
	return out, rows.Err()
}

func (r *QueryRepository) ListMovements(ctx context.Context, filter application.MovementFilter) ([]invdomain.StockMovement, error) {
	db := dbFromCtx(ctx, r.pool)
	query := `
		SELECT m.id, m.document_id, m.item_id, m.location_id, m.direction,
		       m.quantity::text, m.unit_cost, m.total_cost, m.balance_after::text,
		       m.lot_id, m.occurred_at, m.created_by
		FROM stock_movements m
		JOIN inventory_documents d ON d.id = m.document_id
		WHERE 1=1
	`
	var args []any
	if filter.ItemID != "" {
		args = append(args, filter.ItemID)
		query += fmt.Sprintf(" AND m.item_id = $%d", len(args))
	}
	if filter.LocationID != "" {
		args = append(args, filter.LocationID)
		query += fmt.Sprintf(" AND m.location_id = $%d", len(args))
	}
	if filter.Type != "" {
		args = append(args, filter.Type)
		query += fmt.Sprintf(" AND d.type = $%d", len(args))
	}
	if filter.ReasonCode != "" {
		args = append(args, filter.ReasonCode)
		query += fmt.Sprintf(" AND d.reason_code = $%d", len(args))
	}
	if filter.From != nil {
		args = append(args, *filter.From)
		query += fmt.Sprintf(" AND m.occurred_at >= $%d", len(args))
	}
	if filter.To != nil {
		args = append(args, *filter.To)
		query += fmt.Sprintf(" AND m.occurred_at <= $%d", len(args))
	}
	if filter.Cursor != "" {
		args = append(args, filter.Cursor)
		query += fmt.Sprintf(" AND m.id < $%d", len(args))
	}
	limit := filter.Limit
	if limit <= 0 {
		limit = 50
	}
	args = append(args, limit)
	query += fmt.Sprintf(" ORDER BY m.occurred_at DESC, m.id DESC LIMIT $%d", len(args))

	rows, err := db.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("list stock_movements: %w", err)
	}
	defer rows.Close()

	out := make([]invdomain.StockMovement, 0)
	for rows.Next() {
		var m invdomain.StockMovement
		var dirStr, qtyStr, balStr string
		if err := rows.Scan(
			&m.ID, &m.DocumentID, &m.ItemID, &m.LocationID, &dirStr,
			&qtyStr, &m.UnitCost, &m.TotalCost, &balStr, &m.LotID, &m.OccurredAt, &m.CreatedBy,
		); err != nil {
			return nil, fmt.Errorf("scan stock_movement: %w", err)
		}
		m.Direction = invdomain.MovementDirection(dirStr)
		if q, err := invdomain.ParseQuantity(qtyStr); err == nil {
			m.Quantity = q
		}
		if q, err := invdomain.ParseQuantity(balStr); err == nil {
			m.BalanceAfter = q
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

func (r *QueryRepository) GetKardex(ctx context.Context, filter application.KardexFilter) ([]invdomain.KardexEntry, error) {
	db := dbFromCtx(ctx, r.pool)
	query := `
		SELECT m.id, m.document_id, d.number, d.type, d.reason_code,
		       m.item_id, m.location_id, m.direction,
		       m.quantity::text, m.unit_cost, m.total_cost, m.balance_after::text,
		       m.occurred_at, m.created_by
		FROM stock_movements m
		JOIN inventory_documents d ON d.id = m.document_id
		WHERE 1=1
	`
	var args []any
	if filter.ItemID != "" {
		args = append(args, filter.ItemID)
		query += fmt.Sprintf(" AND m.item_id = $%d", len(args))
	}
	if filter.LocationID != "" {
		args = append(args, filter.LocationID)
		query += fmt.Sprintf(" AND m.location_id = $%d", len(args))
	}
	if filter.From != nil {
		args = append(args, *filter.From)
		query += fmt.Sprintf(" AND m.occurred_at >= $%d", len(args))
	}
	if filter.To != nil {
		args = append(args, *filter.To)
		query += fmt.Sprintf(" AND m.occurred_at <= $%d", len(args))
	}
	query += " ORDER BY m.occurred_at ASC, m.id ASC"

	rows, err := db.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("query kardex: %w", err)
	}
	defer rows.Close()

	out := make([]invdomain.KardexEntry, 0)
	for rows.Next() {
		var e invdomain.KardexEntry
		var docTypeStr, dirStr, qtyStr, balStr string
		if err := rows.Scan(
			&e.MovementID, &e.DocumentID, &e.DocumentNum, &docTypeStr, &e.ReasonCode,
			&e.ItemID, &e.LocationID, &dirStr,
			&qtyStr, &e.UnitCost, &e.TotalCost, &balStr,
			&e.OccurredAt, &e.CreatedBy,
		); err != nil {
			return nil, fmt.Errorf("scan kardex entry: %w", err)
		}
		e.DocumentType = invdomain.DocumentType(docTypeStr)
		e.Direction = invdomain.MovementDirection(dirStr)
		if q, err := invdomain.ParseQuantity(qtyStr); err == nil {
			e.Quantity = q
		}
		if q, err := invdomain.ParseQuantity(balStr); err == nil {
			e.BalanceAfter = q
		}
		out = append(out, e)
	}
	return out, rows.Err()
}

func (r *QueryRepository) GetLowStock(ctx context.Context, locationID string) ([]invdomain.LowStockAlert, error) {
	db := dbFromCtx(ctx, r.pool)
	query := `
		SELECT b.item_id, i.sku, i.name, u.code, b.location_id, l.name,
		       b.quantity::text, i.min_stock::text, i.reorder_point::text, b.avg_cost
		FROM stock_balances b
		JOIN items i ON i.id = b.item_id
		JOIN units_of_measure u ON u.id = i.unit_id
		JOIN storage_locations l ON l.id = b.location_id
		WHERE i.is_active = true
		  AND l.status = 'active'
		  AND (b.quantity = 0 OR (i.reorder_point > 0 AND b.quantity <= i.reorder_point))
	`
	var args []any
	if locationID != "" {
		args = append(args, locationID)
		query += fmt.Sprintf(" AND b.location_id = $%d", len(args))
	}
	query += " ORDER BY b.quantity ASC, i.name ASC"

	rows, err := db.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("query low stock alerts: %w", err)
	}
	defer rows.Close()

	out := make([]invdomain.LowStockAlert, 0)
	for rows.Next() {
		var a invdomain.LowStockAlert
		var qtyStr, minStr, reoStr string
		if err := rows.Scan(
			&a.ItemID, &a.ItemSKU, &a.ItemName, &a.UnitCode, &a.LocationID, &a.LocationName,
			&qtyStr, &minStr, &reoStr, &a.AvgCost,
		); err != nil {
			return nil, fmt.Errorf("scan low stock alert: %w", err)
		}
		if q, err := invdomain.ParseQuantity(qtyStr); err == nil {
			a.Quantity = q
		}
		if q, err := invdomain.ParseQuantity(minStr); err == nil {
			a.MinStock = q
		}
		if q, err := invdomain.ParseQuantity(reoStr); err == nil {
			a.ReorderPoint = q
		}
		if a.ReorderPoint > a.Quantity {
			a.Deficit = a.ReorderPoint.Sub(a.Quantity)
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

func (r *QueryRepository) GetValuation(ctx context.Context, locationID string) (invdomain.ValuationReport, error) {
	db := dbFromCtx(ctx, r.pool)
	query := `
		SELECT b.item_id, i.sku, i.name, b.location_id, l.name, b.quantity::text, b.avg_cost
		FROM stock_balances b
		JOIN items i ON i.id = b.item_id
		JOIN storage_locations l ON l.id = b.location_id
		WHERE b.quantity > 0
	`
	var args []any
	if locationID != "" {
		args = append(args, locationID)
		query += fmt.Sprintf(" AND b.location_id = $%d", len(args))
	}
	query += " ORDER BY l.name ASC, i.name ASC"

	rows, err := db.Query(ctx, query, args...)
	if err != nil {
		return invdomain.ValuationReport{}, fmt.Errorf("query valuation: %w", err)
	}
	defer rows.Close()

	rep := invdomain.ValuationReport{Lines: make([]invdomain.ValuationItem, 0)}
	for rows.Next() {
		var line invdomain.ValuationItem
		var qtyStr string
		if err := rows.Scan(&line.ItemID, &line.ItemSKU, &line.ItemName, &line.LocationID, &line.LocationName, &qtyStr, &line.AvgCost); err != nil {
			return invdomain.ValuationReport{}, fmt.Errorf("scan valuation item: %w", err)
		}
		if q, err := invdomain.ParseQuantity(qtyStr); err == nil {
			line.Quantity = q
		}
		line.TotalValue = line.Quantity.MulUnitCost(line.AvgCost)
		rep.TotalValue += line.TotalValue
		rep.Lines = append(rep.Lines, line)
	}
	return rep, rows.Err()
}

func (r *QueryRepository) GetConsumption(ctx context.Context, filter application.ConsumptionFilter) ([]invdomain.ConsumptionSummaryRow, error) {
	db := dbFromCtx(ctx, r.pool)
	groupCol := "d.reason_code"
	switch filter.GroupBy {
	case "location", "location_id":
		groupCol = "l.name"
	case "item", "item_id":
		groupCol = "i.name"
	}

	query := fmt.Sprintf(`
		SELECT %s AS group_key,
		       COUNT(*)::int,
		       COALESCE(SUM(m.quantity), 0)::text,
		       COALESCE(SUM(m.total_cost), 0)::bigint
		FROM stock_movements m
		JOIN inventory_documents d ON d.id = m.document_id
		JOIN storage_locations l ON l.id = m.location_id
		JOIN items i ON i.id = m.item_id
		WHERE m.direction = 'out'
		  AND d.type IN ('issue', 'adjustment')
	`, groupCol)

	var args []any
	if filter.From != nil {
		args = append(args, *filter.From)
		query += fmt.Sprintf(" AND m.occurred_at >= $%d", len(args))
	}
	if filter.To != nil {
		args = append(args, *filter.To)
		query += fmt.Sprintf(" AND m.occurred_at <= $%d", len(args))
	}
	query += fmt.Sprintf(" GROUP BY %s ORDER BY COALESCE(SUM(m.total_cost), 0) DESC", groupCol)

	rows, err := db.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("query consumption: %w", err)
	}
	defer rows.Close()

	out := make([]invdomain.ConsumptionSummaryRow, 0)
	for rows.Next() {
		var row invdomain.ConsumptionSummaryRow
		var qtyStr string
		if err := rows.Scan(&row.GroupKey, &row.Movements, &qtyStr, &row.TotalCost); err != nil {
			return nil, fmt.Errorf("scan consumption row: %w", err)
		}
		if q, err := invdomain.ParseQuantity(qtyStr); err == nil {
			row.TotalQuantity = q
		}
		out = append(out, row)
	}
	return out, rows.Err()
}

func (r *QueryRepository) FindReconciliationMismatches(ctx context.Context) ([]invdomain.ReconciliationMismatch, error) {
	db := dbFromCtx(ctx, r.pool)
	rows, err := db.Query(ctx, `
		WITH ledger AS (
			SELECT item_id, location_id,
			       COALESCE(SUM(CASE WHEN direction = 'in' THEN quantity ELSE -quantity END), 0) AS net_qty
			FROM stock_movements
			GROUP BY item_id, location_id
		)
		SELECT COALESCE(b.item_id, l.item_id),
		       COALESCE(b.location_id, l.location_id),
		       COALESCE(b.quantity, 0)::text,
		       COALESCE(l.net_qty, 0)::text
		FROM stock_balances b
		FULL OUTER JOIN ledger l ON l.item_id = b.item_id AND l.location_id = b.location_id
		WHERE COALESCE(b.quantity, 0) <> COALESCE(l.net_qty, 0)
	`)
	if err != nil {
		return nil, fmt.Errorf("query reconciliation mismatches: %w", err)
	}
	defer rows.Close()

	out := make([]invdomain.ReconciliationMismatch, 0)
	for rows.Next() {
		var m invdomain.ReconciliationMismatch
		var storedStr, ledgerStr string
		if err := rows.Scan(&m.ItemID, &m.LocationID, &storedStr, &ledgerStr); err != nil {
			return nil, fmt.Errorf("scan reconciliation mismatch: %w", err)
		}
		if q, err := invdomain.ParseQuantity(storedStr); err == nil {
			m.StoredBalance = q
		}
		if q, err := invdomain.ParseQuantity(ledgerStr); err == nil {
			m.LedgerBalance = q
		}
		out = append(out, m)
	}
	return out, rows.Err()
}
