package application

import (
	"context"
	"sort"
	"strings"
	"time"

	coredomain "nexora-api-rest/internal/domain"
	invdomain "nexora-api-rest/internal/inventory/domain"
)

// DefaultWriteOffApprovalThresholdCOP requires supervisor approval for damage/loss/expired >= 500,000 COP.
const DefaultWriteOffApprovalThresholdCOP int64 = 500000

// Service orchestrates all inventory operations while delegating persistence through ports.
type Service struct {
	tx                 TxRunner
	catalogs           CatalogStore
	docs               DocumentStore
	queries            QueryStore
	ids                IDGenerator
	clock              Clock
	writeOffThreshold  int64
}

func NewService(
	tx TxRunner,
	catalogs CatalogStore,
	docs DocumentStore,
	queries QueryStore,
	ids IDGenerator,
	clock Clock,
) *Service {
	if ids == nil {
		ids = CryptoIDGenerator{}
	}
	if clock == nil {
		clock = SystemClock{}
	}
	return &Service{
		tx:                tx,
		catalogs:          catalogs,
		docs:              docs,
		queries:           queries,
		ids:               ids,
		clock:             clock,
		writeOffThreshold: DefaultWriteOffApprovalThresholdCOP,
	}
}

func (s *Service) actorID(ctx context.Context, fallback string) string {
	return coredomain.ActorAuditID(ctx, fallback)
}

func (s *Service) checkLocationAccess(ctx context.Context, loc invdomain.StorageLocation) error {
	if loc.Status != invdomain.LocationStatusActive {
		return invdomain.NewLocationInactiveError(loc.ID)
	}
	actor, ok := coredomain.ActorFromContext(ctx)
	if !ok {
		return nil
	}
	if actor.HasFullAccess() || actor.AllHeadquarters {
		return nil
	}
	if strings.TrimSpace(loc.HeadquartersID) == "" {
		return nil
	}
	// When no JWT user is attached and only X-Headquarter-ID is present, match ActiveHeadquarterID.
	if strings.TrimSpace(string(actor.UserID)) == "" {
		if activeHQ := strings.TrimSpace(string(actor.ActiveHeadquarterID)); activeHQ != "" && activeHQ != loc.HeadquartersID {
			return invdomain.NewLocationNotAllowedError(loc.ID)
		}
		return nil
	}
	if !actor.CanAccessHeadquarter(coredomain.HeadquarterID(loc.HeadquartersID)) {
		return invdomain.NewLocationNotAllowedError(loc.ID)
	}
	return nil
}

func sortBalanceKeys(keys []invdomain.BalanceKey) []invdomain.BalanceKey {
	seen := make(map[invdomain.BalanceKey]struct{}, len(keys))
	unique := make([]invdomain.BalanceKey, 0, len(keys))
	for _, k := range keys {
		if _, ok := seen[k]; ok {
			continue
		}
		seen[k] = struct{}{}
		unique = append(unique, k)
	}
	sort.Slice(unique, func(i, j int) bool {
		if unique[i].ItemID != unique[j].ItemID {
			return unique[i].ItemID < unique[j].ItemID
		}
		return unique[i].LocationID < unique[j].LocationID
	})
	return unique
}

func (s *Service) generateDocNumber(docType invdomain.DocumentType, now time.Time) string {
	prefix := strings.ToUpper(string(docType))
	if len(prefix) > 3 {
		prefix = prefix[:3]
	}
	return prefix + "-" + now.UTC().Format("20060102") + "-" + strings.TrimPrefix(s.ids.NewID("n"), "n-")
}

func (s *Service) appendOutboxEvent(
	ctx context.Context,
	eventType string,
	aggregateID string,
	payload map[string]any,
	idempKey *string,
) error {
	return s.docs.AppendOutbox(ctx, invdomain.OutboxEvent{
		ID:             s.ids.NewID("evt"),
		EventType:      eventType,
		AggregateID:    aggregateID,
		Payload:        payload,
		IdempotencyKey: idempKey,
		Status:         "pending",
		CreatedAt:      s.clock.Now(),
	})
}
