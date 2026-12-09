package http

import (
	nethttp "net/http"

	"nexora-api-rest/internal/inventory/application"
)

func (h *Handler) PostReceipt(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req postReceiptRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid receipt payload")
		return
	}

	lines := make([]application.ReceiptLineCmd, 0, len(req.Lines))
	for _, l := range req.Lines {
		lines = append(lines, application.ReceiptLineCmd{
			ItemID:   l.ItemID,
			Quantity: l.Quantity,
			UnitCost: l.UnitCost,
			LotCode:  l.LotCode,
			Notes:    l.Notes,
		})
	}

	var refType, refID, refNum *string
	if req.Reference != nil {
		refType = &req.Reference.Type
		refID = &req.Reference.ID
		refNum = &req.Reference.Number
	}

	doc, dup, err := h.svc.PostReceipt(r.Context(), application.PostReceiptCmd{
		IdempotencyKey:  r.Header.Get("Idempotency-Key"),
		LocationID:      req.LocationID,
		SupplierID:      req.SupplierID,
		ReasonCode:      req.ReasonCode,
		ReferenceType:   refType,
		ReferenceID:     refID,
		ReferenceNumber: refNum,
		Notes:           req.Notes,
		Lines:           lines,
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	if dup {
		writeDuplicateRequest(w, doc)
		return
	}
	writeJSON(w, nethttp.StatusCreated, doc)
}

func (h *Handler) PostIssue(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req postIssueRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid issue payload")
		return
	}

	lines := make([]application.IssueLineCmd, 0, len(req.Lines))
	for _, l := range req.Lines {
		lines = append(lines, application.IssueLineCmd{
			ItemID:   l.ItemID,
			Quantity: l.Quantity,
			Notes:    l.Notes,
		})
	}

	var refType, refID, refNum *string
	if req.Reference != nil {
		refType = &req.Reference.Type
		refID = &req.Reference.ID
		refNum = &req.Reference.Number
	}

	doc, dup, err := h.svc.PostIssue(r.Context(), application.PostIssueCmd{
		IdempotencyKey:  r.Header.Get("Idempotency-Key"),
		LocationID:      req.LocationID,
		ReasonCode:      req.ReasonCode,
		ReferenceType:   refType,
		ReferenceID:     refID,
		ReferenceNumber: refNum,
		Notes:           req.Notes,
		Lines:           lines,
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	if dup {
		writeDuplicateRequest(w, doc)
		return
	}
	writeJSON(w, nethttp.StatusCreated, doc)
}

func (h *Handler) CreateTransfer(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req createTransferRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid transfer payload")
		return
	}

	lines := make([]application.IssueLineCmd, 0, len(req.Lines))
	for _, l := range req.Lines {
		lines = append(lines, application.IssueLineCmd{
			ItemID:   l.ItemID,
			Quantity: l.Quantity,
			Notes:    l.Notes,
		})
	}

	doc, dup, err := h.svc.CreateTransfer(r.Context(), application.CreateTransferCmd{
		IdempotencyKey: r.Header.Get("Idempotency-Key"),
		FromLocationID: req.FromLocationID,
		ToLocationID:   req.ToLocationID,
		ReasonCode:     req.ReasonCode,
		Notes:          req.Notes,
		Lines:          lines,
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	if dup {
		writeDuplicateRequest(w, doc)
		return
	}
	writeJSON(w, nethttp.StatusCreated, doc)
}

func (h *Handler) DispatchTransfer(w nethttp.ResponseWriter, r *nethttp.Request) {
	doc, err := h.svc.DispatchTransfer(r.Context(), r.PathValue("id"))
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, doc)
}

func (h *Handler) ReceiveTransfer(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req receiveTransferRequest
	if r.ContentLength > 0 {
		if err := decodeJSON(r, &req); err != nil {
			writeBadRequest(w, "invalid transfer receive payload")
			return
		}
	}
	lines := make([]application.ReceiveLineCmd, 0, len(req.Lines))
	for _, l := range req.Lines {
		lines = append(lines, application.ReceiveLineCmd{
			ItemID:           l.ItemID,
			ReceivedQuantity: l.ReceivedQuantity,
		})
	}
	doc, err := h.svc.ReceiveTransfer(r.Context(), application.ReceiveTransferCmd{
		DocumentID: r.PathValue("id"),
		Notes:      req.Notes,
		Lines:      lines,
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, doc)
}

func (h *Handler) CancelTransfer(w nethttp.ResponseWriter, r *nethttp.Request) {
	doc, err := h.svc.CancelTransfer(r.Context(), r.PathValue("id"))
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, doc)
}

func (h *Handler) CreateAdjustment(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req createAdjustmentRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid adjustment payload")
		return
	}

	lines := make([]application.AdjustmentLineCmd, 0, len(req.Lines))
	for _, l := range req.Lines {
		lines = append(lines, application.AdjustmentLineCmd{
			ItemID:    l.ItemID,
			Direction: l.Direction,
			Quantity:  l.Quantity,
			UnitCost:  l.UnitCost,
			Notes:     l.Notes,
		})
	}

	var refType, refID *string
	if req.Reference != nil {
		refType = &req.Reference.Type
		refID = &req.Reference.ID
	}

	doc, dup, err := h.svc.CreateAdjustment(r.Context(), application.CreateAdjustmentCmd{
		IdempotencyKey: r.Header.Get("Idempotency-Key"),
		LocationID:     req.LocationID,
		ReasonCode:     req.ReasonCode,
		ReferenceType:  refType,
		ReferenceID:    refID,
		Notes:          req.Notes,
		Lines:          lines,
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	if dup {
		writeDuplicateRequest(w, doc)
		return
	}
	writeJSON(w, nethttp.StatusCreated, doc)
}

func (h *Handler) ApproveDocument(w nethttp.ResponseWriter, r *nethttp.Request) {
	doc, err := h.svc.ApproveDocument(r.Context(), r.PathValue("id"))
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, doc)
}

func (h *Handler) VoidDocument(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req voidDocumentRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid void payload")
		return
	}
	doc, err := h.svc.VoidDocument(r.Context(), r.PathValue("id"), req.Reason)
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, doc)
}

func (h *Handler) CreateCount(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req createCountRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid stock count payload")
		return
	}
	count, err := h.svc.CreateCount(r.Context(), application.CreateCountCmd{
		LocationID: req.LocationID,
		Blind:      req.Blind,
	})
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	if count.Blind {
		for i := range count.Lines {
			count.Lines[i].Expected = 0
			count.Lines[i].Difference = 0
		}
	}
	writeJSON(w, nethttp.StatusCreated, count)
}

func (h *Handler) GetCount(w nethttp.ResponseWriter, r *nethttp.Request) {
	count, err := h.svc.GetCount(r.Context(), r.PathValue("id"))
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	if count.Blind && count.Status == "open" {
		for i := range count.Lines {
			count.Lines[i].Expected = 0
			count.Lines[i].Difference = 0
		}
	}
	writeJSON(w, nethttp.StatusOK, count)
}

func (h *Handler) SetCountLines(w nethttp.ResponseWriter, r *nethttp.Request) {
	var req setCountLinesRequest
	if err := decodeJSON(r, &req); err != nil {
		writeBadRequest(w, "invalid count lines payload")
		return
	}
	lines := make([]application.CountLineInput, 0, len(req.Lines))
	for _, l := range req.Lines {
		lines = append(lines, application.CountLineInput{
			ItemID:  l.ItemID,
			Counted: l.Counted,
		})
	}
	count, err := h.svc.SetCountLines(r.Context(), r.PathValue("id"), lines)
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	if count.Blind && count.Status == "open" {
		for i := range count.Lines {
			count.Lines[i].Expected = 0
			count.Lines[i].Difference = 0
		}
	}
	writeJSON(w, nethttp.StatusOK, count)
}

func (h *Handler) CloseCount(w nethttp.ResponseWriter, r *nethttp.Request) {
	count, err := h.svc.CloseCount(r.Context(), r.PathValue("id"))
	if err != nil {
		writeProblem(r.Context(), w, h.logger, err)
		return
	}
	writeJSON(w, nethttp.StatusOK, count)
}
