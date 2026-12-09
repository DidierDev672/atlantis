package application

import (
	"context"
	"strings"

	invdomain "nexora-api-rest/internal/inventory/domain"
)

type AdjustmentLineCmd struct {
	ItemID    string
	Direction invdomain.MovementDirection // "in" or "out"
	Quantity  invdomain.Quantity
	UnitCost  int64
	Notes     string
}

type CreateAdjustmentCmd struct {
	IdempotencyKey string
	LocationID     string
	ReasonCode     string
	ReferenceType  *string
	ReferenceID    *string
	Notes          string
	Lines          []AdjustmentLineCmd
}

func (s *Service) CreateAdjustment(ctx context.Context, cmd CreateAdjustmentCmd) (invdomain.Document, bool, error) {
	if len(cmd.Lines) == 0 {
		return invdomain.Document{}, false, invdomain.NewValidationProblem("empty_lines", "at least one line is required")
	}
	if strings.TrimSpace(cmd.LocationID) == "" {
		return invdomain.Document{}, false, invdomain.NewValidationProblem("location_id_required", "location_id is required")
	}
	reasonCode := strings.TrimSpace(cmd.ReasonCode)
	if reasonCode == "" {
		reasonCode = "correction"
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

		loc, err := s.catalogs.GetLocation(txCtx, cmd.LocationID)
		if err != nil {
			return err
		}
		if err := s.checkLocationAccess(txCtx, loc); err != nil {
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
		for i, l := range cmd.Lines {
			if l.Direction != invdomain.MovementIn && l.Direction != invdomain.MovementOut {
				return invdomain.NewValidationProblem("invalid_direction", "line direction must be in or out")
			}
			item, err := s.catalogs.GetItem(txCtx, l.ItemID)
			if err != nil {
				return err
			}
			unit, err := s.catalogs.GetUnit(txCtx, item.UnitID)
			if err != nil {
				return err
			}
			if err := invdomain.ValidateQuantityRule(l.Quantity, unit.AllowsDecimals, item.Name); err != nil {
				return err
			}
			note := string(l.Direction)
			if strings.TrimSpace(l.Notes) != "" {
				note = string(l.Direction) + ":" + strings.TrimSpace(l.Notes)
			}
			lines = append(lines, invdomain.DocumentLine{
				ID:         s.ids.NewID("dln"),
				DocumentID: docID,
				LineNo:     i + 1,
				ItemID:     item.ID,
				Quantity:   l.Quantity,
				UnitCost:   l.UnitCost,
				TotalCost:  l.Quantity.MulUnitCost(l.UnitCost),
				Notes:      note,
			})
		}

		doc := invdomain.Document{
			ID:               docID,
			Number:           s.generateDocNumber(invdomain.DocumentTypeAdjustment, now),
			Type:             invdomain.DocumentTypeAdjustment,
			Status:           invdomain.DocumentStatusDraft,
			FromLocationID:   &loc.ID,
			ToLocationID:     &loc.ID,
			ReasonCode:       reasonCode,
			ReferenceType:    trimNullable(cmd.ReferenceType),
			ReferenceID:      trimNullable(cmd.ReferenceID),
			Notes:            strings.TrimSpace(cmd.Notes),
			IdempotencyKey:   idempPtr,
			RequiresApproval: true,
			CreatedBy:        actor,
			Lines:            lines,
			CreatedAt:        now,
			UpdatedAt:        now,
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

// ApproveDocument posts a draft adjustment or high-value write-off issue.
func (s *Service) ApproveDocument(ctx context.Context, documentID string) (invdomain.Document, error) {
	var result invdomain.Document
	err := s.tx.WithinTx(ctx, func(txCtx context.Context) error {
		doc, err := s.docs.GetDocument(txCtx, documentID)
		if err != nil {
			return err
		}
		if doc.Status != invdomain.DocumentStatusDraft {
			return invdomain.NewDocumentNotPostableError(doc.ID, string(doc.Status))
		}
		if doc.Type != invdomain.DocumentTypeAdjustment && doc.Type != invdomain.DocumentTypeIssue {
			return invdomain.NewDocumentNotPostableError(doc.ID, string(doc.Status))
		}

		var locationID string
		if doc.FromLocationID != nil {
			locationID = *doc.FromLocationID
		} else if doc.ToLocationID != nil {
			locationID = *doc.ToLocationID
		}
		loc, err := s.catalogs.GetLocation(txCtx, locationID)
		if err != nil {
			return err
		}
		if err := s.checkLocationAccess(txCtx, loc); err != nil {
			return err
		}

		keys := make([]invdomain.BalanceKey, 0, len(doc.Lines))
		for _, l := range doc.Lines {
			keys = append(keys, invdomain.BalanceKey{ItemID: l.ItemID, LocationID: loc.ID})
		}
		orderedKeys := sortBalanceKeys(keys)
		balances, err := s.docs.LockBalances(txCtx, orderedKeys)
		if err != nil {
			return err
		}

		now := s.clock.Now()
		actor := s.actorID(txCtx, "")
		movements := make([]invdomain.StockMovement, 0, len(doc.Lines))

		for _, l := range doc.Lines {
			dir := invdomain.MovementOut
			if doc.Type == invdomain.DocumentTypeAdjustment && strings.HasPrefix(l.Notes, "in") {
				dir = invdomain.MovementIn
			}

			k := invdomain.BalanceKey{ItemID: l.ItemID, LocationID: loc.ID}
			bal := balances[k]
			bal.ItemID = l.ItemID
			bal.LocationID = loc.ID

			unitCost := bal.AvgCost
			if dir == invdomain.MovementIn {
				if l.UnitCost > 0 {
					unitCost = l.UnitCost
				}
				bal.AvgCost = invdomain.ComputeMovingWeightedAvgCost(bal.Quantity, bal.AvgCost, l.Quantity, unitCost)
				bal.Quantity = bal.Quantity.Add(l.Quantity)
			} else {
				if bal.Quantity < l.Quantity {
					return invdomain.NewInsufficientStockError(l.ItemID, bal.Quantity, l.Quantity)
				}
				bal.Quantity = bal.Quantity.Sub(l.Quantity)
			}
			bal.Version++
			bal.UpdatedAt = now
			balances[k] = bal

			movements = append(movements, invdomain.StockMovement{
				ID:           s.ids.NewID("mov"),
				DocumentID:   doc.ID,
				ItemID:       l.ItemID,
				LocationID:   loc.ID,
				Direction:    dir,
				Quantity:     l.Quantity,
				UnitCost:     unitCost,
				TotalCost:    l.Quantity.MulUnitCost(unitCost),
				BalanceAfter: bal.Quantity,
				OccurredAt:   now,
				CreatedBy:    actor,
			})
		}

		doc.Status = invdomain.DocumentStatusPosted
		doc.ApprovedBy = &actor
		doc.PostedBy = &actor
		doc.PostedAt = &now
		doc.UpdatedAt = now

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

		eventType := "AdjustmentApproved"
		if doc.Type == invdomain.DocumentTypeIssue {
			eventType = "InventoryIssued"
		}
		if err := s.appendOutboxEvent(txCtx, eventType, doc.ID, map[string]any{
			"document_id":     doc.ID,
			"document_number": doc.Number,
			"approved_by":     actor,
		}, nil); err != nil {
			return err
		}

		result = doc
		return nil
	})
	return result, err
}

// VoidDocument reverses every ledger movement of a posted document without ever editing/deleting movements.
func (s *Service) VoidDocument(ctx context.Context, documentID, reason string) (invdomain.Document, error) {
	if strings.TrimSpace(reason) == "" {
		return invdomain.Document{}, invdomain.NewValidationProblem("void_reason_required", "reason is required to void a document")
	}

	var result invdomain.Document
	err := s.tx.WithinTx(ctx, func(txCtx context.Context) error {
		orig, err := s.docs.GetDocument(txCtx, documentID)
		if err != nil {
			return err
		}
		if orig.Status != invdomain.DocumentStatusPosted {
			return invdomain.NewDocumentNotPostableError(orig.ID, string(orig.Status))
		}

		origMovs, err := s.docs.ListMovementsByDocument(txCtx, orig.ID)
		if err != nil {
			return err
		}
		if len(origMovs) == 0 {
			return invdomain.NewDocumentNotPostableError(orig.ID, string(orig.Status))
		}

		keys := make([]invdomain.BalanceKey, 0, len(origMovs))
		for _, m := range origMovs {
			keys = append(keys, invdomain.BalanceKey{ItemID: m.ItemID, LocationID: m.LocationID})
		}
		orderedKeys := sortBalanceKeys(keys)
		balances, err := s.docs.LockBalances(txCtx, orderedKeys)
		if err != nil {
			return err
		}

		now := s.clock.Now()
		actor := s.actorID(txCtx, "")
		revDocID := s.ids.NewID("doc")

		revLines := make([]invdomain.DocumentLine, 0, len(origMovs))
		revMovs := make([]invdomain.StockMovement, 0, len(origMovs))

		for i, m := range origMovs {
			k := invdomain.BalanceKey{ItemID: m.ItemID, LocationID: m.LocationID}
			bal := balances[k]
			bal.ItemID = m.ItemID
			bal.LocationID = m.LocationID

			revDir := invdomain.MovementOut
			if m.Direction == invdomain.MovementOut {
				revDir = invdomain.MovementIn
				bal.AvgCost = invdomain.ComputeMovingWeightedAvgCost(bal.Quantity, bal.AvgCost, m.Quantity, m.UnitCost)
				bal.Quantity = bal.Quantity.Add(m.Quantity)
			} else {
				if bal.Quantity < m.Quantity {
					return invdomain.NewInsufficientStockError(m.ItemID, bal.Quantity, m.Quantity)
				}
				bal.Quantity = bal.Quantity.Sub(m.Quantity)
			}
			bal.Version++
			bal.UpdatedAt = now
			balances[k] = bal

			revLines = append(revLines, invdomain.DocumentLine{
				ID:         s.ids.NewID("dln"),
				DocumentID: revDocID,
				LineNo:     i + 1,
				ItemID:     m.ItemID,
				Quantity:   m.Quantity,
				UnitCost:   m.UnitCost,
				TotalCost:  m.TotalCost,
				Notes:      "reversal:" + orig.Number,
			})

			revMovs = append(revMovs, invdomain.StockMovement{
				ID:           s.ids.NewID("mov"),
				DocumentID:   revDocID,
				ItemID:       m.ItemID,
				LocationID:   m.LocationID,
				Direction:    revDir,
				Quantity:     m.Quantity,
				UnitCost:     m.UnitCost,
				TotalCost:    m.TotalCost,
				BalanceAfter: bal.Quantity,
				OccurredAt:   now,
				CreatedBy:    actor,
			})
		}

		origType := "document"
		revDoc := invdomain.Document{
			ID:               revDocID,
			Number:           "REV-" + orig.Number,
			Type:             invdomain.DocumentTypeAdjustment,
			Status:           invdomain.DocumentStatusPosted,
			FromLocationID:   orig.FromLocationID,
			ToLocationID:     orig.ToLocationID,
			ReasonCode:       "void_reversal",
			ReferenceType:    &origType,
			ReferenceID:      &orig.ID,
			ReferenceNumber:  &orig.Number,
			Notes:            strings.TrimSpace(reason),
			VoidedDocumentID: &orig.ID,
			CreatedBy:        actor,
			PostedBy:         &actor,
			PostedAt:         &now,
			Lines:            revLines,
			CreatedAt:        now,
			UpdatedAt:        now,
		}

		orig.Status = invdomain.DocumentStatusVoided
		orig.UpdatedAt = now

		if err := s.docs.UpdateDocumentStatus(txCtx, orig); err != nil {
			return err
		}
		if err := s.docs.SaveDocument(txCtx, revDoc); err != nil {
			return err
		}
		for _, k := range orderedKeys {
			if err := s.docs.UpsertBalance(txCtx, balances[k]); err != nil {
				return err
			}
		}
		for _, m := range revMovs {
			if err := s.docs.InsertMovement(txCtx, m); err != nil {
				return err
			}
		}

		if err := s.appendOutboxEvent(txCtx, "DocumentVoided", orig.ID, map[string]any{
			"voided_document_id":   orig.ID,
			"reversal_document_id": revDoc.ID,
			"reason":               revDoc.Notes,
		}, nil); err != nil {
			return err
		}

		result = revDoc
		return nil
	})
	return result, err
}
