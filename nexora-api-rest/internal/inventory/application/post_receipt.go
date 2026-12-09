package application

import (
	"context"
	"strings"

	invdomain "nexora-api-rest/internal/inventory/domain"
)

type ReceiptLineCmd struct {
	ItemID   string
	Quantity invdomain.Quantity
	UnitCost int64
	LotCode  *string
	Notes    string
}

type PostReceiptCmd struct {
	IdempotencyKey  string
	LocationID      string
	SupplierID      *string
	ReasonCode      string
	ReferenceType   *string
	ReferenceID     *string
	ReferenceNumber *string
	Notes           string
	Lines           []ReceiptLineCmd
}

func (s *Service) PostReceipt(ctx context.Context, cmd PostReceiptCmd) (invdomain.Document, bool, error) {
	if len(cmd.Lines) == 0 {
		return invdomain.Document{}, false, invdomain.NewValidationProblem("empty_lines", "at least one line is required")
	}
	if strings.TrimSpace(cmd.LocationID) == "" {
		return invdomain.Document{}, false, invdomain.NewValidationProblem("location_id_required", "location_id is required")
	}
	reasonCode := strings.TrimSpace(cmd.ReasonCode)
	if reasonCode == "" {
		reasonCode = "purchase"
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

		if supID := trimNullable(cmd.SupplierID); supID != nil {
			if _, err := s.catalogs.GetSupplier(txCtx, *supID); err != nil {
				return err
			}
		}

		keys := make([]invdomain.BalanceKey, 0, len(cmd.Lines))
		itemsMap := make(map[string]invdomain.Item, len(cmd.Lines))
		for _, line := range cmd.Lines {
			if line.UnitCost < 0 {
				return invdomain.NewValidationProblem("invalid_unit_cost", "unit_cost must be >= 0")
			}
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

		balances, err := s.docs.LockBalances(txCtx, sortBalanceKeys(keys))
		if err != nil {
			return err
		}

		now := s.clock.Now()
		actor := s.actorID(txCtx, "")
		docID := s.ids.NewID("doc")
		docType := invdomain.DocumentTypeReceipt
		if reasonCode == "return_from_area" {
			docType = invdomain.DocumentTypeReturn
		}

		var idempPtr *string
		if k := strings.TrimSpace(cmd.IdempotencyKey); k != "" {
			idempPtr = &k
		}

		doc := invdomain.Document{
			ID:              docID,
			Number:          s.generateDocNumber(docType, now),
			Type:            docType,
			Status:          invdomain.DocumentStatusPosted,
			SupplierID:      trimNullable(cmd.SupplierID),
			ToLocationID:    &loc.ID,
			ReasonCode:      reasonCode,
			ReferenceType:   trimNullable(cmd.ReferenceType),
			ReferenceID:     trimNullable(cmd.ReferenceID),
			ReferenceNumber: trimNullable(cmd.ReferenceNumber),
			Notes:           strings.TrimSpace(cmd.Notes),
			IdempotencyKey:  idempPtr,
			CreatedBy:       actor,
			PostedBy:        &actor,
			PostedAt:        &now,
			CreatedAt:       now,
			UpdatedAt:       now,
		}

		docLines := make([]invdomain.DocumentLine, 0, len(cmd.Lines))
		movements := make([]invdomain.StockMovement, 0, len(cmd.Lines))
		var totalDocCost int64

		for i, line := range cmd.Lines {
			key := invdomain.BalanceKey{ItemID: line.ItemID, LocationID: loc.ID}
			bal := balances[key]
			bal.ItemID = line.ItemID
			bal.LocationID = loc.ID

			newAvg := invdomain.ComputeMovingWeightedAvgCost(bal.Quantity, bal.AvgCost, line.Quantity, line.UnitCost)
			bal.Quantity = bal.Quantity.Add(line.Quantity)
			bal.AvgCost = newAvg
			bal.Version++
			bal.UpdatedAt = now
			balances[key] = bal

			lineTotal := line.Quantity.MulUnitCost(line.UnitCost)
			totalDocCost += lineTotal

			docLines = append(docLines, invdomain.DocumentLine{
				ID:         s.ids.NewID("dln"),
				DocumentID: docID,
				LineNo:     i + 1,
				ItemID:     line.ItemID,
				Quantity:   line.Quantity,
				UnitCost:   line.UnitCost,
				TotalCost:  lineTotal,
				LotCode:    trimNullable(line.LotCode),
				Notes:      strings.TrimSpace(line.Notes),
			})

			movements = append(movements, invdomain.StockMovement{
				ID:           s.ids.NewID("mov"),
				DocumentID:   docID,
				ItemID:       line.ItemID,
				LocationID:   loc.ID,
				Direction:    invdomain.MovementIn,
				Quantity:     line.Quantity,
				UnitCost:     line.UnitCost,
				TotalCost:    lineTotal,
				BalanceAfter: bal.Quantity,
				OccurredAt:   now,
				CreatedBy:    actor,
			})
		}

		doc.Lines = docLines
		if err := s.docs.SaveDocument(txCtx, doc); err != nil {
			return err
		}
		for _, k := range sortBalanceKeys(keys) {
			if err := s.docs.UpsertBalance(txCtx, balances[k]); err != nil {
				return err
			}
		}
		for _, m := range movements {
			if err := s.docs.InsertMovement(txCtx, m); err != nil {
				return err
			}
		}

		if err := s.appendOutboxEvent(txCtx, "InventoryReceived", doc.ID, map[string]any{
			"document_id":     doc.ID,
			"document_number": doc.Number,
			"location_id":     loc.ID,
			"supplier_id":     doc.SupplierID,
			"reason_code":     doc.ReasonCode,
			"total_cost_cop":  totalDocCost,
		}, idempPtr); err != nil {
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
