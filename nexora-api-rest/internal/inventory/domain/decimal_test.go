package domain_test

import (
	"testing"

	"nexora-api-rest/internal/inventory/domain"
)

func TestDecimal_ExactArithmeticAndCosting(t *testing.T) {
	q1, err := domain.ParseQuantity("12.5")
	if err != nil {
		t.Fatalf("parse 12.5: %v", err)
	}
	q2, err := domain.ParseQuantity("2.250")
	if err != nil {
		t.Fatalf("parse 2.250: %v", err)
	}
	if sum := q1.Add(q2); sum.String() != "14.75" {
		t.Fatalf("expected 14.75, got %s", sum.String())
	}
	if !q1.HasFractionalPart() {
		t.Fatalf("expected fractional part for 12.5")
	}

	whole := domain.QuantityFromInt(40)
	if whole.HasFractionalPart() {
		t.Fatalf("expected no fractional part for 40")
	}
	if cost := whole.MulUnitCost(18500); cost != 740000 {
		t.Fatalf("expected 740000 COP, got %d", cost)
	}

	// Moving weighted average: 10 units @ 10,000 + 10 units @ 20,000 = 15,000
	avg := domain.ComputeMovingWeightedAvgCost(
		domain.QuantityFromInt(10),
		10000,
		domain.QuantityFromInt(10),
		20000,
	)
	if avg != 15000 {
		t.Fatalf("expected weighted avg 15000, got %d", avg)
	}

	if _, err := domain.ParseQuantity("1.1234"); err == nil {
		t.Fatalf("expected error for >3 decimal places")
	}
}
