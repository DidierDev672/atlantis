import { useCallback, useState } from 'react';
import { api } from '../../../lib/api';
import { dispatchPlanetNotificationToast } from '../../../shared/lib/dispatch-planet-notification';
import { useNotificationsFeedStore } from '../../../shared/lib/notifications-feed-store';
import { validateStatusCode } from '../../../shared/lib/status-code-validator';
import type { PersonApiResponse } from '../domain/reserva';
import {
  buildReservePayload,
  mapSubmitErrorFeedback,
  validateReservaFields,
  type RoomOption,
  type SubmitFeedbackState,
  type SuccessReservationSummary,
} from '../domain/reserva-form-config';
import { executeBalancedRequest } from '../infrastructure/api-load-balancer';
import { invalidateReservasListCache } from '../infrastructure/api-reserva-list-repository';

interface ExecuteReservaSubmitParams {
  selectedPersonId: string;
  selectedPersonIds: string[];
  companions: PersonApiResponse[];
  checkInDate: string;
  checkOutDate: string;
  numberOfGuests: number;
  selectedRoom?: RoomOption;
  selectedPerson?: PersonApiResponse;
  nights: number;
  effectiveTotalPrice: number;
  stateValue: string;
  stateLabel: string;
  onValidationErrors: (errs: Record<string, string>) => void;
}

export function useReservaSubmit() {
  const [submitting, setSubmitting] = useState(false);
  const [submitStatusCode, setSubmitStatusCode] = useState<number | null>(null);
  const [submitFeedback, setSubmitFeedback] =
    useState<SubmitFeedbackState | null>(null);
  const [successReservation, setSuccessReservation] =
    useState<SuccessReservationSummary | null>(null);

  const resetSubmitState = useCallback(() => {
    setSubmitStatusCode(null);
    setSubmitFeedback(null);
    setSuccessReservation(null);
  }, []);

  const submitReservation = useCallback(
    async (params: ExecuteReservaSubmitParams) => {
      const validationErrors = validateReservaFields({
        selectedPersonId: params.selectedPersonId,
        checkInDate: params.checkInDate,
        checkOutDate: params.checkOutDate,
        numberOfGuests: params.numberOfGuests,
        selectedRoom: params.selectedRoom,
        effectiveTotalPrice: params.effectiveTotalPrice,
      });
      params.onValidationErrors(validationErrors);
      if (Object.keys(validationErrors).length > 0) return;

      setSubmitting(true);
      setSubmitStatusCode(null);
      setSubmitFeedback(null);

      const reservePayload = buildReservePayload({
        selectedPersonId: params.selectedPersonId,
        selectedPersonIds: params.selectedPersonIds,
        companions: params.companions,
        checkInDate: params.checkInDate,
        checkOutDate: params.checkOutDate,
        numberOfGuests: params.numberOfGuests,
        stateValue: params.stateValue,
        effectiveTotalPrice: params.effectiveTotalPrice,
      });

      try {
        const response = await executeBalancedRequest(async () =>
          api.post<unknown>('/reserve', reservePayload, {
            validateStatus: () => true,
          })
        );

        const validation = validateStatusCode(response.status);
        setSubmitStatusCode(response.status);

        if (validation.isValid) {
          invalidateReservasListCache();
          const guestDisplay =
            params.selectedPerson?.name || 'Huésped registrado';
          const roomSuffix = params.selectedRoom?.number
            ? ` · Habitación ${params.selectedRoom.number}`
            : '';

          dispatchPlanetNotificationToast({
            id: `reserva-created-${params.selectedPersonId}-${params.checkInDate}`,
            level: 'success',
            title: `Reserva ${params.stateLabel}${roomSuffix}`,
            description: `${guestDisplay} · ${params.checkInDate} al ${params.checkOutDate}`,
            timeLabel: 'Recién creada',
            duration: 6000,
          });
          useNotificationsFeedStore.getState().pushNotification({
            id: `reserva-created-${params.selectedPersonId}-${params.checkInDate}`,
            title: `Reserva ${params.stateLabel}${roomSuffix}`,
            description: `${guestDisplay} · ${params.checkInDate} al ${params.checkOutDate}`,
            level: 'success',
            timeLabel: 'Recién creada',
            navId: 'reservas',
          });

          setSubmitFeedback({
            type: 'success',
            title: validation.title || '¡Reserva confirmada con éxito!',
            message:
              validation.message ||
              '¡Excelente trabajo! La reserva se registró y aseguró con éxito en el sistema.',
            statusCode: response.status,
          });
          setSuccessReservation({
            roomNumber: params.selectedRoom?.number || '',
            roomFloor: params.selectedRoom?.floor ?? '',
            personName: params.selectedPerson?.name || 'Huésped registrado',
            checkInDate: params.checkInDate,
            checkOutDate: params.checkOutDate,
            nights: Math.max(params.nights, 1),
            numberOfGuests: params.numberOfGuests,
            stateLabel: params.stateLabel,
            totalPrice: params.effectiveTotalPrice,
          });
        } else {
          setSubmitFeedback(mapSubmitErrorFeedback(response.status, validation));
        }
      } catch {
        const netVal = validateStatusCode(0);
        setSubmitStatusCode(0);
        setSubmitFeedback({
          type: 'error',
          title: netVal.title || 'Pequeña pausa de conexión',
          message:
            netVal.message ||
            'Tuvimos una pequeña dificultad de conexión con el servidor. No te preocupes: tus datos no se perdieron y siguen aquí en el formulario. Prueba de nuevo en un instante.',
          statusCode: 0,
        });
      } finally {
        setSubmitting(false);
      }
    },
    []
  );

  return {
    submitting,
    submitStatusCode,
    submitFeedback,
    setSubmitFeedback,
    successReservation,
    submitReservation,
    resetSubmitState,
  };
}
