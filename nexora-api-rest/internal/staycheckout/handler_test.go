package staycheckout_test

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"nexora-api-rest/internal/staycheckout"
)

type mockCheckoutRepo struct {
	items       map[string]staycheckout.StayCheckout
	ensureCount int
}

func newMockCheckoutRepo() *mockCheckoutRepo {
	return &mockCheckoutRepo{
		items: make(map[string]staycheckout.StayCheckout),
	}
}

func (m *mockCheckoutRepo) EnsureTable(ctx context.Context) error {
	m.ensureCount++
	return nil
}

func (m *mockCheckoutRepo) Create(ctx context.Context, c staycheckout.StayCheckout) error {
	_ = m.EnsureTable(ctx)
	m.items[c.StayID] = c
	return nil
}

func (m *mockCheckoutRepo) GetByStayID(ctx context.Context, stayID string) (staycheckout.StayCheckout, error) {
	c, ok := m.items[stayID]
	if !ok {
		return staycheckout.StayCheckout{}, staycheckout.ErrNotFound
	}
	return c, nil
}

func (m *mockCheckoutRepo) List(ctx context.Context) ([]staycheckout.StayCheckout, error) {
	out := make([]staycheckout.StayCheckout, 0, len(m.items))
	for _, item := range m.items {
		out = append(out, item)
	}
	return out, nil
}

type fixedIDGen struct{}

func (fixedIDGen) NewID() staycheckout.ID { return "chk-id-1" }

type fixedClock struct{ now time.Time }

func (f fixedClock) Now() time.Time { return f.now }

func TestStayCheckout_HTTPAndValidations(t *testing.T) {
	repo := newMockCheckoutRepo()
	now := time.Date(2026, 11, 26, 14, 0, 0, 0, time.UTC)
	uc := staycheckout.NewUseCase(repo, fixedIDGen{}, fixedClock{now: now})
	h := staycheckout.NewHandler(uc)

	mux := http.NewServeMux()
	h.Register(mux)
	mux.HandleFunc("GET /stay/{stay_id}/checkout", h.GetByStay)

	t.Run("POST /stay/{stay_id}/checkout happy path", func(t *testing.T) {
		body := []byte(`{
			"id_stay": "stay-101",
			"id_room": "room-202",
			"id_person": ["person-1", "person-2"],
			"id_service_request": "sr-84",
			"payment_deposits": "Nequi",
			"amount": 245000,
			"condition_room": "wrench_sizes",
			"comments": "Todo en orden al entregar llaves"
		}`)

		req := httptest.NewRequest(http.MethodPost, "/stay/stay-101/checkout", bytes.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, req)

		if w.Code != http.StatusCreated {
			t.Fatalf("expected 201 Created, got %d: %s", w.Code, w.Body.String())
		}

		var resp staycheckout.Response
		if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil {
			t.Fatalf("unmarshal response: %v", err)
		}
		if resp.ID != "chk-id-1" {
			t.Errorf("expected ID 'chk-id-1', got %s", resp.ID)
		}
		if resp.PaymentDeposits != "Nequi" {
			t.Errorf("expected payment_deposits 'Nequi', got %s", resp.PaymentDeposits)
		}
		if len(resp.PersonIDs) != 2 {
			t.Errorf("expected 2 person IDs, got %d", len(resp.PersonIDs))
		}
		if repo.ensureCount == 0 {
			t.Errorf("expected EnsureTable to be called on first consumption")
		}
	})

	t.Run("POST /stay/{stay_id}/checkout with full frontend payload (created_at, updated_at, Tarjeta, keys_pending)", func(t *testing.T) {
		body := []byte(`{
			"id": "8533799177894400",
			"id_stay": "e8b8abd74ee52a63",
			"id_room": "2a45ac749faa2848",
			"id_person": [
				"7209a253f2208a74",
				"64765b959a658887"
			],
			"id_service_request": "4fe0d584686b1127",
			"payment_deposits": "Tarjeta",
			"amount": 3381900,
			"condition_room": "keys_pending",
			"comments": "Check-out registrado sin observaciones adicionales",
			"created_by": "ariasdev672@gmail.com",
			"created_at": "2026-11-26T15:05:06.530Z",
			"updated_at": "2026-11-26T15:05:06.530Z"
		}`)

		req := httptest.NewRequest(http.MethodPost, "/stay/e8b8abd74ee52a63/checkout", bytes.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, req)

		if w.Code != http.StatusCreated {
			t.Fatalf("expected 201 Created for frontend payload, got %d: %s", w.Code, w.Body.String())
		}
	})

	t.Run("POST /stay/{stay_id}/checkout with keys_returned_good_condition", func(t *testing.T) {
		body := []byte(`{
			"id": "c4e988c4962d4f3b",
			"id_stay": "9cd290ee51db2e4d",
			"id_room": "b5fcdc475d5d2712",
			"id_person": [
				"878800c5c573de15"
			],
			"id_service_request": "56836d04292bac9f",
			"payment_deposits": "Tarjeta",
			"amount": 285460,
			"condition_room": "keys_returned_good_condition",
			"comments": "Habitación entregada en buen estado",
			"created_by": "ariasdev672@gmail.com",
			"created_at": "2026-11-27T02:57:13.085Z",
			"updated_at": "2026-11-27T02:57:13.085Z"
		}`)

		req := httptest.NewRequest(http.MethodPost, "/stay/9cd290ee51db2e4d/checkout", bytes.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, req)

		if w.Code != http.StatusCreated {
			t.Fatalf("expected 201 Created for keys_returned_good_condition payload, got %d: %s", w.Code, w.Body.String())
		}

		// Test GET /stay/{stay_id}/checkout
		reqGet := httptest.NewRequest(http.MethodGet, "/stay/9cd290ee51db2e4d/checkout", nil)
		wGet := httptest.NewRecorder()
		mux.ServeHTTP(wGet, reqGet)

		if wGet.Code != http.StatusOK {
			t.Fatalf("expected 200 OK on GET /stay/{stay_id}/checkout, got %d: %s", wGet.Code, wGet.Body.String())
		}
		var got staycheckout.Response
		if err := json.Unmarshal(wGet.Body.Bytes(), &got); err != nil {
			t.Fatalf("unmarshal GET response: %v", err)
		}
		if got.StayID != "9cd290ee51db2e4d" || got.ConditionRoom != "keys_returned_good_condition" {
			t.Errorf("unexpected GET response: %+v", got)
		}
	})

	t.Run("validation fails when id_room, id_person, amount or payment_deposits are empty", func(t *testing.T) {
		cases := []struct {
			name string
			body string
		}{
			{
				name: "empty id_room",
				body: `{"id_stay":"s1","id_room":"","id_person":["p1"],"payment_deposits":"Cash","amount":100,"condition_room":"damage"}`,
			},
			{
				name: "empty id_person",
				body: `{"id_stay":"s1","id_room":"r1","id_person":[],"payment_deposits":"Cash","amount":100,"condition_room":"damage"}`,
			},
			{
				name: "missing payment_deposits",
				body: `{"id_stay":"s1","id_room":"r1","id_person":["p1"],"payment_deposits":"","amount":100,"condition_room":"damage"}`,
			},
			{
				name: "invalid payment_deposits",
				body: `{"id_stay":"s1","id_room":"r1","id_person":["p1"],"payment_deposits":"Bitcoin","amount":100,"condition_room":"damage"}`,
			},
			{
				name: "empty or zero amount",
				body: `{"id_stay":"s1","id_room":"r1","id_person":["p1"],"payment_deposits":"Debit Card","amount":0,"condition_room":"damage"}`,
			},
		}

		for _, tc := range cases {
			t.Run(tc.name, func(t *testing.T) {
				req := httptest.NewRequest(http.MethodPost, "/stay/s1/checkout", bytes.NewReader([]byte(tc.body)))
				w := httptest.NewRecorder()
				mux.ServeHTTP(w, req)
				if w.Code != http.StatusUnprocessableEntity {
					t.Fatalf("case %s: expected 422, got %d: %s", tc.name, w.Code, w.Body.String())
				}
			})
		}
	})
}
