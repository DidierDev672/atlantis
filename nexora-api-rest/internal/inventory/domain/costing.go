package domain

// ComputeMovingWeightedAvgCost calculates the new weighted average unit cost in COP (int64)
// after receiving addQty units at addUnitCost.
// Formula: (currentQty*currentAvgCost + addQty*addUnitCost) / (currentQty + addQty).
func ComputeMovingWeightedAvgCost(
	currentQty Quantity,
	currentAvgCost int64,
	addQty Quantity,
	addUnitCost int64,
) int64 {
	totalQty := currentQty.Add(addQty)
	if totalQty <= 0 {
		return addUnitCost
	}
	if currentQty <= 0 {
		return addUnitCost
	}

	currentValueScaled := int64(currentQty) * currentAvgCost
	incomingValueScaled := int64(addQty) * addUnitCost
	numerator := currentValueScaled + incomingValueScaled
	denom := int64(totalQty)

	if numerator >= 0 {
		return (numerator + denom/2) / denom
	}
	return (numerator - denom/2) / denom
}
