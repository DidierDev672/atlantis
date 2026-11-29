package staycheckout

import (
	"errors"
	"strings"
	"time"
)

// ID identifica de forma unívoca un registro de salida de recepción (checkout).
type ID string

func (id ID) String() string {
	return string(id)
}

// PaymentDeposit representa el método de pago de depósito permitido en el checkout.
type PaymentDeposit string

const (
	PaymentDepositDebitCard    PaymentDeposit = "Debit Card"
	PaymentDepositCash         PaymentDeposit = "Cash"
	PaymentDepositBankTransfer PaymentDeposit = "Bank_Transfer"
	PaymentDepositNequi        PaymentDeposit = "Nequi"
)

// ParsePaymentDeposit valida y normaliza el tipo de pago seleccionado (en inglés o español).
func ParsePaymentDeposit(raw string) (PaymentDeposit, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", ErrEmptyPaymentDeposits
	}

	switch strings.ToLower(trimmed) {
	case "debit card", "debit_card", "debitcard", "card", "credit card", "credit_card",
		"tarjeta", "tarjeta debito", "tarjeta débito", "tarjeta credito", "tarjeta crédito",
		"tarjeta de credito", "tarjeta de crédito":
		return PaymentDepositDebitCard, nil
	case "cash", "efectivo":
		return PaymentDepositCash, nil
	case "bank_transfer", "bank transfer", "banktransfer", "transfer",
		"transferencia", "transferencia bancaria", "transferencia_bancaria":
		return PaymentDepositBankTransfer, nil
	case "nequi":
		return PaymentDepositNequi, nil
	default:
		return "", ErrInvalidPaymentDeposits
	}
}

// RoomCondition representa la condición de la habitación al momento de la salida.
type RoomCondition string

const (
	RoomConditionWrenchSizes               RoomCondition = "wrench_sizes"
	RoomConditionKeysReturnedGoodCondition RoomCondition = "keys_returned_good_condition"
	RoomConditionKeysPending               RoomCondition = "keys_pending"
	RoomConditionDamage                    RoomCondition = "damage"
	RoomConditionGood                      RoomCondition = "good"
)

// ParseRoomCondition valida y normaliza el estado físico de la habitación en el checkout.
func ParseRoomCondition(raw string) (RoomCondition, error) {
	trimmed := strings.ToLower(strings.TrimSpace(raw))
	if trimmed == "" {
		return "", ErrInvalidConditionRoom
	}

	switch trimmed {
	case "wrench_sizes", "wrench sizes":
		return RoomConditionWrenchSizes, nil
	case "keys_returned_good_condition", "keys returned good condition":
		return RoomConditionKeysReturnedGoodCondition, nil
	case "keys_pending", "keys pending", "llaves_pendientes", "llaves pendientes":
		return RoomConditionKeysPending, nil
	case "damage", "damaged", "with_damage", "daño", "dano", "daños", "danos":
		return RoomConditionDamage, nil
	case "good", "good_condition", "ok", "clean", "optimal", "bueno", "buen_estado", "sin_novedad":
		return RoomConditionGood, nil
	default:
		if strings.Contains(trimmed, "key") || strings.Contains(trimmed, "good") || strings.Contains(trimmed, "damage") || strings.Contains(trimmed, "wrench") {
			return RoomCondition(trimmed), nil
		}
		return "", ErrInvalidConditionRoom
	}
}

// Errores centinela del dominio para violaciones de reglas de negocio.
var (
	ErrNotFound               = errors.New("stay checkout not found")
	ErrInvalidID              = errors.New("id is required")
	ErrEmptyStayID            = errors.New("id_stay is required and cannot be empty")
	ErrEmptyRoomID            = errors.New("id_room is required and cannot be empty")
	ErrEmptyPersonIDs         = errors.New("id_person is required and must contain at least one person")
	ErrEmptyAmount            = errors.New("amount is required and must be greater than zero")
	ErrEmptyPaymentDeposits   = errors.New("payment_deposits is required: you must select a payment type")
	ErrInvalidPaymentDeposits = errors.New("payment_deposits must be one of: Debit Card, Cash, Bank_Transfer, Nequi")
	ErrInvalidConditionRoom   = errors.New("condition_room must be one of: wrench_sizes, damage")
)

// StayCheckout es la entidad raíz del dominio para la salida de recepción.
type StayCheckout struct {
	ID               ID
	StayID           string
	RoomID           string
	PersonIDs        []string
	ServiceRequestID string
	PaymentDeposits  PaymentDeposit
	Amount           float64
	ConditionRoom    RoomCondition
	Comments         string
	CreatedBy        string
	CreatedAt        time.Time
	UpdatedAt        time.Time
}

// NewStayCheckout construye y valida todas las invariantes de dominio para la salida de recepción.
func NewStayCheckout(
	id ID,
	stayID string,
	roomID string,
	personIDs []string,
	serviceRequestID string,
	paymentDepositsRaw string,
	amount *float64,
	conditionRoomRaw string,
	comments string,
	createdBy string,
	now time.Time,
) (StayCheckout, error) {
	trimmedID := ID(strings.TrimSpace(string(id)))
	if trimmedID == "" {
		return StayCheckout{}, ErrInvalidID
	}

	trimmedStayID := strings.TrimSpace(stayID)
	if trimmedStayID == "" {
		return StayCheckout{}, ErrEmptyStayID
	}

	trimmedRoomID := strings.TrimSpace(roomID)
	if trimmedRoomID == "" {
		return StayCheckout{}, ErrEmptyRoomID
	}

	cleanPersons := make([]string, 0, len(personIDs))
	for _, p := range personIDs {
		tp := strings.TrimSpace(p)
		if tp == "" {
			return StayCheckout{}, ErrEmptyPersonIDs
		}
		cleanPersons = append(cleanPersons, tp)
	}
	if len(cleanPersons) == 0 {
		return StayCheckout{}, ErrEmptyPersonIDs
	}

	paymentDeposit, err := ParsePaymentDeposit(paymentDepositsRaw)
	if err != nil {
		return StayCheckout{}, err
	}

	if amount == nil || *amount <= 0 {
		return StayCheckout{}, ErrEmptyAmount
	}

	conditionRoom, err := ParseRoomCondition(conditionRoomRaw)
	if err != nil {
		return StayCheckout{}, err
	}

	if now.IsZero() {
		now = time.Now().UTC()
	}

	return StayCheckout{
		ID:               trimmedID,
		StayID:           trimmedStayID,
		RoomID:           trimmedRoomID,
		PersonIDs:        cleanPersons,
		ServiceRequestID: strings.TrimSpace(serviceRequestID),
		PaymentDeposits:  paymentDeposit,
		Amount:           *amount,
		ConditionRoom:    conditionRoom,
		Comments:         strings.TrimSpace(comments),
		CreatedBy:        strings.TrimSpace(createdBy),
		CreatedAt:        now,
		UpdatedAt:        now,
	}, nil
}
