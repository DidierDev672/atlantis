package application

import (
	"context"
	"strings"

	invdomain "nexora-api-rest/internal/inventory/domain"
)

type CreateCountCmd struct {
	LocationID string
	Blind      bool
}

type CountLineInput struct {
	ItemID  string
	Counted invdomain.Quantity
}

func (s *Service) CreateCount(ctx context.Context, cmd CreateCountCmd) (invdomain.StockCount, error) {
	if strings.TrimSpace(cmd.LocationID) == "" {
		return invdomain.StockCount{}, invdomain.NewValidationProblem("location_id_required", "location_id is required")
	}

	var count invdomain.StockCount
	err := s.tx.WithinTx(ctx, func(txCtx context.Context) error {
		loc, err := s.catalogs.GetLocation(txCtx, cmd.LocationID)
		if err != nil {
			return err
		}
		if err := s.checkLocationAccess(txCtx, loc); err != nil {
			return err
		}

		balances, err := s.queries.ListStock(txCtx, StockFilter{LocationID: loc.ID, PageSize: 5000})
		if err != nil {
			return err
		}

		countID := s.ids.NewID("cnt")
		lines := make([]invdomain.StockCountLine, 0, len(balances))
		for _, b := range balances {
			expected := b.Quantity
			if cmd.Blind {
				expected = b.Quantity // stored internally, masked in DTO if Blind=true while open
			}
			lines = append(lines, invdomain.StockCountLine{
				CountID:    countID,
				ItemID:     b.ItemID,
				ItemSKU:    b.ItemSKU,
				ItemName:   b.ItemName,
				Expected:   expected,
				Counted:    0,
				Difference: expected.Sub(expected), // 0 until counted
			})
		}

		count = invdomain.StockCount{
			ID:         countID,
			LocationID: loc.ID,
			Status:     invdomain.StockCountOpen,
			Blind:      cmd.Blind,
			CountedBy:  s.actorID(txCtx, ""),
			Lines:      lines,
			CreatedAt:  s.clock.Now(),
		}
		if err := s.docs.SaveCount(txCtx, count); err != nil {
			return err
		}
		if len(lines) > 0 {
			if err := s.docs.UpsertCountLines(txCtx, countID, lines); err != nil {
				return err
			}
		}
		return nil
	})
	return count, err
}

func (s *Service) SetCountLines(ctx context.Context, countID string, inputs []CountLineInput) (invdomain.StockCount, error) {
	if len(inputs) == 0 {
		return invdomain.StockCount{}, invdomain.NewValidationProblem("empty_lines", "at least one count line is required")
	}

	var updated invdomain.StockCount
	err := s.tx.WithinTx(ctx, func(txCtx context.Context) error {
		count, err := s.docs.GetCount(txCtx, countID)
		if err != nil {
			return err
		}
		if count.Status != invdomain.StockCountOpen {
			return invdomain.NewConflictError("count_already_closed", "stock count is no longer open")
		}

		existingByItem := make(map[string]invdomain.StockCountLine, len(count.Lines))
		for _, l := range count.Lines {
			existingByItem[l.ItemID] = l
		}

		keys := make([]invdomain.BalanceKey, 0, len(inputs))
		for _, in := range inputs {
			if in.Counted < 0 {
				return invdomain.NewInvalidQuantityError("counted quantity cannot be negative")
			}
			if _, err := s.catalogs.GetItem(txCtx, in.ItemID); err != nil {
				return err
			}
			keys = append(keys, invdomain.BalanceKey{ItemID: in.ItemID, LocationID: count.LocationID})
		}

		balances, err := s.docs.LockBalances(txCtx, sortBalanceKeys(keys))
		if err != nil {
			return err
		}

		toUpsert := make([]invdomain.StockCountLine, 0, len(inputs))
		for _, in := range inputs {
			expected := balances[invdomain.BalanceKey{ItemID: in.ItemID, LocationID: count.LocationID}].Quantity
			if existing, ok := existingByItem[in.ItemID]; ok {
				expected = existing.Expected
			}
			toUpsert = append(toUpsert, invdomain.StockCountLine{
				CountID:    count.ID,
				ItemID:     in.ItemID,
				Expected:   expected,
				Counted:    in.Counted,
				Difference: in.Counted.Sub(expected),
			})
		}

		if err := s.docs.UpsertCountLines(txCtx, count.ID, toUpsert); err != nil {
			return err
		}
		reloaded, err := s.docs.GetCount(txCtx, count.ID)
		if err != nil {
			return err
		}
		updated = reloaded
		return nil
	})
	return updated, err
}

func (s *Service) CloseCount(ctx context.Context, countID string) (invdomain.StockCount, error) {
	var closed invdomain.StockCount
	err := s.tx.WithinTx(ctx, func(txCtx context.Context) error {
		count, err := s.docs.GetCount(txCtx, countID)
		if err != nil {
			return err
		}
		if count.Status != invdomain.StockCountOpen {
			return invdomain.NewConflictError("count_already_closed", "stock count is already closed")
		}

		adjLines := make([]invdomain.DocumentLine, 0)
		now := s.clock.Now()
		actor := s.actorID(txCtx, "")
		adjDocID := s.ids.NewID("doc")

		lineNo := 1
		for _, l := range count.Lines {
			diff := l.Counted.Sub(l.Expected)
			if diff == 0 {
				continue
			}
			dir := invdomain.MovementIn
			qty := diff
			if diff < 0 {
				dir = invdomain.MovementOut
				qty = -diff
			}
			adjLines = append(adjLines, invdomain.DocumentLine{
				ID:         s.ids.NewID("dln"),
				DocumentID: adjDocID,
				LineNo:     lineNo,
				ItemID:     l.ItemID,
				Quantity:   qty,
				Notes:      string(dir) + ":count_difference",
			})
			lineNo++
		}

		if len(adjLines) > 0 {
			refType := "stock_count"
			adjDoc := invdomain.Document{
				ID:               adjDocID,
				Number:           s.generateDocNumber(invdomain.DocumentTypeAdjustment, now),
				Type:             invdomain.DocumentTypeAdjustment,
				Status:           invdomain.DocumentStatusDraft,
				FromLocationID:   &count.LocationID,
				ToLocationID:     &count.LocationID,
				ReasonCode:       "count_difference",
				ReferenceType:    &refType,
				ReferenceID:      &count.ID,
				Notes:            "Generated from physical stock count",
				RequiresApproval: true,
				CreatedBy:        actor,
				Lines:            adjLines,
				CreatedAt:        now,
				UpdatedAt:        now,
			}
			if err := s.docs.SaveDocument(txCtx, adjDoc); err != nil {
				return err
			}
			count.AdjustmentDocumentID = &adjDoc.ID
		}

		count.Status = invdomain.StockCountClosed
		count.ClosedAt = &now
		if err := s.docs.CloseCount(txCtx, count); err != nil {
			return err
		}
		closed = count
		return nil
	})
	return closed, err
}

func (s *Service) GetCount(ctx context.Context, countID string) (invdomain.StockCount, error) {
	return s.docs.GetCount(ctx, countID)
}
