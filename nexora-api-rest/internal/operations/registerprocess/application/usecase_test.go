package application_test

import (
	"context"
	"errors"
	"testing"

	"nexora-api-rest/internal/operations/domain"
	"nexora-api-rest/internal/operations/registerprocess/application"
)

type fakeProcessWriter struct {
	saved []*domain.OperationalProcess
	err   error
}

func (f *fakeProcessWriter) Save(_ context.Context, p *domain.OperationalProcess) error {
	if f.err != nil {
		return f.err
	}
	f.saved = append(f.saved, p)
	return nil
}

type fakeRoomChecker struct {
	existing map[domain.EntityID]bool
	err      error
}

func (f *fakeRoomChecker) Exists(_ context.Context, id domain.EntityID) (bool, error) {
	if f.err != nil {
		return false, f.err
	}
	return f.existing[id], nil
}

type fakeResponsibleChecker struct {
	existing map[domain.EntityID]bool
	err      error
}

func (f *fakeResponsibleChecker) Exists(_ context.Context, id domain.EntityID) (bool, error) {
	if f.err != nil {
		return false, f.err
	}
	return f.existing[id], nil
}

type fakeTxRunner struct {
	calls int
	err   error
}

func (f *fakeTxRunner) RunInTx(ctx context.Context, fn func(ctx context.Context) error) error {
	f.calls++
	if f.err != nil {
		return f.err
	}
	return fn(ctx)
}

type fakeEventPublisher struct {
	published []domain.DomainEvent
	err       error
}

func (f *fakeEventPublisher) Publish(_ context.Context, events ...domain.DomainEvent) error {
	if f.err != nil {
		return f.err
	}
	f.published = append(f.published, events...)
	return nil
}

func TestRegisterProcessUseCase_Execute(t *testing.T) {
	const (
		roomUUID  = "3f1b7c0e-6a1c-4c3e-9d7a-0a8f1f6d2b11"
		staffUUID = "9a2e5d44-1b7f-4e0a-8c55-2f4f7a3c9e10"
	)

	minutes := 45
	blockRoom := true
	cost := int64(150000)

	baseMaintenanceCmd := func() application.RegisterProcessCommand {
		r := roomUUID
		return application.RegisterProcessCommand{
			ProcessType:      "maintenance",
			RoomID:           &r,
			ResponsibleID:    staffUUID,
			Priority:         "high",
			TimeSpentMinutes: &minutes,
			Description:      "Fix AC compressor",
			Details: application.MaintenanceDetailsInput{
				Category:         "air_conditioning",
				MaintenanceType:  "corrective",
				BlockRoom:        &blockRoom,
				EstimatedCostCOP: &cost,
			},
		}
	}

	t.Run("persists process in transaction and publishes domain event on success", func(t *testing.T) {
		writer := &fakeProcessWriter{}
		rooms := &fakeRoomChecker{existing: map[domain.EntityID]bool{roomUUID: true}}
		staff := &fakeResponsibleChecker{existing: map[domain.EntityID]bool{staffUUID: true}}
		tx := &fakeTxRunner{}
		pub := &fakeEventPublisher{}

		uc := application.NewRegisterProcessUseCase(
			writer, rooms, staff, tx, pub, application.NewDefaultDetailsBuilderRegistry(),
		)

		res, err := uc.Execute(context.Background(), baseMaintenanceCmd())
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if res.ID.IsZero() || res.ProcessType != domain.ProcessTypeMaintenance || res.CreatedAt.IsZero() {
			t.Fatalf("unexpected result: %+v", res)
		}
		if tx.calls != 1 || len(writer.saved) != 1 {
			t.Fatalf("expected 1 transactional save, got tx=%d saved=%d", tx.calls, len(writer.saved))
		}
		if len(pub.published) != 1 {
			t.Fatalf("expected 1 published event, got %d", len(pub.published))
		}
	})

	t.Run("returns ValidationError when room_id does not exist and does not persist or publish", func(t *testing.T) {
		writer := &fakeProcessWriter{}
		rooms := &fakeRoomChecker{existing: map[domain.EntityID]bool{}}
		staff := &fakeResponsibleChecker{existing: map[domain.EntityID]bool{staffUUID: true}}
		tx := &fakeTxRunner{}
		pub := &fakeEventPublisher{}

		uc := application.NewRegisterProcessUseCase(
			writer, rooms, staff, tx, pub, application.NewDefaultDetailsBuilderRegistry(),
		)

		_, err := uc.Execute(context.Background(), baseMaintenanceCmd())
		var vErr *domain.ValidationError
		if !errors.As(err, &vErr) {
			t.Fatalf("expected *domain.ValidationError, got %v", err)
		}
		if len(vErr.Fields) != 1 || vErr.Fields[0].Field != "room_id" || vErr.Fields[0].Code != "not_found" {
			t.Fatalf("unexpected validation fields: %+v", vErr.Fields)
		}
		if len(writer.saved) != 0 || len(pub.published) != 0 {
			t.Fatalf("expected no save and no events, got saved=%d events=%d", len(writer.saved), len(pub.published))
		}
	})

	t.Run("returns ValidationError when details.origin_room_id does not exist for laundry", func(t *testing.T) {
		writer := &fakeProcessWriter{}
		rooms := &fakeRoomChecker{existing: map[domain.EntityID]bool{}}
		staff := &fakeResponsibleChecker{existing: map[domain.EntityID]bool{staffUUID: true}}
		tx := &fakeTxRunner{}
		pub := &fakeEventPublisher{}

		uc := application.NewRegisterProcessUseCase(
			writer, rooms, staff, tx, pub, application.NewDefaultDetailsBuilderRegistry(),
		)

		_, err := uc.Execute(context.Background(), application.RegisterProcessCommand{
			ProcessType:      "laundry",
			ResponsibleID:    staffUUID,
			Priority:         "low",
			TimeSpentMinutes: &minutes,
			Description:      "Wash room 204 sheets",
			Details: application.LaundryDetailsInput{
				LaundryType:  "sheets",
				OriginRoomID: roomUUID,
			},
		})
		var vErr *domain.ValidationError
		if !errors.As(err, &vErr) {
			t.Fatalf("expected *domain.ValidationError, got %v", err)
		}
		if len(vErr.Fields) != 1 || vErr.Fields[0].Field != "details.origin_room_id" {
			t.Fatalf("expected details.origin_room_id not_found, got %+v", vErr.Fields)
		}
	})

	t.Run("returns ValidationError when responsible_id does not exist", func(t *testing.T) {
		writer := &fakeProcessWriter{}
		rooms := &fakeRoomChecker{existing: map[domain.EntityID]bool{roomUUID: true}}
		staff := &fakeResponsibleChecker{existing: map[domain.EntityID]bool{}}
		tx := &fakeTxRunner{}
		pub := &fakeEventPublisher{}

		uc := application.NewRegisterProcessUseCase(
			writer, rooms, staff, tx, pub, application.NewDefaultDetailsBuilderRegistry(),
		)

		_, err := uc.Execute(context.Background(), baseMaintenanceCmd())
		var vErr *domain.ValidationError
		if !errors.As(err, &vErr) {
			t.Fatalf("expected *domain.ValidationError, got %v", err)
		}
		if len(vErr.Fields) != 1 || vErr.Fields[0].Field != "responsible_id" || vErr.Fields[0].Code != "not_found" {
			t.Fatalf("unexpected validation fields: %+v", vErr.Fields)
		}
		if len(writer.saved) != 0 || len(pub.published) != 0 {
			t.Fatalf("expected no save and no events")
		}
	})

	t.Run("does NOT publish domain events when repository persistence fails", func(t *testing.T) {
		dbFailure := errors.New("connection reset by peer")
		writer := &fakeProcessWriter{err: dbFailure}
		rooms := &fakeRoomChecker{existing: map[domain.EntityID]bool{roomUUID: true}}
		staff := &fakeResponsibleChecker{existing: map[domain.EntityID]bool{staffUUID: true}}
		tx := &fakeTxRunner{}
		pub := &fakeEventPublisher{}

		uc := application.NewRegisterProcessUseCase(
			writer, rooms, staff, tx, pub, application.NewDefaultDetailsBuilderRegistry(),
		)

		_, err := uc.Execute(context.Background(), baseMaintenanceCmd())
		if !errors.Is(err, dbFailure) {
			t.Fatalf("expected wrapped dbFailure, got %v", err)
		}
		if len(pub.published) != 0 {
			t.Fatalf("expected 0 published events on persistence failure, got %d", len(pub.published))
		}
	})
}
