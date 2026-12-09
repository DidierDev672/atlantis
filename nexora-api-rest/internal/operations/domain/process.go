package domain

import (
	"fmt"
	"net/url"
	"strings"
	"time"
	"unicode/utf8"
)

const (
	maxTimeSpentMinutes  = 1440
	maxDescriptionRunes  = 1000
	maxStepsCount        = 30
	maxStepRunes         = 300
	maxObservationsRunes = 2000
)

// NewProcessParams groups the raw attributes required to construct an OperationalProcess aggregate.
type NewProcessParams struct {
	ID               UUID
	ProcessType      string
	RoomID           *string
	ResponsibleID    string
	Priority         string
	TimeSpentMinutes *int
	Description      string
	Steps            []string
	Observations     *string
	EvidencePhotoURL *string
	Details          ProcessDetails
	DetailsMissing   bool
	RequiresRoomHint *bool
	CreatedAt        time.Time
}

// OperationalProcess is the aggregate root representing a registered hotel operational process.
type OperationalProcess struct {
	id               UUID
	processType      ProcessType
	roomID           *EntityID
	responsibleID    EntityID
	priority         Priority
	timeSpentMinutes int
	description      string
	steps            []string
	observations     *string
	evidencePhotoURL *string
	details          ProcessDetails
	createdAt        time.Time
	events           []DomainEvent
}

// NewOperationalProcess validates all common and detail business invariants,
// accumulating every field error into a single ValidationError before returning.
func NewOperationalProcess(params NewProcessParams) (*OperationalProcess, error) {
	errs := NewValidationError()

	id := params.ID
	if id.IsZero() {
		generated, err := NewUUID()
		if err != nil {
			return nil, err
		}
		id = generated
	}

	createdAt := params.CreatedAt.UTC()
	if params.CreatedAt.IsZero() {
		createdAt = time.Now().UTC()
	}

	processType, ptErr := ParseProcessType(params.ProcessType)
	if ptErr != nil {
		errs.Fields = append(errs.Fields, *ptErr)
	}

	var requiresRoom *bool
	if params.Details != nil {
		req := params.Details.RequiresRoomID()
		requiresRoom = &req
	} else if params.RequiresRoomHint != nil {
		requiresRoom = params.RequiresRoomHint
	}

	var parsedRoomID *EntityID
	if requiresRoom != nil {
		if *requiresRoom {
			if params.RoomID == nil || strings.TrimSpace(*params.RoomID) == "" {
				errs.Add("room_id", "required", "room_id is required for this process_type")
			} else if rid, ok := ParseEntityID(*params.RoomID); !ok {
				errs.Add("room_id", "invalid_format", "room_id must be a valid UUID or identifier")
			} else {
				parsedRoomID = &rid
			}
		} else {
			if params.RoomID != nil {
				errs.Add("room_id", "forbidden", "room_id is not allowed for this process_type")
			}
		}
	} else if params.RoomID != nil && strings.TrimSpace(*params.RoomID) != "" {
		if _, ok := ParseEntityID(*params.RoomID); !ok {
			errs.Add("room_id", "invalid_format", "room_id must be a valid UUID or identifier")
		}
	}

	var parsedResponsibleID EntityID
	trimmedResponsible := strings.TrimSpace(params.ResponsibleID)
	switch {
	case trimmedResponsible == "":
		errs.Add("responsible_id", "required", "responsible_id is required")
	default:
		if respID, ok := ParseEntityID(trimmedResponsible); !ok {
			errs.Add("responsible_id", "invalid_format", "responsible_id must be a valid UUID or identifier")
		} else {
			parsedResponsibleID = respID
		}
	}

	priority, prioErr := ParsePriority(params.Priority)
	if prioErr != nil {
		errs.Fields = append(errs.Fields, *prioErr)
	}

	var timeSpent int
	switch {
	case params.TimeSpentMinutes == nil:
		errs.Add("time_spent_minutes", "required", "time_spent_minutes is required")
	case *params.TimeSpentMinutes < 0 || *params.TimeSpentMinutes > maxTimeSpentMinutes:
		errs.Add("time_spent_minutes", "out_of_range", "time_spent_minutes must be between 0 and 1440")
	default:
		timeSpent = *params.TimeSpentMinutes
	}

	trimmedDesc := strings.TrimSpace(params.Description)
	switch {
	case trimmedDesc == "":
		errs.Add("description", "required", "description is required")
	case utf8.RuneCountInString(trimmedDesc) > maxDescriptionRunes:
		errs.Add("description", "too_long", "description must not exceed 1000 characters")
	}

	cleanedSteps := make([]string, 0, len(params.Steps))
	if len(params.Steps) > maxStepsCount {
		errs.Add("steps", "too_many_items", "steps must contain at most 30 items")
	}
	for idx, rawStep := range params.Steps {
		trimmedStep := strings.TrimSpace(rawStep)
		stepLen := utf8.RuneCountInString(trimmedStep)
		switch {
		case stepLen == 0:
			errs.Add(fmt.Sprintf("steps[%d]", idx), "too_short", "step must be between 1 and 300 characters")
		case stepLen > maxStepRunes:
			errs.Add(fmt.Sprintf("steps[%d]", idx), "too_long", "step must be between 1 and 300 characters")
		default:
			cleanedSteps = append(cleanedSteps, trimmedStep)
		}
	}

	var cleanedObservations *string
	if params.Observations != nil {
		if utf8.RuneCountInString(*params.Observations) > maxObservationsRunes {
			errs.Add("observations", "too_long", "observations must not exceed 2000 characters")
		} else if trimmedObs := strings.TrimSpace(*params.Observations); trimmedObs != "" {
			cleanedObservations = &trimmedObs
		}
	}

	var cleanedPhotoURL *string
	if params.EvidencePhotoURL != nil {
		trimmedURL := strings.TrimSpace(*params.EvidencePhotoURL)
		if trimmedURL != "" {
			if !isValidHTTPSURL(trimmedURL) {
				errs.Add("evidence_photo_url", "invalid_url", "evidence_photo_url must be a valid https URL")
			} else {
				cleanedPhotoURL = &trimmedURL
			}
		}
	}

	if ptErr == nil {
		switch {
		case params.DetailsMissing || params.Details == nil:
			errs.Add("details", "required", "details is required")
		case params.Details.Kind() != processType:
			errs.Add("details", "type_mismatch", "details payload does not match process_type")
		default:
			errs.Merge(params.Details.Validate())
		}
	}

	if errs.HasErrors() {
		return nil, errs
	}

	rawEvents := params.Details.Events(parsedRoomID)
	contextualized := make([]DomainEvent, 0, len(rawEvents))
	for _, ev := range rawEvents {
		if ce, ok := ev.(contextualEvent); ok {
			contextualized = append(contextualized, ce.withProcessContext(id, priority, createdAt))
		} else {
			contextualized = append(contextualized, ev)
		}
	}

	return &OperationalProcess{
		id:               id,
		processType:      processType,
		roomID:           parsedRoomID,
		responsibleID:    parsedResponsibleID,
		priority:         priority,
		timeSpentMinutes: timeSpent,
		description:      trimmedDesc,
		steps:            cleanedSteps,
		observations:     cleanedObservations,
		evidencePhotoURL: cleanedPhotoURL,
		details:          params.Details,
		createdAt:        createdAt,
		events:           contextualized,
	}, nil
}

func (p *OperationalProcess) ID() UUID                  { return p.id }
func (p *OperationalProcess) ProcessType() ProcessType  { return p.processType }
func (p *OperationalProcess) RoomID() *EntityID         { return p.roomID }
func (p *OperationalProcess) ResponsibleID() EntityID   { return p.responsibleID }
func (p *OperationalProcess) Priority() Priority        { return p.priority }
func (p *OperationalProcess) TimeSpentMinutes() int     { return p.timeSpentMinutes }
func (p *OperationalProcess) Description() string       { return p.description }
func (p *OperationalProcess) Observations() *string     { return p.observations }
func (p *OperationalProcess) EvidencePhotoURL() *string { return p.evidencePhotoURL }
func (p *OperationalProcess) Details() ProcessDetails   { return p.details }
func (p *OperationalProcess) CreatedAt() time.Time      { return p.createdAt }

// Steps returns a defensive copy of the process execution steps.
func (p *OperationalProcess) Steps() []string {
	out := make([]string, len(p.steps))
	copy(out, p.steps)
	return out
}

// PullEvents returns and clears all pending domain events recorded by the aggregate.
func (p *OperationalProcess) PullEvents() []DomainEvent {
	if len(p.events) == 0 {
		return nil
	}
	out := make([]DomainEvent, len(p.events))
	copy(out, p.events)
	p.events = nil
	return out
}

func isValidHTTPSURL(raw string) bool {
	if strings.ContainsAny(raw, " \t\r\n") {
		return false
	}
	parsed, err := url.ParseRequestURI(raw)
	if err != nil {
		return false
	}
	host := strings.ToLower(parsed.Hostname())
	if host == "" {
		return false
	}
	if parsed.Scheme == "https" {
		return true
	}
	// Allow plain HTTP only for local loopback hosts (e.g., local Supabase storage).
	return parsed.Scheme == "http" && (host == "127.0.0.1" || host == "localhost" || host == "::1")
}
