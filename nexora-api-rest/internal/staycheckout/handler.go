package staycheckout

import (
	"errors"
	"net/http"
	"strings"
	"time"

	"nexora-api-rest/internal/api/httpjson"
	"nexora-api-rest/internal/domain"
)

// Handler expone los endpoints HTTP para el vertical slice staycheckout (Delivery Layer).
type Handler struct {
	uc *UseCase
}

// NewHandler construye el controlador HTTP inyectando el caso de uso (DIP).
func NewHandler(uc *UseCase) *Handler {
	return &Handler{uc: uc}
}

// Register registra los endpoints POST y GET de checkout en el ServeMux.
// Nota: GET /stay/{stay_id}/checkout también es enrutado desde router.go junto a GET /stay/reception/{room_id}
// para evitar colisiones de comodines en Go 1.22+ ServeMux.
func (h *Handler) Register(mux *http.ServeMux) {
	mux.HandleFunc("POST /stay/{stay_id}/checkout", h.Create)
	mux.HandleFunc("POST /stays/{stay_id}/checkout", h.Create)

	mux.HandleFunc("GET /stays/{stay_id}/checkout", h.GetByStay)
	mux.HandleFunc("GET /stay/checkout", h.List)
	mux.HandleFunc("GET /stays/checkout", h.List)
	mux.HandleFunc("GET /stay-checkout", h.List)
}

// CreateRequest representa el payload JSON recibido en POST /stay/{stay_id}/checkout.
type CreateRequest struct {
	ID               string     `json:"id,omitempty"`
	StayID           string     `json:"id_stay"`
	RoomID           string     `json:"id_room"`
	PersonIDs        []string   `json:"id_person"`
	ServiceRequestID string     `json:"id_service_request"`
	PaymentDeposits  string     `json:"payment_deposits"`
	Amount           *float64   `json:"amount"`
	ConditionRoom    string     `json:"condition_room"`
	Comments         string     `json:"comments,omitempty"`
	CreatedBy        string     `json:"created_by,omitempty"`
	CreatedAt        *time.Time `json:"created_at,omitempty"`
	UpdatedAt        *time.Time `json:"updated_at,omitempty"`
}

// Response es la proyección JSON estándar del registro de salida (checkout).
type Response struct {
	ID               string    `json:"id"`
	StayID           string    `json:"id_stay"`
	RoomID           string    `json:"id_room"`
	PersonIDs        []string  `json:"id_person"`
	ServiceRequestID string    `json:"id_service_request"`
	PaymentDeposits  string    `json:"payment_deposits"`
	Amount           float64   `json:"amount"`
	ConditionRoom    string    `json:"condition_room"`
	Comments         string    `json:"comments,omitempty"`
	CreatedBy        string    `json:"created_by"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
}

func newResponse(c StayCheckout) Response {
	persons := c.PersonIDs
	if persons == nil {
		persons = []string{}
	}
	return Response{
		ID:               string(c.ID),
		StayID:           c.StayID,
		RoomID:           c.RoomID,
		PersonIDs:        persons,
		ServiceRequestID: c.ServiceRequestID,
		PaymentDeposits:  string(c.PaymentDeposits),
		Amount:           c.Amount,
		ConditionRoom:    string(c.ConditionRoom),
		Comments:         c.Comments,
		CreatedBy:        c.CreatedBy,
		CreatedAt:        c.CreatedAt,
		UpdatedAt:        c.UpdatedAt,
	}
}

// Create maneja POST /stay/{stay_id}/checkout.
func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	var req CreateRequest
	if err := httpjson.DecodeJSON(r, &req); err != nil {
		httpjson.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	stayID := strings.TrimSpace(r.PathValue("stay_id"))
	if stayID == "" {
		stayID = strings.TrimSpace(req.StayID)
	}
	if req.StayID != "" && stayID == "" {
		stayID = strings.TrimSpace(req.StayID)
	}
	// Si se envió id_stay en el body, tiene prioridad si coincide o si el path viene vacío;
	// si no se envió en el body, se usa el parámetro de ruta {stay_id}.
	if strings.TrimSpace(req.StayID) != "" {
		stayID = strings.TrimSpace(req.StayID)
	}

	createdBy := domain.ActorAuditID(r.Context(), req.CreatedBy)

	created, err := h.uc.Checkout(r.Context(), CreateInput{
		StayID:           stayID,
		RoomID:           req.RoomID,
		PersonIDs:        req.PersonIDs,
		ServiceRequestID: req.ServiceRequestID,
		PaymentDeposits:  req.PaymentDeposits,
		Amount:           req.Amount,
		ConditionRoom:    req.ConditionRoom,
		Comments:         req.Comments,
		CreatedBy:        createdBy,
	})
	if err != nil {
		h.writeError(w, err)
		return
	}

	httpjson.WriteJSON(w, http.StatusCreated, newResponse(created))
}

// GetByStay maneja GET /stay/{stay_id}/checkout y GET /stays/{stay_id}/checkout.
func (h *Handler) GetByStay(w http.ResponseWriter, r *http.Request) {
	stayID := strings.TrimSpace(r.PathValue("stay_id"))
	if stayID == "" {
		stayID = strings.TrimSpace(r.URL.Query().Get("stay_id"))
	}
	if strings.EqualFold(stayID, "all") {
		h.List(w, r)
		return
	}

	item, err := h.uc.GetByStayID(r.Context(), stayID)
	if err != nil {
		h.writeError(w, err)
		return
	}

	httpjson.WriteJSON(w, http.StatusOK, newResponse(item))
}

// List maneja GET /stay/checkout (o GET /stay-checkout) para listar todas las salidas registradas.
func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	if stayID := strings.TrimSpace(r.URL.Query().Get("stay_id")); stayID != "" {
		item, err := h.uc.GetByStayID(r.Context(), stayID)
		if err != nil {
			h.writeError(w, err)
			return
		}
		httpjson.WriteJSON(w, http.StatusOK, newResponse(item))
		return
	}

	items, err := h.uc.List(r.Context())
	if err != nil {
		h.writeError(w, err)
		return
	}

	out := make([]Response, len(items))
	for i, it := range items {
		out[i] = newResponse(it)
	}
	httpjson.WriteJSON(w, http.StatusOK, out)
}

func (h *Handler) writeError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, ErrNotFound):
		httpjson.WriteError(w, http.StatusNotFound, err.Error())
	case errors.Is(err, ErrInvalidID),
		errors.Is(err, ErrEmptyStayID),
		errors.Is(err, ErrEmptyRoomID),
		errors.Is(err, ErrEmptyPersonIDs),
		errors.Is(err, ErrEmptyAmount),
		errors.Is(err, ErrEmptyPaymentDeposits),
		errors.Is(err, ErrInvalidPaymentDeposits),
		errors.Is(err, ErrInvalidConditionRoom):
		httpjson.WriteError(w, http.StatusUnprocessableEntity, err.Error())
	default:
		httpjson.WriteInternalError(w, err)
	}
}
