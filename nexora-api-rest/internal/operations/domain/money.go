package domain

import "fmt"

// Money represents an integer monetary amount in Colombian Pesos (COP) with no decimals.
type Money int64

// NewMoney validates that a monetary value in COP is non-negative.
func NewMoney(amount int64, fieldName string) (Money, *FieldError) {
	if amount < 0 {
		return 0, &FieldError{
			Field:   "details." + fieldName,
			Code:    "must_be_non_negative",
			Message: fmt.Sprintf("%s must be >= 0", fieldName),
		}
	}
	return Money(amount), nil
}

// Int64 returns the integer amount in whole COP.
func (m Money) Int64() int64 {
	return int64(m)
}
