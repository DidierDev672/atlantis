package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"nexora-api-rest/internal/inventory/application"
	invdomain "nexora-api-rest/internal/inventory/domain"
)

type DocumentRepository struct {
	pool *pgxpool.Pool
}

func NewDocumentRepository(pool *pgxpool.Pool) *DocumentRepository {
	return &DocumentRepository{pool: pool}
}

var _ application.DocumentStore = (*DocumentRepository)(nil)

func (r *DocumentRepository) FindByIdempotencyKey(ctx context.Context, key string) (invdomain.Document, bool, error) {
	db := dbFromCtx(ctx, r.pool)
	var id string
	err := db.QueryRow(ctx, `SELECT id FROM inventory_documents WHERE idempotency_key = $1`, key).Scan(&id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return invdomain.Document{}, false, nil
		}
		return invdomain.Document{}, false, fmt.Errorf("query document by idempotency key: %w", err)
	}
	doc, err := r.GetDocument(ctx, id)
	if err != nil {
		return invdomain.Document{}, false, err
	}
	return doc, true, nil
}

func (r *DocumentRepository) GetDocument(ctx context.Context, id string) (invdomain.Document, error) {
	db := dbFromCtx(ctx, r.pool)
	var doc invdomain.Document
	var typeStr, statusStr string
	err := db.QueryRow(ctx, `
		SELECT id, number, type, status, supplier_id, from_location_id, to_location_id,
		       reason_code, reference_type, reference_id, reference_number, notes,
		       idempotency_key, requires_approval, voided_document_id,
		       created_by, approved_by, posted_by, posted_at, created_at, updated_at
		FROM inventory_documents
		WHERE id = $1
	`, id).Scan(
		&doc.ID, &doc.Number, &typeStr, &statusStr,
		&doc.SupplierID, &doc.FromLocationID, &doc.ToLocationID,
		&doc.ReasonCode, &doc.ReferenceType, &doc.ReferenceID, &doc.ReferenceNumber, &doc.Notes,
		&doc.IdempotencyKey, &doc.RequiresApproval, &doc.VoidedDocumentID,
		&doc.CreatedBy, &doc.ApprovedBy, &doc.PostedBy, &doc.PostedAt, &doc.CreatedAt, &doc.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return invdomain.Document{}, invdomain.NewNotFoundError("document_not_found", "inventory document not found")
		}
		return invdomain.Document{}, fmt.Errorf("get inventory_document: %w", err)
	}
	doc.Type = invdomain.DocumentType(typeStr)
	doc.Status = invdomain.DocumentStatus(statusStr)

	lines, err := r.loadLines(ctx, db, doc.ID)
	if err != nil {
		return invdomain.Document{}, err
	}
	doc.Lines = lines
	return doc, nil
}

func (r *DocumentRepository) loadLines(ctx context.Context, db DBTX, docID string) ([]invdomain.DocumentLine, error) {
	rows, err := db.Query(ctx, `
		SELECT id, document_id, line_no, item_id, quantity::text, received_quantity::text,
		       discrepancy::text, unit_cost, total_cost, lot_code, notes
		FROM inventory_document_lines
		WHERE document_id = $1
		ORDER BY line_no ASC
	`, docID)
	if err != nil {
		return nil, fmt.Errorf("query document lines: %w", err)
	}
	defer rows.Close()

	lines := make([]invdomain.DocumentLine, 0)
	for rows.Next() {
		var l invdomain.DocumentLine
		var qtyStr, discStr string
		var recvStr *string
		if err := rows.Scan(
			&l.ID, &l.DocumentID, &l.LineNo, &l.ItemID,
			&qtyStr, &recvStr, &discStr, &l.UnitCost, &l.TotalCost, &l.LotCode, &l.Notes,
		); err != nil {
			return nil, fmt.Errorf("scan document line: %w", err)
		}
		if q, err := invdomain.ParseQuantity(qtyStr); err == nil {
			l.Quantity = q
		}
		if recvStr != nil {
			if q, err := invdomain.ParseQuantity(*recvStr); err == nil {
				l.ReceivedQuantity = &q
			}
		}
		if q, err := invdomain.ParseQuantity(discStr); err == nil {
			l.Discrepancy = q
		}
		lines = append(lines, l)
	}
	return lines, rows.Err()
}

func (r *DocumentRepository) ListDocuments(ctx context.Context, filter application.DocumentFilter) ([]invdomain.Document, error) {
	db := dbFromCtx(ctx, r.pool)
	query := `
		SELECT id, number, type, status, supplier_id, from_location_id, to_location_id,
		       reason_code, reference_type, reference_id, reference_number, notes,
		       idempotency_key, requires_approval, voided_document_id,
		       created_by, approved_by, posted_by, posted_at, created_at, updated_at
		FROM inventory_documents WHERE 1=1`
	var args []any
	if filter.Type != "" {
		args = append(args, filter.Type)
		query += fmt.Sprintf(" AND type = $%d", len(args))
	}
	if filter.Status != "" {
		args = append(args, filter.Status)
		query += fmt.Sprintf(" AND status = $%d", len(args))
	}
	if filter.LocationID != "" {
		args = append(args, filter.LocationID)
		idx := len(args)
		query += fmt.Sprintf(" AND (from_location_id = $%d OR to_location_id = $%d)", idx, idx)
	}
	limit := filter.Limit
	if limit <= 0 {
		limit = 50
	}
	args = append(args, limit)
	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d", len(args))

	rows, err := db.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("list inventory_documents: %w", err)
	}
	defer rows.Close()

	docs := make([]invdomain.Document, 0)
	for rows.Next() {
		var doc invdomain.Document
		var typeStr, statusStr string
		if err := rows.Scan(
			&doc.ID, &doc.Number, &typeStr, &statusStr,
			&doc.SupplierID, &doc.FromLocationID, &doc.ToLocationID,
			&doc.ReasonCode, &doc.ReferenceType, &doc.ReferenceID, &doc.ReferenceNumber, &doc.Notes,
			&doc.IdempotencyKey, &doc.RequiresApproval, &doc.VoidedDocumentID,
			&doc.CreatedBy, &doc.ApprovedBy, &doc.PostedBy, &doc.PostedAt, &doc.CreatedAt, &doc.UpdatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan inventory_document: %w", err)
		}
		doc.Type = invdomain.DocumentType(typeStr)
		doc.Status = invdomain.DocumentStatus(statusStr)
		docs = append(docs, doc)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	for i := range docs {
		lines, err := r.loadLines(ctx, db, docs[i].ID)
		if err != nil {
			return nil, err
		}
		docs[i].Lines = lines
	}
	return docs, nil
}

func (r *DocumentRepository) SaveDocument(ctx context.Context, doc invdomain.Document) error {
	db := dbFromCtx(ctx, r.pool)
	_, err := db.Exec(ctx, `
		INSERT INTO inventory_documents (
			id, number, type, status, supplier_id, from_location_id, to_location_id,
			reason_code, reference_type, reference_id, reference_number, notes,
			idempotency_key, requires_approval, voided_document_id,
			created_by, approved_by, posted_by, posted_at, created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7,
			$8, $9, $10, $11, $12,
			$13, $14, $15,
			$16, $17, $18, $19, $20, $21
		)
	`,
		doc.ID, doc.Number, string(doc.Type), string(doc.Status),
		doc.SupplierID, doc.FromLocationID, doc.ToLocationID,
		doc.ReasonCode, doc.ReferenceType, doc.ReferenceID, doc.ReferenceNumber, doc.Notes,
		doc.IdempotencyKey, doc.RequiresApproval, doc.VoidedDocumentID,
		doc.CreatedBy, doc.ApprovedBy, doc.PostedBy, doc.PostedAt, doc.CreatedAt, doc.UpdatedAt,
	)
	if err != nil {
		return fmt.Errorf("insert inventory_document: %w", err)
	}

	for _, l := range doc.Lines {
		var recvParam *string
		if l.ReceivedQuantity != nil {
			s := l.ReceivedQuantity.SQLString()
			recvParam = &s
		}
		_, err := db.Exec(ctx, `
			INSERT INTO inventory_document_lines (
				id, document_id, line_no, item_id, quantity, received_quantity, discrepancy, unit_cost, total_cost, lot_code, notes
			) VALUES ($1, $2, $3, $4, $5::numeric, $6::numeric, $7::numeric, $8, $9, $10, $11)
		`,
			l.ID, doc.ID, l.LineNo, l.ItemID,
			l.Quantity.SQLString(), recvParam, l.Discrepancy.SQLString(),
			l.UnitCost, l.TotalCost, l.LotCode, l.Notes,
		)
		if err != nil {
			return fmt.Errorf("insert inventory_document_line: %w", err)
		}
	}
	return nil
}

func (r *DocumentRepository) UpdateDocumentStatus(ctx context.Context, doc invdomain.Document) error {
	db := dbFromCtx(ctx, r.pool)
	_, err := db.Exec(ctx, `
		UPDATE inventory_documents
		SET status = $2, approved_by = $3, posted_by = $4, posted_at = $5, notes = $6, updated_at = $7
		WHERE id = $1
	`, doc.ID, string(doc.Status), doc.ApprovedBy, doc.PostedBy, doc.PostedAt, doc.Notes, doc.UpdatedAt)
	if err != nil {
		return fmt.Errorf("update inventory_document status: %w", err)
	}
	return nil
}

func (r *DocumentRepository) UpdateDocumentLinesReceipt(ctx context.Context, docID string, lines []invdomain.DocumentLine) error {
	db := dbFromCtx(ctx, r.pool)
	for _, l := range lines {
		var recvParam *string
		if l.ReceivedQuantity != nil {
			s := l.ReceivedQuantity.SQLString()
			recvParam = &s
		}
		_, err := db.Exec(ctx, `
			UPDATE inventory_document_lines
			SET received_quantity = $2::numeric,
			    discrepancy = $3::numeric,
			    unit_cost = $4,
			    total_cost = $5
			WHERE id = $1 AND document_id = $6
		`, l.ID, recvParam, l.Discrepancy.SQLString(), l.UnitCost, l.TotalCost, docID)
		if err != nil {
			return fmt.Errorf("update document line receipt: %w", err)
		}
	}
	return nil
}

// LockBalances executes SELECT ... FOR UPDATE on stock_balances in the exact deterministic order
// passed by keys to prevent deadlocks between concurrent transactions.
func (r *DocumentRepository) LockBalances(
	ctx context.Context,
	keys []invdomain.BalanceKey,
) (map[invdomain.BalanceKey]invdomain.StockBalance, error) {
	db := dbFromCtx(ctx, r.pool)
	result := make(map[invdomain.BalanceKey]invdomain.StockBalance, len(keys))
	for _, k := range keys {
		// Ensure row exists before locking so concurrent first-time inserts serialize safely
		_, err := db.Exec(ctx, `
			INSERT INTO stock_balances (item_id, location_id, quantity, reserved, avg_cost, version, updated_at)
			VALUES ($1, $2, 0.000, 0.000, 0, 0, now())
			ON CONFLICT (item_id, location_id) DO NOTHING
		`, k.ItemID, k.LocationID)
		if err != nil {
			return nil, fmt.Errorf("ensure balance row before lock: %w", err)
		}

		var bal invdomain.StockBalance
		var qtyStr, resStr string
		err = db.QueryRow(ctx, `
			SELECT item_id, location_id, quantity::text, reserved::text, avg_cost, version, updated_at
			FROM stock_balances
			WHERE item_id = $1 AND location_id = $2
			FOR UPDATE
		`, k.ItemID, k.LocationID).Scan(
			&bal.ItemID, &bal.LocationID, &qtyStr, &resStr, &bal.AvgCost, &bal.Version, &bal.UpdatedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("lock balance (%s, %s): %w", k.ItemID, k.LocationID, err)
		}
		if q, err := invdomain.ParseQuantity(qtyStr); err == nil {
			bal.Quantity = q
		}
		if q, err := invdomain.ParseQuantity(resStr); err == nil {
			bal.Reserved = q
		}
		result[k] = bal
	}
	return result, nil
}

func (r *DocumentRepository) UpsertBalance(ctx context.Context, bal invdomain.StockBalance) error {
	db := dbFromCtx(ctx, r.pool)
	_, err := db.Exec(ctx, `
		INSERT INTO stock_balances (item_id, location_id, quantity, reserved, avg_cost, version, updated_at)
		VALUES ($1, $2, $3::numeric, $4::numeric, $5, $6, $7)
		ON CONFLICT (item_id, location_id) DO UPDATE
		SET quantity = EXCLUDED.quantity,
		    reserved = EXCLUDED.reserved,
		    avg_cost = EXCLUDED.avg_cost,
		    version = EXCLUDED.version,
		    updated_at = EXCLUDED.updated_at
	`, bal.ItemID, bal.LocationID, bal.Quantity.SQLString(), bal.Reserved.SQLString(), bal.AvgCost, bal.Version, bal.UpdatedAt)
	if err != nil {
		return fmt.Errorf("upsert stock_balance: %w", err)
	}
	return nil
}

func (r *DocumentRepository) InsertMovement(ctx context.Context, mov invdomain.StockMovement) error {
	db := dbFromCtx(ctx, r.pool)
	_, err := db.Exec(ctx, `
		INSERT INTO stock_movements (
			id, document_id, item_id, location_id, direction, quantity, unit_cost, total_cost, balance_after, lot_id, occurred_at, created_by
		) VALUES ($1, $2, $3, $4, $5, $6::numeric, $7, $8, $9::numeric, $10, $11, $12)
	`,
		mov.ID, mov.DocumentID, mov.ItemID, mov.LocationID, string(mov.Direction),
		mov.Quantity.SQLString(), mov.UnitCost, mov.TotalCost, mov.BalanceAfter.SQLString(),
		mov.LotID, mov.OccurredAt, mov.CreatedBy,
	)
	if err != nil {
		return fmt.Errorf("insert stock_movement: %w", err)
	}
	return nil
}

func (r *DocumentRepository) ListMovementsByDocument(ctx context.Context, docID string) ([]invdomain.StockMovement, error) {
	db := dbFromCtx(ctx, r.pool)
	rows, err := db.Query(ctx, `
		SELECT id, document_id, item_id, location_id, direction, quantity::text, unit_cost, total_cost, balance_after::text, lot_id, occurred_at, created_by
		FROM stock_movements
		WHERE document_id = $1
		ORDER BY occurred_at ASC, id ASC
	`, docID)
	if err != nil {
		return nil, fmt.Errorf("list movements by document: %w", err)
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
			return nil, fmt.Errorf("scan movement: %w", err)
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

func (r *DocumentRepository) SaveCount(ctx context.Context, count invdomain.StockCount) error {
	db := dbFromCtx(ctx, r.pool)
	_, err := db.Exec(ctx, `
		INSERT INTO stock_counts (id, location_id, status, blind, counted_by, approved_by, adjustment_document_id, created_at, closed_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
	`, count.ID, count.LocationID, string(count.Status), count.Blind, count.CountedBy, count.ApprovedBy, count.AdjustmentDocumentID, count.CreatedAt, count.ClosedAt)
	if err != nil {
		return fmt.Errorf("insert stock_count: %w", err)
	}
	return nil
}

func (r *DocumentRepository) GetCount(ctx context.Context, id string) (invdomain.StockCount, error) {
	db := dbFromCtx(ctx, r.pool)
	var c invdomain.StockCount
	var statusStr string
	err := db.QueryRow(ctx, `
		SELECT id, location_id, status, blind, counted_by, approved_by, adjustment_document_id, created_at, closed_at
		FROM stock_counts WHERE id = $1
	`, id).Scan(&c.ID, &c.LocationID, &statusStr, &c.Blind, &c.CountedBy, &c.ApprovedBy, &c.AdjustmentDocumentID, &c.CreatedAt, &c.ClosedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return invdomain.StockCount{}, invdomain.NewNotFoundError("count_not_found", "stock count not found")
		}
		return invdomain.StockCount{}, fmt.Errorf("get stock_count: %w", err)
	}
	c.Status = invdomain.StockCountStatus(statusStr)

	rows, err := db.Query(ctx, `
		SELECT l.count_id, l.item_id, i.sku, i.name, l.expected::text, l.counted::text, l.difference::text
		FROM stock_count_lines l
		JOIN items i ON i.id = l.item_id
		WHERE l.count_id = $1
		ORDER BY i.name ASC
	`, c.ID)
	if err != nil {
		return invdomain.StockCount{}, fmt.Errorf("query count lines: %w", err)
	}
	defer rows.Close()

	c.Lines = make([]invdomain.StockCountLine, 0)
	for rows.Next() {
		var l invdomain.StockCountLine
		var expStr, cntStr, diffStr string
		if err := rows.Scan(&l.CountID, &l.ItemID, &l.ItemSKU, &l.ItemName, &expStr, &cntStr, &diffStr); err != nil {
			return invdomain.StockCount{}, fmt.Errorf("scan count line: %w", err)
		}
		if q, err := invdomain.ParseQuantity(expStr); err == nil {
			l.Expected = q
		}
		if q, err := invdomain.ParseQuantity(cntStr); err == nil {
			l.Counted = q
		}
		if q, err := invdomain.ParseQuantity(diffStr); err == nil {
			l.Difference = q
		}
		c.Lines = append(c.Lines, l)
	}
	return c, rows.Err()
}

func (r *DocumentRepository) UpsertCountLines(ctx context.Context, countID string, lines []invdomain.StockCountLine) error {
	db := dbFromCtx(ctx, r.pool)
	for _, l := range lines {
		_, err := db.Exec(ctx, `
			INSERT INTO stock_count_lines (count_id, item_id, expected, counted, difference)
			VALUES ($1, $2, $3::numeric, $4::numeric, $5::numeric)
			ON CONFLICT (count_id, item_id) DO UPDATE
			SET counted = EXCLUDED.counted,
			    difference = EXCLUDED.difference
		`, countID, l.ItemID, l.Expected.SQLString(), l.Counted.SQLString(), l.Difference.SQLString())
		if err != nil {
			return fmt.Errorf("upsert stock_count_line: %w", err)
		}
	}
	return nil
}

func (r *DocumentRepository) CloseCount(ctx context.Context, count invdomain.StockCount) error {
	db := dbFromCtx(ctx, r.pool)
	_, err := db.Exec(ctx, `
		UPDATE stock_counts
		SET status = $2, adjustment_document_id = $3, closed_at = $4
		WHERE id = $1
	`, count.ID, string(count.Status), count.AdjustmentDocumentID, count.ClosedAt)
	if err != nil {
		return fmt.Errorf("close stock_count: %w", err)
	}
	return nil
}

func (r *DocumentRepository) AppendOutbox(ctx context.Context, event invdomain.OutboxEvent) error {
	db := dbFromCtx(ctx, r.pool)
	payloadJSON, err := json.Marshal(event.Payload)
	if err != nil {
		return fmt.Errorf("marshal outbox payload: %w", err)
	}
	_, err = db.Exec(ctx, `
		INSERT INTO inventory_outbox (id, event_type, aggregate_id, payload, idempotency_key, status, created_at)
		VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7)
	`, event.ID, event.EventType, event.AggregateID, string(payloadJSON), event.IdempotencyKey, event.Status, event.CreatedAt)
	if err != nil {
		return fmt.Errorf("insert inventory_outbox: %w", err)
	}
	return nil
}
