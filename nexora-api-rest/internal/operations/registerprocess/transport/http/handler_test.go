package http_test

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	nethttp "net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"nexora-api-rest/internal/operations/domain"
	"nexora-api-rest/internal/operations/registerprocess/application"
	transporthttp "nexora-api-rest/internal/operations/registerprocess/transport/http"
)

type stubWriter struct {
	err error
}

func (s *stubWriter) Save(_ context.Context, _ *domain.OperationalProcess) error { return s.err }

type stubRoomChecker struct {
	exists bool
}

func (s *stubRoomChecker) Exists(_ context.Context, _ domain.EntityID) (bool, error) {
	return s.exists, nil
}

type stubStaffChecker struct {
	exists bool
}

func (s *stubStaffChecker) Exists(_ context.Context, _ domain.EntityID) (bool, error) {
	return s.exists, nil
}

type stubTxRunner struct{}

func (stubTxRunner) RunInTx(ctx context.Context, fn func(ctx context.Context) error) error {
	return fn(ctx)
}

type stubEventPublisher struct{}

func (stubEventPublisher) Publish(_ context.Context, _ ...domain.DomainEvent) error { return nil }

func newTestServer(writerErr error, roomExists, staffExists bool) *nethttp.ServeMux {
	silentLogger := slog.New(slog.NewTextHandler(io.Discard, nil))
	uc := application.NewRegisterProcessUseCase(
		&stubWriter{err: writerErr},
		&stubRoomChecker{exists: roomExists},
		&stubStaffChecker{exists: staffExists},
		stubTxRunner{},
		stubEventPublisher{},
		application.NewDefaultDetailsBuilderRegistry(),
	)
	handler := transporthttp.NewHandler(uc, transporthttp.NewDefaultDetailsDecoderRegistry(), silentLogger)
	mux := nethttp.NewServeMux()
	mux.HandleFunc("POST /api/v1/operational-processes", handler.Handle)
	return mux
}

func TestHandler_AllFiveProcessTypes_201Created(t *testing.T) {
	cases := []struct {
		name        string
		processType string
		payload     string
	}{
		{
			name:        "cleaning",
			processType: "cleaning",
			payload: `{
				"process_type": "cleaning",
				"room_id": "3f1b7c0e-6a1c-4c3e-9d7a-0a8f1f6d2b11",
				"responsible_id": "9a2e5d44-1b7f-4e0a-8c55-2f4f7a3c9e10",
				"priority": "medium",
				"time_spent_minutes": 35,
				"description": "Checkout cleaning of room 204",
				"steps": ["Strip bed", "Clean bathroom", "Restock amenities"],
				"observations": "Guest left a stain on the carpet",
				"evidence_photo_url": "https://cdn.example.com/evidence/204.jpg",
				"details": {
					"cleaning_type": "checkout",
					"checklist": [
						{ "item": "bed", "checked": true },
						{ "item": "bathroom", "checked": true },
						{ "item": "minibar_checked", "checked": false }
					]
				}
			}`,
		},
		{
			name:        "laundry",
			processType: "laundry",
			payload: `{
				"process_type": "laundry",
				"responsible_id": "9a2e5d44-1b7f-4e0a-8c55-2f4f7a3c9e10",
				"priority": "low",
				"time_spent_minutes": 50,
				"description": "Washing bed sheets from room 204",
				"details": {
					"laundry_type": "sheets",
					"origin_room_id": "3f1b7c0e-6a1c-4c3e-9d7a-0a8f1f6d2b11"
				}
			}`,
		},
		{
			name:        "maintenance",
			processType: "maintenance",
			payload: `{
				"process_type": "maintenance",
				"room_id": "3f1b7c0e-6a1c-4c3e-9d7a-0a8f1f6d2b11",
				"responsible_id": "9a2e5d44-1b7f-4e0a-8c55-2f4f7a3c9e10",
				"priority": "high",
				"time_spent_minutes": 90,
				"description": "Repair air conditioning leak",
				"details": {
					"category": "air_conditioning",
					"maintenance_type": "corrective",
					"block_room": true,
					"estimated_cost_cop": 250000
				}
			}`,
		},
		{
			name:        "room_damage",
			processType: "room_damage",
			payload: `{
				"process_type": "room_damage",
				"room_id": "3f1b7c0e-6a1c-4c3e-9d7a-0a8f1f6d2b11",
				"responsible_id": "9a2e5d44-1b7f-4e0a-8c55-2f4f7a3c9e10",
				"priority": "high",
				"time_spent_minutes": 15,
				"description": "Cracked television screen found during checkout inspection",
				"details": {
					"affected_element": "television",
					"severity": "severe",
					"create_maintenance_order": true,
					"estimated_cost_cop": 1200000
				}
			}`,
		},
		{
			name:        "laundry_damage",
			processType: "laundry_damage",
			payload: `{
				"process_type": "laundry_damage",
				"responsible_id": "9a2e5d44-1b7f-4e0a-8c55-2f4f7a3c9e10",
				"priority": "high",
				"time_spent_minutes": 10,
				"description": "Sheets torn during drying",
				"details": {
					"equipment_or_area": "dryer_2",
					"affected_items": "King size sheets",
					"quantity": 4,
					"cause": "tear",
					"stage_where_occurred": "drying",
					"operating_cost_cop": 180000
				}
			}`,
		},
	}

	srv := newTestServer(nil, true, true)

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(nethttp.MethodPost, "/api/v1/operational-processes", strings.NewReader(tc.payload))
			req.Header.Set("Content-Type", "application/json")
			rec := httptest.NewRecorder()

			srv.ServeHTTP(rec, req)

			if rec.Code != nethttp.StatusCreated {
				t.Fatalf("expected 201 Created, got %d: %s", rec.Code, rec.Body.String())
			}

			var resp transporthttp.RegisterProcessResponse
			if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
				t.Fatalf("decode response: %v", err)
			}
			if resp.ID == "" || resp.ProcessType != tc.processType || resp.CreatedAt.IsZero() {
				t.Fatalf("unexpected response body: %+v", resp)
			}

			wantLocation := "/api/v1/operational-processes/" + resp.ID
			if got := rec.Header().Get("Location"); got != wantLocation {
				t.Fatalf("expected Location %q, got %q", wantLocation, got)
			}
		})
	}
}

func TestHandler_ErrorMapping(t *testing.T) {
	t.Run("400 on malformed JSON", func(t *testing.T) {
		srv := newTestServer(nil, true, true)
		req := httptest.NewRequest(nethttp.MethodPost, "/api/v1/operational-processes", bytes.NewBufferString(`{"process_type":`))
		rec := httptest.NewRecorder()

		srv.ServeHTTP(rec, req)

		if rec.Code != nethttp.StatusBadRequest {
			t.Fatalf("expected 400, got %d", rec.Code)
		}
		assertErrorCode(t, rec.Body.Bytes(), "BAD_REQUEST")
	})

	t.Run("400 on unknown field in top-level or details", func(t *testing.T) {
		srv := newTestServer(nil, true, true)

		topUnknown := `{"process_type":"laundry","unknown_top":true,"responsible_id":"9a2e5d44-1b7f-4e0a-8c55-2f4f7a3c9e10","priority":"low","time_spent_minutes":10,"description":"test","details":{"laundry_type":"sheets","origin_room_id":"3f1b7c0e-6a1c-4c3e-9d7a-0a8f1f6d2b11"}}`
		req1 := httptest.NewRequest(nethttp.MethodPost, "/api/v1/operational-processes", strings.NewReader(topUnknown))
		rec1 := httptest.NewRecorder()
		srv.ServeHTTP(rec1, req1)
		if rec1.Code != nethttp.StatusBadRequest {
			t.Fatalf("expected 400 for unknown top-level field, got %d", rec1.Code)
		}
		assertErrorCode(t, rec1.Body.Bytes(), "BAD_REQUEST")

		detailUnknown := `{"process_type":"laundry","responsible_id":"9a2e5d44-1b7f-4e0a-8c55-2f4f7a3c9e10","priority":"low","time_spent_minutes":10,"description":"test","details":{"laundry_type":"sheets","origin_room_id":"3f1b7c0e-6a1c-4c3e-9d7a-0a8f1f6d2b11","extra_field":1}}`
		req2 := httptest.NewRequest(nethttp.MethodPost, "/api/v1/operational-processes", strings.NewReader(detailUnknown))
		rec2 := httptest.NewRecorder()
		srv.ServeHTTP(rec2, req2)
		if rec2.Code != nethttp.StatusBadRequest {
			t.Fatalf("expected 400 for unknown details field, got %d", rec2.Code)
		}
		assertErrorCode(t, rec2.Body.Bytes(), "BAD_REQUEST")
	})

	t.Run("422 on domain validation errors with accumulated fields", func(t *testing.T) {
		srv := newTestServer(nil, true, true)
		payload := `{
			"process_type": "maintenance",
			"responsible_id": "9a2e5d44-1b7f-4e0a-8c55-2f4f7a3c9e10",
			"priority": "high",
			"time_spent_minutes": 25,
			"description": "Fix leak",
			"details": {
				"category": "plumbing",
				"maintenance_type": "corrective",
				"block_room": false,
				"estimated_cost_cop": -100
			}
		}`
		req := httptest.NewRequest(nethttp.MethodPost, "/api/v1/operational-processes", strings.NewReader(payload))
		rec := httptest.NewRecorder()

		srv.ServeHTTP(rec, req)

		if rec.Code != nethttp.StatusUnprocessableEntity {
			t.Fatalf("expected 422, got %d: %s", rec.Code, rec.Body.String())
		}
		env := assertErrorCode(t, rec.Body.Bytes(), "VALIDATION_ERROR")
		if len(env.Error.Fields) != 2 {
			t.Fatalf("expected 2 field errors (room_id + details.estimated_cost_cop), got %+v", env.Error.Fields)
		}
	})

	t.Run("500 on unexpected internal error without leaking internal details", func(t *testing.T) {
		srv := newTestServer(errors.New("pq: password authentication failed for postgres"), true, true)
		payload := `{
			"process_type": "laundry",
			"responsible_id": "9a2e5d44-1b7f-4e0a-8c55-2f4f7a3c9e10",
			"priority": "low",
			"time_spent_minutes": 10,
			"description": "Sheet washing",
			"details": {
				"laundry_type": "sheets",
				"origin_room_id": "3f1b7c0e-6a1c-4c3e-9d7a-0a8f1f6d2b11"
			}
		}`
		req := httptest.NewRequest(nethttp.MethodPost, "/api/v1/operational-processes", strings.NewReader(payload))
		rec := httptest.NewRecorder()

		srv.ServeHTTP(rec, req)

		if rec.Code != nethttp.StatusInternalServerError {
			t.Fatalf("expected 500, got %d", rec.Code)
		}
		rawBody := rec.Body.String()
		if strings.Contains(rawBody, "postgres") || strings.Contains(rawBody, "password") {
			t.Fatalf("internal error leaked sensitive details: %s", rawBody)
		}
		assertErrorCode(t, []byte(rawBody), "INTERNAL_ERROR")
	})
}

func assertErrorCode(t *testing.T, raw []byte, wantCode string) transporthttp.ErrorEnvelope {
	t.Helper()
	var env transporthttp.ErrorEnvelope
	if err := json.Unmarshal(raw, &env); err != nil {
		t.Fatalf("unmarshal error envelope: %v (%s)", err, string(raw))
	}
	if env.Error.Code != wantCode {
		t.Fatalf("expected error.code %q, got %q (%+v)", wantCode, env.Error.Code, env)
	}
	if env.Error.Message == "" {
		t.Fatalf("expected non-empty error.message")
	}
	return env
}
