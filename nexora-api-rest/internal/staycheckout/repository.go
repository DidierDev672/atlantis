package staycheckout

import "context"

// Repository define el puerto secundario de persistencia para StayCheckout (DIP + ISP).
type Repository interface {
	// EnsureTable crea automáticamente la tabla en PostgreSQL en el primer consumo del endpoint.
	EnsureTable(ctx context.Context) error
	Create(ctx context.Context, checkout StayCheckout) error
	GetByStayID(ctx context.Context, stayID string) (StayCheckout, error)
	List(ctx context.Context) ([]StayCheckout, error)
}
