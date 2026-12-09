package application

import (
	"context"
	"strings"

	invdomain "nexora-api-rest/internal/inventory/domain"
)

type IssueLineCmd struct {
	ItemID   string
	Quantity invdomain.Quantity
	Notes    string
}

type PostIssueCmd struct {
	IdempotencyKey  string
	LocationID      string
	ReasonCode      string
	ReferenceType   *string
	ReferenceID     *string
	ReferenceNumber *string
	Notes           string
	Lines           []IssueLineCmd
}

func (s *Service) PostIssue(ctx context.Context, cmd PostIssueCmd) (invdomain.Document, bool, error) {
	if len(cmd.Lines) == 0 {
		return invdomain.Document{}, false, invdomain.NewValidationProblem("empty_lines", "at least one line is required")
	}
	if strings.TrimSpace(cmd.LocationID) == "" {
		return invdomain.Document{}, false, invdomain.NewValidationProblem("location_id_required", "location_id is required")
	}
	reasonCode := strings.TrimSpace(cmd.ReasonCode)
	if reasonCode == "" {
		return invdomain.Document{}, false, invdomain.NewValidationProblem("reason_code_required", "reason_code is required")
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

		keys := make([]invdomain.BalanceKey, 0, len(cmd.Lines))
		itemsMap := make(map[string]invdomain.Item, len(cmd.Lines))
		for _, line := range cmd.Lines {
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
			itemsMap[item.ID] = item
			keys = append(keys, invdomain.BalanceKey{ItemID: item.ID, LocationID: loc.ID})
		}

		orderedKeys := sortBalanceKeys(keys)
		balances, err := s.docs.LockBalances(txCtx, orderedKeys)
		if err != nil {
			return err
		}

		now := s.clock.Now()
		actor := s.actorID(txCtx, "")
		docID := s.ids.NewID("doc")

		var idempPtr *string
		if k := strings.TrimSpace(cmd.IdempotencyKey); k != "" {
			idempPtr = &k
		}

		// Pre-validate aggregate demand per item (even if an item appears in multiple lines)
		demandedPerItem := make(map[string]invdomain.Quantity, len(cmd.Lines))
		for _, line := range cmd.Lines {
			demandedPerItem[line.ItemID] = demandedPerItem[line.ItemID].Add(line.Quantity)
		}
		var estimatedTotalCost int64
		for itemID, reqQty := range demandedPerItem {
			bal := balances[invdomain.BalanceKey{ItemID: itemID, LocationID: loc.ID}]
			if bal.Quantity < reqQty {
				return invdomain.NewInsufficientStockError(itemID, bal.Quantity, reqQty)
			}
			estimatedTotalCost += reqQty.MulUnitCost(bal.AvgCost)
		}

		needsApproval := invdomain.RequiresApprovalForIssue(reasonCode, estimatedTotalCost, s.writeOffThreshold)

		docLines := make([]invdomain.DocumentLine, 0, len(cmd.Lines))
		movements := make([]invdomain.StockMovement, 0, len(cmd.Lines))
		lowStockAlerts := make([]invdomain.BalanceKey, 0)

		for i, line := range cmd.Lines {
			key := invdomain.BalanceKey{ItemID: line.ItemID, LocationID: loc.ID}
			bal := balances[key]
			unitCost := bal.AvgCost
			lineTotal := line.Quantity.MulUnitCost(unitCost)

			docLines = append(docLines, invdomain.DocumentLine{
				ID:         s.ids.NewID("dln"),
				DocumentID: docID,
				LineNo:     i + 1,
				ItemID:     line.ItemID,
				Quantity:   line.Quantity,
				UnitCost:   unitCost,
				TotalCost:  lineTotal,
				Notes:      strings.TrimSpace(line.Notes),
			})

			if !needsApproval {
				bal.Quantity = bal.Quantity.Sub(line.Quantity)
				bal.Version++
				bal.UpdatedAt = now
				balances[key] = bal

				movements = append(movements, invdomain.StockMovement{
					ID:           s.ids.NewID("mov"),
					DocumentID:   docID,
					ItemID:       line.ItemID,
					LocationID:   loc.ID,
					Direction:    invdomain.MovementOut,
					Quantity:     line.Quantity,
					UnitCost:     unitCost,
					TotalCost:    lineTotal,
					BalanceAfter: bal.Quantity,
					OccurredAt:   now,
					CreatedBy:    actor,
				})

				if item := itemsMap[line.ItemID]; item.ReorderPoint > 0 && bal.Quantity <= item.ReorderPoint {
					lowStockAlerts = append(lowStockAlerts, key)
				}
			}
		}

		status := invdomain.DocumentStatusPosted
		var postedBy *string
		if needsApproval {
			status = invdomain.DocumentStatusDraft
		} else {
			postedBy = &actor
		}

		doc := invdomain.Document{
			ID:               docID,
			Number:           s.generateDocNumber(invdomain.DocumentTypeIssue, now),
			Type:             invdomain.DocumentTypeIssue,
			Status:           status,
			FromLocationID:   &loc.ID,
			ReasonCode:       reasonCode,
			ReferenceType:    trimNullable(cmd.ReferenceType),
			ReferenceID:      trimNullable(cmd.ReferenceID),
			ReferenceNumber:  trimNullable(cmd.ReferenceNumber),
			Notes:            strings.TrimSpace(cmd.Notes),
			IdempotencyKey:   idempPtr,
			RequiresApproval: needsApproval,
			CreatedBy:        actor,
			PostedBy:         postedBy,
			Lines:            docLines,
			CreatedAt:        now,
			UpdatedAt:        now,
		}
		if !needsApproval {
			doc.PostedAt = &now
		}

		if err := s.docs.SaveDocument(txCtx, doc); err != nil {
			return err
		}

		if !needsApproval {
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
			if err := s.appendOutboxEvent(txCtx, "InventoryIssued", doc.ID, map[string]any{
				"document_id":     doc.ID,
				"document_number": doc.Number,
				"location_id":     loc.ID,
				"reason_code":     doc.ReasonCode,
				"total_cost_cop":  estimatedTotalCost,
			}, idempPtr); err != nil {
				return err
			}
			for _, k := range lowStockAlerts {
				bal := balances[k]
				item := itemsMap[k.ItemID]
				if err := s.appendOutboxEvent(txCtx, "StockLow", item.ID, map[string]any{
					"item_id":       item.ID,
					"sku":           item.SKU,
					"location_id":   loc.ID,
					"quantity":      bal.Quantity.String(),
					"reorder_point": item.ReorderPoint.String(),
				}, nil); err != nil {
					return err
				}
			}
		}

		result = doc
		return nil
	})
	if err != nil {
		return invdomain.Document{}, false, err
	}
	return result, isDuplicate, nil
}
