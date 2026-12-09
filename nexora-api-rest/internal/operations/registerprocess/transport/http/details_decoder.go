package http

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"strings"

	"nexora-api-rest/internal/operations/domain"
	"nexora-api-rest/internal/operations/registerprocess/application"
)

// ErrMalformedJSON signals a transport-level JSON syntax, type, or unknown-field error (HTTP 400).
var ErrMalformedJSON = errors.New("malformed JSON payload or unknown field")

// DetailsDecoderFunc decodes raw JSON bytes into a typed application.DetailsInput value.
type DetailsDecoderFunc func(raw json.RawMessage) (application.DetailsInput, error)

// DetailsDecoderRegistry maps each process_type key to its strict JSON decoder (OCP).
type DetailsDecoderRegistry struct {
	decoders map[domain.ProcessType]DetailsDecoderFunc
}

// NewDetailsDecoderRegistry creates an empty DetailsDecoderRegistry.
func NewDetailsDecoderRegistry() *DetailsDecoderRegistry {
	return &DetailsDecoderRegistry{
		decoders: make(map[domain.ProcessType]DetailsDecoderFunc),
	}
}

// Register binds a ProcessType to its transport JSON decoder function.
func (r *DetailsDecoderRegistry) Register(processType domain.ProcessType, fn DetailsDecoderFunc) {
	r.decoders[processType] = fn
}

// Decode converts raw details JSON according to processType.
// If raw is empty or JSON null, it returns (nil, nil) so domain validation reports "details" as required.
// If processType is unknown, it verifies JSON syntax and returns (nil, nil) so domain validation reports invalid_enum (422).
func (r *DetailsDecoderRegistry) Decode(rawProcessType string, raw json.RawMessage) (application.DetailsInput, error) {
	trimmed := bytes.TrimSpace(raw)
	if len(trimmed) == 0 || bytes.Equal(trimmed, []byte("null")) {
		return nil, nil
	}
	if !json.Valid(trimmed) || trimmed[0] != '{' {
		return nil, fmt.Errorf("%w: details must be a JSON object", ErrMalformedJSON)
	}

	if r == nil {
		return nil, nil
	}
	pt := domain.ProcessType(strings.TrimSpace(rawProcessType))
	decoderFn, ok := r.decoders[pt]
	if !ok {
		return nil, nil
	}

	decoded, err := decoderFn(trimmed)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrMalformedJSON, err)
	}
	return decoded, nil
}

// NewDefaultDetailsDecoderRegistry constructs a registry with strict decoders for all five process types.
func NewDefaultDetailsDecoderRegistry() *DetailsDecoderRegistry {
	reg := NewDetailsDecoderRegistry()

	reg.Register(domain.ProcessTypeCleaning, func(raw json.RawMessage) (application.DetailsInput, error) {
		var dto cleaningDetailsDTO
		if err := decodeStrictBytes(raw, &dto); err != nil {
			return nil, err
		}
		items := make([]application.CleaningChecklistItemInput, 0, len(dto.Checklist))
		for _, it := range dto.Checklist {
			items = append(items, application.CleaningChecklistItemInput{
				Item:    it.Item,
				Checked: it.Checked,
			})
		}
		return application.CleaningDetailsInput{
			CleaningType: dto.CleaningType,
			Checklist:    items,
		}, nil
	})

	reg.Register(domain.ProcessTypeLaundry, func(raw json.RawMessage) (application.DetailsInput, error) {
		var dto laundryDetailsDTO
		if err := decodeStrictBytes(raw, &dto); err != nil {
			return nil, err
		}
		return application.LaundryDetailsInput{
			LaundryType:  dto.LaundryType,
			OriginRoomID: dto.OriginRoomID,
		}, nil
	})

	reg.Register(domain.ProcessTypeMaintenance, func(raw json.RawMessage) (application.DetailsInput, error) {
		var dto maintenanceDetailsDTO
		if err := decodeStrictBytes(raw, &dto); err != nil {
			return nil, err
		}
		return application.MaintenanceDetailsInput{
			Category:         dto.Category,
			MaintenanceType:  dto.MaintenanceType,
			BlockRoom:        dto.BlockRoom,
			EstimatedCostCOP: dto.EstimatedCostCOP,
		}, nil
	})

	reg.Register(domain.ProcessTypeRoomDamage, func(raw json.RawMessage) (application.DetailsInput, error) {
		var dto roomDamageDetailsDTO
		if err := decodeStrictBytes(raw, &dto); err != nil {
			return nil, err
		}
		return application.RoomDamageDetailsInput{
			AffectedElement:        dto.AffectedElement,
			Severity:               dto.Severity,
			CreateMaintenanceOrder: dto.CreateMaintenanceOrder,
			EstimatedCostCOP:       dto.EstimatedCostCOP,
		}, nil
	})

	reg.Register(domain.ProcessTypeLaundryDamage, func(raw json.RawMessage) (application.DetailsInput, error) {
		var dto laundryDamageDetailsDTO
		if err := decodeStrictBytes(raw, &dto); err != nil {
			return nil, err
		}
		return application.LaundryDamageDetailsInput{
			EquipmentOrArea:    dto.EquipmentOrArea,
			AffectedItems:      dto.AffectedItems,
			Quantity:           dto.Quantity,
			Cause:              dto.Cause,
			StageWhereOccurred: dto.StageWhereOccurred,
			OperatingCostCOP:   dto.OperatingCostCOP,
		}, nil
	})

	return reg
}

func decodeStrictReader(r io.Reader, dst any) error {
	if r == nil {
		return fmt.Errorf("%w: empty body", ErrMalformedJSON)
	}
	dec := json.NewDecoder(r)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		return fmt.Errorf("%w: %v", ErrMalformedJSON, err)
	}
	var trailing any
	if err := dec.Decode(&trailing); !errors.Is(err, io.EOF) {
		return fmt.Errorf("%w: unexpected trailing JSON data", ErrMalformedJSON)
	}
	return nil
}

func decodeStrictBytes(raw []byte, dst any) error {
	return decodeStrictReader(bytes.NewReader(raw), dst)
}
