package postgres_test

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"nexora-api-rest/internal/operations/domain"
	"nexora-api-rest/internal/operations/registerprocess/infrastructure/postgres"
)

type recordedExec struct {
	sql  string
	args []any
}

type fakeTx struct {
	pgx.Tx
	execs      []recordedExec
	failOnSQL  string
	committed  bool
	rolledBack bool
}

func (f *fakeTx) Exec(_ context.Context, sql string, args ...any) (pgconn.CommandTag, error) {
	if f.failOnSQL != "" && strings.Contains(sql, f.failOnSQL) {
		return pgconn.CommandTag{}, errors.New("simulated detail insert error")
	}
	f.execs = append(f.execs, recordedExec{sql: sql, args: args})
	return pgconn.NewCommandTag("INSERT 0 1"), nil
}

func (f *fakeTx) Commit(_ context.Context) error {
	f.committed = true
	return nil
}

func (f *fakeTx) Rollback(_ context.Context) error {
	f.rolledBack = true
	return nil
}

type fakeTxStarter struct {
	tx *fakeTx
}

func (s *fakeTxStarter) Begin(_ context.Context) (pgx.Tx, error) {
	return s.tx, nil
}

func TestRepository_AtomicSaveAndRollback(t *testing.T) {
	roomID := "3f1b7c0e-6a1c-4c3e-9d7a-0a8f1f6d2b11"
	staffID := "9a2e5d44-1b7f-4e0a-8c55-2f4f7a3c9e10"
	mins := 35
	checkedTrue := true
	checkedFalse := false

	buildCleaningAggregate := func(t *testing.T) *domain.OperationalProcess {
		t.Helper()
		proc, err := domain.NewOperationalProcess(domain.NewProcessParams{
			ProcessType:      "cleaning",
			RoomID:           &roomID,
			ResponsibleID:    staffID,
			Priority:         "medium",
			TimeSpentMinutes: &mins,
			Description:      "Checkout cleaning of room 204",
			Steps:            []string{"Strip bed", "Clean bathroom"},
			Details: domain.NewCleaningDetails("checkout", []domain.CleaningChecklistItem{
				domain.NewCleaningChecklistItem("bed", &checkedTrue),
				domain.NewCleaningChecklistItem("minibar_checked", &checkedFalse),
			}),
			CreatedAt: time.Date(2026, 12, 7, 21, 0, 0, 0, time.UTC),
		})
		if err != nil {
			t.Fatalf("build cleaning aggregate: %v", err)
		}
		return proc
	}

	t.Run("inserts base row, cleaning_details, and checklist items in single transaction", func(t *testing.T) {
		tx := &fakeTx{}
		txMgr := postgres.NewTxManager(&fakeTxStarter{tx: tx})
		repo := postgres.NewRepository(nil, postgres.NewDefaultDetailsPersisterRegistry())
		proc := buildCleaningAggregate(t)

		err := txMgr.RunInTx(context.Background(), func(txCtx context.Context) error {
			return repo.Save(txCtx, proc)
		})
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if !tx.committed || tx.rolledBack {
			t.Fatalf("expected transaction commit, got committed=%v rolledBack=%v", tx.committed, tx.rolledBack)
		}
		// 1 operational_processes + 1 cleaning_details + 2 cleaning_checklist_items = 4 statements
		if len(tx.execs) != 4 {
			t.Fatalf("expected 4 SQL INSERT statements, got %d", len(tx.execs))
		}
	})

	t.Run("rolls back entire transaction when detail insertion fails", func(t *testing.T) {
		tx := &fakeTx{failOnSQL: "INSERT INTO cleaning_checklist_items"}
		txMgr := postgres.NewTxManager(&fakeTxStarter{tx: tx})
		repo := postgres.NewRepository(nil, postgres.NewDefaultDetailsPersisterRegistry())
		proc := buildCleaningAggregate(t)

		err := txMgr.RunInTx(context.Background(), func(txCtx context.Context) error {
			return repo.Save(txCtx, proc)
		})
		if err == nil {
			t.Fatalf("expected error on detail failure, got nil")
		}
		if tx.committed || !tx.rolledBack {
			t.Fatalf("expected rollback without commit, got committed=%v rolledBack=%v", tx.committed, tx.rolledBack)
		}
	})
}
