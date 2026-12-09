package application

import (
	"context"
	"strings"

	invdomain "nexora-api-rest/internal/inventory/domain"
)

type CreateTransferCmd struct {
	IdempotencyKey string
	FromLocationID string
	ToLocationID   string
	ReasonCode     string
	Notes          string
	Lines          []IssueLineCmd
}

type ReceiveLineCmd struct {
	ItemID           string
	ReceivedQuantity invdomain.Quantity
}

type ReceiveTransferCmd struct {
	DocumentID string
	Notes      string
	Lines      []ReceiveLineCmd
}

func (s *Service) CreateTransfer(ctx context.Context, cmd CreateTransferCmd) (invdomain.Document, bool, error) {
	if len(cmd.Lines) == 0 {
		return invdomain.Document{}, false, invdomain.NewValidationProblem("empty_lines", "at least one line is required")
	}
	if strings.TrimSpace(cmd.FromLocationID) == "" || strings.TrimSpace(cmd.ToLocationID) == "" {
		return invdomain.Document{}, false, invdomain.NewValidationProblem("locations_required", "from_location_id and to_location_id are required")
	}
	if strings.TrimSpace(cmd.FromLocationID) == strings.TrimSpace(cmd.ToLocationID) {
		return invdomain.Document{}, false, invdomain.NewValidationProblem("same_location", "from_location_id and to_location_id must differ")
	}
	reasonCode := strings.TrimSpace(cmd.ReasonCode)
	if reasonCode == "" {
		reasonCode = "restock"
	}

	var result invdomain.Document
	var isDuplicate bool

	err := s.tx.WithinTx(ctx, func(txCtx context.Context) error {
		if idemp := strings.TrimSpace(cmd.IdempotencyKey); idemp != "" {
			if existing, ok, err := s.docs.FindByIdempotencyKey(txCtx, idemp); err != nil {
				return err
			} else if ok {
				result = existing
				isDuplicate = true
				return nil
			}
		}

		fromLoc, err := s.catalogs.GetLocation(txCtx, cmd.FromLocationID)
		if err != nil {
			return err
		}
		if err := s.checkLocationAccess(txCtx, fromLoc); err != nil {
			return err
		}
		toLoc, err := s.catalogs.GetLocation(txCtx, cmd.ToLocationID)
		if err != nil {
			return err
		}
		if err := s.checkLocationAccess(txCtx, toLoc); err != nil {
			return err
		}

		now := s.clock.Now()
		actor := s.actorID(txCtx, "")
		docID := s.ids.NewID("doc")

		var idempPtr *string
		if k := strings.TrimSpace(cmd.IdempotencyKey); k != "" {
			idempPtr = &k
		}

		lines := make([]invdomain.DocumentLine, 0, len(cmd.Lines))
		for i, line := range cmd.Lines {
			item, err := s.catalogs.GetItem(txCtx, line.ItemID)
			if err != nil {
				return err
			}
			unit, err := s.catalogs.GetUnit(txCtx, item.UnitID)
			if err != nil {
				return err
			}
			if err := invdomain.ValidateQuantityRule(line.Quantity, unit.AllowsDecimals, item.Name); err != nil {
				return err
			}
			lines = append(lines, invdomain.DocumentLine{
				ID:         s.ids.NewID("dln"),
				DocumentID: docID,
				LineNo:     i + 1,
				ItemID:     item.ID,
				Quantity:   line.Quantity,
				Notes:      strings.TrimSpace(line.Notes),
			})
		}

		doc := invdomain.Document{
			ID:             docID,
			Number:         s.generateDocNumber(invdomain.DocumentTypeTransfer, now),
			Type:           invdomain.DocumentTypeTransfer,
			Status:         invdomain.DocumentStatusDraft,
			FromLocationID: &fromLoc.ID,
			ToLocationID:   &toLoc.ID,
			ReasonCode:     reasonCode,
			Notes:          strings.TrimSpace(cmd.Notes),
			IdempotencyKey: idempPtr,
			CreatedBy:      actor,
			Lines:          lines,
			CreatedAt:      now,
			UpdatedAt:      now,
		}

		if err := s.docs.SaveDocument(txCtx, doc); err != nil {
			return err
		}
		result = doc
		return nil
	})
	if err != nil {
		return invdomain.Document{}, false, err
	}
	return result, isDuplicate, nil
}

func (s *Service) DispatchTransfer(ctx context.Context, documentID string) (invdomain.Document, error) {
	var result invdomain.Document
	err := s.tx.WithinTx(ctx, func(txCtx context.Context) error {
		doc, err := s.docs.GetDocument(txCtx, documentID)
		if err != nil {
			return err
		}
		if doc.Type != invdomain.DocumentTypeTransfer || doc.Status != invdomain.DocumentStatusDraft {
			return invdomain.NewDocumentNotPostableError(doc.ID, string(doc.Status))
		}
		if doc.FromLocationID == nil {
			return invdomain.NewValidationProblem("missing_origin", "transfer is missing from_location_id")
		}
		loc, err := s.catalogs.GetLocation(txCtx, *doc.FromLocationID)
		if err != nil {
			return err
		}
		if err := s.checkLocationAccess(txCtx, loc); err != nil {
			return err
		}

		keys := make([]invdomain.BalanceKey, 0, len(doc.Lines))
		demanded := make(map[string]invdomain.Quantity)
		for _, l := range doc.Lines {
			keys = append(keys, invdomain.BalanceKey{ItemID: l.ItemID, LocationID: loc.ID})
			demanded[l.ItemID] = demanded[l.ItemID].Add(l.Quantity)
		}

		orderedKeys := sortBalanceKeys(keys)
		balances, err := s.docs.LockBalances(txCtx, orderedKeys)
		if err != nil {
			return err
		}

		for itemID, reqQty := range demanded {
			bal := balances[invdomain.BalanceKey{ItemID: itemID, LocationID: loc.ID}]
			if bal.Quantity < reqQty {
				return invdomain.NewInsufficientStockError(itemID, bal.Quantity, reqQty)
			}
		}

		now := s.clock.Now()
		actor := s.actorID(txCtx, "")
		movements := make([]invdomain.StockMovement, 0, len(doc.Lines))

		for idx := range doc.Lines {
			line := &doc.Lines[idx]
			k := invdomain.BalanceKey{ItemID: line.ItemID, LocationID: loc.ID}
			bal := balances[k]

			line.UnitCost = bal.AvgCost
			line.TotalCost = line.Quantity.MulUnitCost(bal.AvgCost)

			bal.Quantity = bal.Quantity.Sub(line.Quantity)
			bal.Version++
			bal.UpdatedAt = now
			balances[k] = bal

			movements = append(movements, invdomain.StockMovement{
				ID:           s.ids.NewID("mov"),
				DocumentID:   doc.ID,
				ItemID:       line.ItemID,
				LocationID:   loc.ID,
				Direction:    invdomain.MovementOut,
				Quantity:     line.Quantity,
				UnitCost:     line.UnitCost,
				TotalCost:    line.TotalCost,
				BalanceAfter: bal.Quantity,
				OccurredAt:   now,
				CreatedBy:    actor,
			})
		}

		doc.Status = invdomain.DocumentStatusInTransit
		doc.PostedBy = &actor
		doc.PostedAt = &now
		doc.UpdatedAt = now

		if err := s.docs.UpdateDocumentLinesReceipt(txCtx, doc.ID, doc.Lines); err != nil {
			return err
		}
		if err := s.docs.UpdateDocumentStatus(txCtx, doc); err != nil {
			return err
		}
		for _, k := range orderedKeys {
			if err := s.docs.UpsertBalance(txCtx, balances[k]); err != nil {
				return err
			}
		}
		for _, m := range movements {
			if err := s.docs.InsertMovement(txCtx, m); err != nil {
				return err
			}
		}

		if err := s.appendOutboxEvent(txCtx, "TransferDispatched", doc.ID, map[string]any{
			"document_id":      doc.ID,
			"document_number":  doc.Number,
			"from_location_id": doc.FromLocationID,
			"to_location_id":   doc.ToLocationID,
		}, nil); err != nil {
			return err
		}

		result = doc
		return nil
	})
	return result, err
}

func (s *Service) ReceiveTransfer(ctx context.Context, cmd ReceiveTransferCmd) (invdomain.Document, error) {
	var result invdomain.Document
	err := s.tx.WithinTx(ctx, func(txCtx context.Context) error {
		doc, err := s.docs.GetDocument(txCtx, cmd.DocumentID)
		if err != nil {
			return err
		}
		if doc.Type != invdomain.DocumentTypeTransfer || doc.Status != invdomain.DocumentStatusInTransit {
			return invdomain.NewDocumentNotPostableError(doc.ID, string(doc.Status))
		}
		if doc.ToLocationID == nil {
			return invdomain.NewValidationProblem("missing_destination", "transfer is missing to_location_id")
		}
		toLoc, err := s.catalogs.GetLocation(txCtx, *doc.ToLocationID)
		if err != nil {
			return err
		}
		if err := s.checkLocationAccess(txCtx, toLoc); err != nil {
			return err
		}

		recvByItem := make(map[string]invdomain.Quantity, len(cmd.Lines))
		for _, l := range cmd.Lines {
			recvByItem[l.ItemID] = l.ReceivedQuantity
		}

		keys := make([]invdomain.BalanceKey, 0, len(doc.Lines))
		for _, l := range doc.Lines {
			keys = append(keys, invdomain.BalanceKey{ItemID: l.ItemID, LocationID: toLoc.ID})
		}
		orderedKeys := sortBalanceKeys(keys)
		balances, err := s.docs.LockBalances(txCtx, orderedKeys)
		if err != nil {
			return err
		}

		now := s.clock.Now()
		actor := s.actorID(txCtx, "")
		movements := make([]invdomain.StockMovement, 0, len(doc.Lines))
		hasDiscrepancy := false

		for idx := range doc.Lines {
			line := &doc.Lines[idx]
			recvQty := line.Quantity
			if overrideQty, ok := recvByItem[line.ItemID]; ok {
				if overrideQty < 0 {
					return invdomain.NewInvalidQuantityError("received_quantity cannot be negative")
				}
				recvQty = overrideQty
			}
			recvCopy := recvQty
			line.ReceivedQuantity = &recvCopy
			line.Discrepancy = recvQty.Sub(line.Quantity)
			if line.Discrepancy != 0 {
				hasDiscrepancy = true
			}

			if recvQty > 0 {
				k := invdomain.BalanceKey{ItemID: line.ItemID, LocationID: toLoc.ID}
				bal := balances[k]
				bal.ItemID = line.ItemID
				bal.LocationID = toLoc.ID
				bal.AvgCost = invdomain.ComputeMovingWeightedAvgCost(bal.Quantity, bal.AvgCost, recvQty, line.UnitCost)
				bal.Quantity = bal.Quantity.Add(recvQty)
				bal.Version++
				bal.UpdatedAt = now
				balances[k] = bal

				movements = append(movements, invdomain.StockMovement{
					ID:           s.ids.NewID("mov"),
					DocumentID:   doc.ID,
					ItemID:       line.ItemID,
					LocationID:   toLoc.ID,
					Direction:    invdomain.MovementIn,
					Quantity:     recvQty,
					UnitCost:     line.UnitCost,
					TotalCost:    recvQty.MulUnitCost(line.UnitCost),
					BalanceAfter: bal.Quantity,
					OccurredAt:   now,
					CreatedBy:    actor,
				})
			}
		}

		doc.Status = invdomain.DocumentStatusReceived
		if strings.TrimSpace(cmd.Notes) != "" {
			doc.Notes = strings.TrimSpace(cmd.Notes)
		}
		doc.UpdatedAt = now

		if err := s.docs.UpdateDocumentLinesReceipt(txCtx, doc.ID, doc.Lines); err != nil {
			return err
		}
		if err := s.docs.UpdateDocumentStatus(txCtx, doc); err != nil {
			return err
		}
		for _, k := range orderedKeys {
			if bal, ok := balances[k]; ok && bal.Version > 0 {
				if err := s.docs.UpsertBalance(txCtx, bal); err != nil {
					return err
				}
			}
		}
		for _, m := range movements {
			if err := s.docs.InsertMovement(txCtx, m); err != nil {
				return err
			}
		}

		if hasDiscrepancy {
			if err := s.appendOutboxEvent(txCtx, "TransferDiscrepancyDetected", doc.ID, map[string]any{
				"document_id":    doc.ID,
				"to_location_id": toLoc.ID,
			}, nil); err != nil {
				return err
			}
		}

		result = doc
		return nil
	})
	return result, err
}

// CancelTransfer cancels an in-transit transfer and returns dispatched goods back to origin.
func (s *Service) CancelTransfer(ctx context.Context, documentID string) (invdomain.Document, error) {
	var result invdomain.Document
	err := s.tx.WithinTx(ctx, func(txCtx context.Context) error {
		doc, err := s.docs.GetDocument(txCtx, documentID)
		if err != nil {
			return err
		}
		if doc.Type != invdomain.DocumentTypeTransfer {
			return invdomain.NewDocumentNotPostableError(doc.ID, string(doc.Status))
		}
		if doc.Status == invdomain.DocumentStatusDraft {
			doc.Status = invdomain.DocumentStatusCanceled
			doc.UpdatedAt = s.clock.Now()
			if err := s.docs.UpdateDocumentStatus(txCtx, doc); err != nil {
				return err
			}
			result = doc
			return nil
		}
		if doc.Status != invdomain.DocumentStatusInTransit || doc.FromLocationID == nil {
			return invdomain.NewDocumentNotPostableError(doc.ID, string(doc.Status))
		}

		originID := *doc.FromLocationID
		keys := make([]invdomain.BalanceKey, 0, len(doc.Lines))
		for _, l := range doc.Lines {
			keys = append(keys, invdomain.BalanceKey{ItemID: l.ItemID, LocationID: originID})
		}
		orderedKeys := sortBalanceKeys(keys)
		balances, err := s.docs.LockBalances(txCtx, orderedKeys)
		if err != nil {
			return err
		}

		now := s.clock.Now()
		actor := s.actorID(txCtx, "")
		for _, l := range doc.Lines {
			k := invdomain.BalanceKey{ItemID: l.ItemID, LocationID: originID}
			bal := balances[k]
			bal.ItemID = l.ItemID
			bal.LocationID = originID
			bal.AvgCost = invdomain.ComputeMovingWeightedAvgCost(bal.Quantity, bal.AvgCost, l.Quantity, l.UnitCost)
			bal.Quantity = bal.Quantity.Add(l.Quantity)
			bal.Version++
			bal.UpdatedAt = now
			balances[k] = bal

			if err := s.docs.InsertMovement(txCtx, invdomain.StockMovement{
				ID:           s.ids.NewID("mov"),
				DocumentID:   doc.ID,
				ItemID:       l.ItemID,
				LocationID:   originID,
				Direction:    invdomain.MovementIn,
				Quantity:     l.Quantity,
				UnitCost:     l.UnitCost,
				TotalCost:    l.TotalCost,
				BalanceAfter: bal.Quantity,
				OccurredAt:   now,
				CreatedBy:    actor,
			}); err != nil {
				return err
			}
		}

		for _, k := range orderedKeys {
			if err := s.docs.UpsertBalance(txCtx, balances[k]); err != nil {
				return err
			}
		}

		doc.Status = invdomain.DocumentStatusCanceled
		doc.UpdatedAt = now
		if err := s.docs.UpdateDocumentStatus(txCtx, doc); err != nil {
			return err
		}
		result = doc
		return nil
	})
	return result, err
}
