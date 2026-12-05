import { api } from '../../../lib/api';
import {
  validateStatusCode,
  type StatusCodeValidationResult,
} from '../../../shared/lib/status-code-validator';
import type { AutoFinalizeReservePayload } from '../domain/reserva-auto-finalization';
import { executeBalancedRequest } from './api-load-balancer';

export interface AutoFinalizeApiResult {
  ok: boolean;
  statusCode: number;
  validation: StatusCodeValidationResult;
}

/**
 * Ejecuta la finalización automática de una reserva vencida en `PUT /reserve/{id}`
 * (con respaldo en `PUT /stay/{stayId}` si aplica) liberando la habitación asociada.
 */
export async function putAutoFinalizeReservaApi(params: {
  reservaId: string;
  stayId?: string | null;
  payload: AutoFinalizeReservePayload;
}): Promise<AutoFinalizeApiResult> {
  const rawReservaId = params.reservaId.replace(/^stay-/, '').trim();
  const cleanId = encodeURIComponent(rawReservaId);

  try {
    let response = await executeBalancedRequest(() =>
      api.put<unknown>(`/reserve/${cleanId}`, params.payload, {
        validateStatus: () => true,
      })
    );

    if (response.status === 404) {
      const targetStayId = encodeURIComponent(
        (params.stayId && params.stayId.trim()) || rawReservaId
      );
      response = await executeBalancedRequest(() =>
        api.put<unknown>(
          `/stay/${targetStayId}`,
          {
            room_id: params.payload.room_id,
            reservation_id: params.reservaId.startsWith('stay-')
              ? ''
              : rawReservaId,
            person_ids: params.payload.person_id
              ? [params.payload.person_id]
              : [],
            check_in_date: params.payload.check_in_date,
            check_out_date: params.payload.check_out_date,
            payment_method: 'card',
            security_deposit: 0,
            remarks: params.payload.remarks,
            status: 'completed',
          },
          { validateStatus: () => true }
        )
      );
    } else if (params.stayId && params.stayId.trim()) {
      // Si además tenía estancia activa en /stay, sincronizar su liberación en segundo plano
      const cleanStayId = encodeURIComponent(params.stayId.trim());
      void executeBalancedRequest(() =>
        api.put<unknown>(
          `/stay/${cleanStayId}`,
          {
            room_id: params.payload.room_id,
            reservation_id: rawReservaId,
            person_ids: params.payload.person_id
              ? [params.payload.person_id]
              : [],
            check_in_date: params.payload.check_in_date,
            check_out_date: params.payload.check_out_date,
            payment_method: 'card',
            security_deposit: 0,
            remarks: params.payload.remarks,
            status: 'completed',
          },
          { validateStatus: () => true }
        )
      ).catch(() => {
        // Sincronización complementaria no bloqueante
      });
    }

    const validation = validateStatusCode(response.status);
    return {
      ok: validation.isValid,
      statusCode: response.status,
      validation,
    };
  } catch {
    const validation = validateStatusCode(0);
    return {
      ok: false,
      statusCode: 0,
      validation,
    };
  }
}
