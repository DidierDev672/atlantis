package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"nexora-api-rest/internal/operations/registerprocess/application"
)

// DBTX abstracts query execution across *pgxpool.Pool and pgx.Tx.
type DBTX interface {
	Exec(ctx context.Context, sql string, arguments ...any) (pgconn.CommandTag, error)
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// TxStarter abstracts starting a PostgreSQL transaction (implemented by *pgxpool.Pool).
type TxStarter interface {
	Begin(ctx context.Context) (pgx.Tx, error)
}

type txContextKey struct{}

// withTx attaches an active transactional DBTX to a context.
func withTx(ctx context.Context, tx DBTX) context.Context {
	return context.WithValue(ctx, txContextKey{}, tx)
}

// extractDBTX returns the active transaction from ctx, or fallback if none is active.
func extractDBTX(ctx context.Context, fallback DBTX) DBTX {
	if ctx != nil {
		if tx, ok := ctx.Value(txContextKey{}).(DBTX); ok && tx != nil {
			return tx
		}
	}
	return fallback
}

// TxManager coordinates atomic PostgreSQL transactions for the registerprocess slice.
type TxManager struct {
	starter TxStarter
}

// NewTxManager creates a TransactionRunner backed by a pgx TxStarter.
func NewTxManager(starter TxStarter) *TxManager {
	return &TxManager{starter: starter}
}

var _ application.TransactionRunner = (*TxManager)(nil)

// RunInTx executes fn inside a single database transaction, rolling back on any error.
func (m *TxManager) RunInTx(ctx context.Context, fn func(ctx context.Context) error) error {
	if ctx != nil {
		if existing, ok := ctx.Value(txContextKey{}).(DBTX); ok && existing != nil {
			return fn(ctx)
		}
	}

	tx, err := m.starter.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin postgres transaction: %w", err)
	}

	txCtx := withTx(ctx, tx)
	if err := fn(txCtx); err != nil {
		if rbErr := tx.Rollback(ctx); rbErr != nil && !errors.Is(rbErr, pgx.ErrTxClosed) {
			return fmt.Errorf("%w (rollback error: %v)", err, rbErr)
		}
		return err
	}

	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit postgres transaction: %w", err)
	}

	return nil
}
