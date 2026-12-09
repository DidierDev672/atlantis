package domain

import (
	"bytes"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
)

// DecimalScale defines the fixed-point precision matching PostgreSQL NUMERIC(14,3).
const DecimalScale int64 = 1000

// Quantity represents an exact fixed-point decimal with 3 fractional digits (millis),
// avoiding float64 rounding errors across all stock balances and movements.
type Quantity int64

// ZeroQuantity returns a zero Quantity.
func ZeroQuantity() Quantity { return 0 }

// QuantityFromInt creates an exact Quantity from a whole integer.
func QuantityFromInt(n int64) Quantity {
	return Quantity(n * DecimalScale)
}

// ParseQuantity parses a decimal string (up to 3 fractional digits) into Quantity.
func ParseQuantity(raw string) (Quantity, error) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return 0, fmt.Errorf("empty quantity")
	}
	neg := false
	if strings.HasPrefix(s, "-") {
		neg = true
		s = strings.TrimPrefix(s, "-")
	} else if strings.HasPrefix(s, "+") {
		s = strings.TrimPrefix(s, "+")
	}
	if s == "" {
		return 0, fmt.Errorf("invalid quantity %q", raw)
	}

	parts := strings.Split(s, ".")
	if len(parts) > 2 {
		return 0, fmt.Errorf("invalid quantity format %q", raw)
	}

	wholeStr := parts[0]
	if wholeStr == "" {
		wholeStr = "0"
	}
	whole, err := strconv.ParseInt(wholeStr, 10, 64)
	if err != nil || whole < 0 {
		return 0, fmt.Errorf("invalid quantity %q", raw)
	}

	var frac int64
	if len(parts) == 2 {
		fracStr := parts[1]
		if len(fracStr) > 3 {
			// Check if trailing zeros only, else reject >3 decimals
			extra := fracStr[3:]
			if strings.TrimRight(extra, "0") != "" {
				return 0, fmt.Errorf("quantity %q exceeds 3 decimal places", raw)
			}
			fracStr = fracStr[:3]
		}
		for len(fracStr) < 3 {
			fracStr += "0"
		}
		f, err := strconv.ParseInt(fracStr, 10, 64)
		if err != nil || f < 0 {
			return 0, fmt.Errorf("invalid fractional quantity %q", raw)
		}
		frac = f
	}

	total := whole*DecimalScale + frac
	if neg {
		total = -total
	}
	return Quantity(total), nil
}

// HasFractionalPart reports whether the quantity has non-zero fractional digits.
func (q Quantity) HasFractionalPart() bool {
	return q%Quantity(DecimalScale) != 0
}

// Add returns q + other.
func (q Quantity) Add(other Quantity) Quantity {
	return q + other
}

// Sub returns q - other.
func (q Quantity) Sub(other Quantity) Quantity {
	return q - other
}

// MulUnitCost computes total cost in whole COP (int64) rounded to the nearest integer:
// round((q_thousandths * unitCost) / 1000).
func (q Quantity) MulUnitCost(unitCost int64) int64 {
	raw := int64(q) * unitCost
	if raw >= 0 {
		return (raw + DecimalScale/2) / DecimalScale
	}
	return (raw - DecimalScale/2) / DecimalScale
}

// String renders the exact decimal value with trimmed trailing zeros if whole, or up to 3 decimals.
func (q Quantity) String() string {
	val := int64(q)
	sign := ""
	if val < 0 {
		sign = "-"
		val = -val
	}
	whole := val / DecimalScale
	frac := val % DecimalScale
	if frac == 0 {
		return fmt.Sprintf("%s%d", sign, whole)
	}
	s := fmt.Sprintf("%s%d.%03d", sign, whole, frac)
	return strings.TrimRight(s, "0")
}

// SQLString renders the canonical 3-decimal representation compatible with NUMERIC(14,3).
func (q Quantity) SQLString() string {
	val := int64(q)
	sign := ""
	if val < 0 {
		sign = "-"
		val = -val
	}
	whole := val / DecimalScale
	frac := val % DecimalScale
	return fmt.Sprintf("%s%d.%03d", sign, whole, frac)
}

// MarshalJSON encodes Quantity as a JSON string to preserve exact decimal representation.
func (q Quantity) MarshalJSON() ([]byte, error) {
	return json.Marshal(q.String())
}

// UnmarshalJSON decodes a JSON number or string without using float64.
func (q *Quantity) UnmarshalJSON(data []byte) error {
	trimmed := bytes.TrimSpace(data)
	if len(trimmed) == 0 || bytes.Equal(trimmed, []byte("null")) {
		*q = 0
		return nil
	}
	var raw string
	if trimmed[0] == '"' {
		if err := json.Unmarshal(trimmed, &raw); err != nil {
			return err
		}
	} else {
		raw = string(trimmed)
	}
	parsed, err := ParseQuantity(raw)
	if err != nil {
		return err
	}
	*q = parsed
	return nil
}
