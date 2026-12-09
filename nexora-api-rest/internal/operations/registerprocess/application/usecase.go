package application

import (
	"context"
	"fmt"
	"strings"

	"nexora-api-rest/internal/operations/domain"
)

// RegisterProcessUseCase orchestrates the registration of a hotel operational process.
type RegisterProcessUseCase struct {
	writer             ProcessWriter
	roomChecker        RoomExistenceChecker
	responsibleChecker ResponsibleExistenceChecker
	txRunner           TransactionRunner
	eventPublisher     EventPublisher
	builders           *DetailsBuilderRegistry
}

// NewRegisterProcessUseCase injects all required outbound ports and the details builder registry (DIP).
func NewRegisterProcessUseCase(
	writer ProcessWriter,
	roomChecker RoomExistenceChecker,
	responsibleChecker ResponsibleExistenceChecker,
	txRunner TransactionRunner,
	eventPublisher EventPublisher,
	builders *DetailsBuilderRegistry,
) *RegisterProcessUseCase {
	return &RegisterProcessUseCase{
		writer:             writer,
		roomChecker:        roomChecker,
		responsibleChecker: responsibleChecker,
		txRunner:           txRunner,
		eventPublisher:     eventPublisher,
		builders:           builders,
	}
}

// Execute validates domain invariants, checks referenced entity existence, persists atomically,
// and publishes domain events only after the database transaction commits.
func (uc *RegisterProcessUseCase) Execute(
	ctx context.Context,
	cmd RegisterProcessCommand,
) (RegisterProcessResult, error) {
	rawProcessType := domain.ProcessType(strings.TrimSpace(cmd.ProcessType))
	builderFn, requiresRoomID, foundBuilder := uc.builders.Lookup(rawProcessType)

	var (
		details          domain.ProcessDetails
		requiresRoomHint *bool
		detailsMissing   = cmd.Details == nil
	)

	if foundBuilder {
		requiresRoomHint = &requiresRoomID
		if !detailsMissing {
			built, err := builderFn(cmd.Details)
			if err != nil {
				return RegisterProcessResult{}, fmt.Errorf("build process details: %w", err)
			}
			details = built
		}
	}

	process, err := domain.NewOperationalProcess(domain.NewProcessParams{
		ProcessType:      cmd.ProcessType,
		RoomID:           cmd.RoomID,
		ResponsibleID:    cmd.ResponsibleID,
		Priority:         cmd.Priority,
		TimeSpentMinutes: cmd.TimeSpentMinutes,
		Description:      cmd.Description,
		Steps:            cmd.Steps,
		Observations:     cmd.Observations,
		EvidencePhotoURL: cmd.EvidencePhotoURL,
		Details:          details,
		DetailsMissing:   detailsMissing,
		RequiresRoomHint: requiresRoomHint,
	})
	if err != nil {
		return RegisterProcessResult{}, err
	}

	if err := uc.verifyReferences(ctx, process); err != nil {
		return RegisterProcessResult{}, err
	}

	err = uc.txRunner.RunInTx(ctx, func(txCtx context.Context) error {
		return uc.writer.Save(txCtx, process)
	})
	if err != nil {
		return RegisterProcessResult{}, fmt.Errorf("persist operational process: %w", err)
	}

	events := process.PullEvents()
	if len(events) > 0 && uc.eventPublisher != nil {
		if err := uc.eventPublisher.Publish(ctx, events...); err != nil {
			return RegisterProcessResult{}, fmt.Errorf("publish domain events: %w", err)
		}
	}

	return RegisterProcessResult{
		ID:          process.ID(),
		ProcessType: process.ProcessType(),
		CreatedAt:   process.CreatedAt(),
	}, nil
}

func (uc *RegisterProcessUseCase) verifyReferences(ctx context.Context, process *domain.OperationalProcess) error {
	errs := domain.NewValidationError()

	if roomID := process.RoomID(); roomID != nil {
		exists, err := uc.roomChecker.Exists(ctx, *roomID)
		if err != nil {
			return fmt.Errorf("check room_id existence: %w", err)
		}
		if !exists {
			errs.Add("room_id", "not_found", "referenced room does not exist")
		}
	}

	for _, ref := range process.Details().ReferencedRoomIDs() {
		exists, err := uc.roomChecker.Exists(ctx, ref.ID)
		if err != nil {
			return fmt.Errorf("check %s existence: %w", ref.Field, err)
		}
		if !exists {
			errs.Add(ref.Field, "not_found", "referenced room does not exist")
		}
	}

	respExists, err := uc.responsibleChecker.Exists(ctx, process.ResponsibleID())
	if err != nil {
		return fmt.Errorf("check responsible_id existence: %w", err)
	}
	if !respExists {
		errs.Add("responsible_id", "not_found", "referenced responsible does not exist")
	}

	if errs.HasErrors() {
		return errs
	}
	return nil
}
