package staycheckout

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"strings"
	"time"
)

// IDGenerator abstrae la generación de identificadores únicos (DIP).
type IDGenerator interface {
	NewID() ID
}

// CryptoIDGenerator genera identificadores hexadecimales seguros con crypto/rand.
type CryptoIDGenerator struct{}

func (CryptoIDGenerator) NewID() ID {
	b := make([]byte, 8)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return ID(hex.EncodeToString(b))
}

// Clock abstrae la obtención de la fecha/hora actual (DIP).
type Clock interface {
	Now() time.Time
}

// SystemClock retorna la hora actual del sistema en UTC.
type SystemClock struct{}

func (SystemClock) Now() time.Time {
	return time.Now().UTC()
}

// CreateInput transporta los datos de entrada hacia el caso de uso de Checkout.
type CreateInput struct {
	StayID           string
	RoomID           string
	PersonIDs        []string
	ServiceRequestID string
	PaymentDeposits  string
	Amount           *float64
	ConditionRoom    string
	Comments         string
	CreatedBy        string
}

// UseCase orquesta las reglas de aplicación para el checkout de una recepción (SRP).
type UseCase struct {
	repo  Repository
	idGen IDGenerator
	clock Clock
}

// NewUseCase construye el caso de uso inyectando sus dependencias (DIP).
func NewUseCase(repo Repository, idGen IDGenerator, clock Clock) *UseCase {
	if idGen == nil {
		idGen = CryptoIDGenerator{}
	}
	if clock == nil {
		clock = SystemClock{}
	}
	return &UseCase{
		repo:  repo,
		idGen: idGen,
		clock: clock,
	}
}

// Checkout valida estrictamente que no existan datos obligatorios vacíos
// (id_stay, id_room, id_person, amount, payment_deposits, condition_room)
// y persiste la salida de recepción creando la tabla automáticamente si es la primera vez.
func (uc *UseCase) Checkout(ctx context.Context, in CreateInput) (StayCheckout, error) {
	if strings.TrimSpace(in.StayID) == "" {
		return StayCheckout{}, ErrEmptyStayID
	}
	if strings.TrimSpace(in.RoomID) == "" {
		return StayCheckout{}, ErrEmptyRoomID
	}
	if len(in.PersonIDs) == 0 {
		return StayCheckout{}, ErrEmptyPersonIDs
	}
	if strings.TrimSpace(in.PaymentDeposits) == "" {
		return StayCheckout{}, ErrEmptyPaymentDeposits
	}
	if in.Amount == nil || *in.Amount <= 0 {
		return StayCheckout{}, ErrEmptyAmount
	}

	entity, err := NewStayCheckout(
		uc.idGen.NewID(),
		in.StayID,
		in.RoomID,
		in.PersonIDs,
		in.ServiceRequestID,
		in.PaymentDeposits,
		in.Amount,
		in.ConditionRoom,
		in.Comments,
		in.CreatedBy,
		uc.clock.Now(),
	)
	if err != nil {
		return StayCheckout{}, err
	}

	if err := uc.repo.Create(ctx, entity); err != nil {
		return StayCheckout{}, fmt.Errorf("usecase create stay checkout: %w", err)
	}

	return entity, nil
}

// GetByStayID consulta el registro de checkout asociado a una estadía.
func (uc *UseCase) GetByStayID(ctx context.Context, stayID string) (StayCheckout, error) {
	trimmed := strings.TrimSpace(stayID)
	if trimmed == "" {
		return StayCheckout{}, ErrEmptyStayID
	}
	return uc.repo.GetByStayID(ctx, trimmed)
}

// List retorna todos los registros de checkout.
func (uc *UseCase) List(ctx context.Context) ([]StayCheckout, error) {
	return uc.repo.List(ctx)
}
