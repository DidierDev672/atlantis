import type { ReservaViewItem } from './reserva-list-types';

export interface StayVerificationRecord {
  id?: string;
  reservation_id?: string | null;
  room_id?: string | null;
  status?: string | null;
}

export type ReservaReceptionSource = 'stay' | 'reserva_state' | 'none';

export interface ReservaReceptionStatusResult {
  /** Indica si la reserva ya cuenta con recepción/estancia activa o finalizada. */
  isRecepcionada: boolean;
  /** Indica si tiene un identificador de habitación válido asignado. */
  hasAssignedRoom: boolean;
  /** Verdadero únicamente cuando ya está recepcionada Y tiene habitación asignada. */
  isRecepcionadaConHabitacion: boolean;
  /** ID de la habitación asignada resuelto desde la estancia o la reserva. */
  assignedRoomId: string | null;
  /** ID de la estancia vinculada si existe registro en `/stay`. */
  stayId: string | null;
  /** Etiqueta legible para UI. */
  statusLabel: string;
  /** Fuente de verificación utilizada. */
  source: ReservaReceptionSource;
}

export interface ReservasReceptionSummary {
  total: number;
  recepcionadasConHabitacion: number;
  pendientesRecepcion: number;
  conHabitacionSinRecepcion: number;
}

const NON_ACTIVE_STAY_STATES = new Set([
  'canceled',
  'cancelled',
  'cancelada',
  'no show',
  'no se presento',
  'no_show',
]);

const CHECKED_IN_RESERVA_STATES = new Set([
  'progress',
  'progreso',
  'in progress',
  'in_progress',
  'en curso',
  'checked_in',
  'checked-in',
  'recepcionada',
  'completed',
  'completada',
  'finalizada',
]);

function normalizeId(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return null;
  return trimmed;
}

function normalizeState(raw?: string | null): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Indexa registros de estancias (`/stay`) por `reservation_id`,
 * ignorando estancias canceladas o anuladas.
 */
export function indexStaysByReservationId(
  stays: ReadonlyArray<StayVerificationRecord>
): Map<string, StayVerificationRecord> {
  const map = new Map<string, StayVerificationRecord>();

  for (const stay of stays) {
    const reservationId = normalizeId(stay.reservation_id);
    if (!reservationId) continue;

    const stayState = normalizeState(stay.status);
    if (NON_ACTIVE_STAY_STATES.has(stayState)) continue;

    const existing = map.get(reservationId);
    const currentHasRoom = Boolean(normalizeId(stay.room_id));
    const existingHasRoom = Boolean(normalizeId(existing?.room_id));

    if (!existing || (currentHasRoom && !existingHasRoom)) {
      map.set(reservationId, stay);
    }
  }

  return map;
}

/**
 * Verifica si una reserva ya fue recepcionada y tiene una habitación asignada,
 * contrastando tanto las estancias registradas (`/stay`) como el estado/roomId propios de la reserva.
 */
export function verifyReservaReceptionAndRoom(
  reserva: Pick<ReservaViewItem, 'id' | 'roomId' | 'state'>,
  staysByReservationId?: ReadonlyMap<string, StayVerificationRecord>
): ReservaReceptionStatusResult {
  const linkedStay = staysByReservationId?.get(reserva.id);
  const reservaRoomId = normalizeId(reserva.roomId);

  if (linkedStay) {
    const assignedRoomId = normalizeId(linkedStay.room_id) ?? reservaRoomId;
    const hasAssignedRoom = Boolean(assignedRoomId);
    return {
      isRecepcionada: true,
      hasAssignedRoom,
      isRecepcionadaConHabitacion: hasAssignedRoom,
      assignedRoomId,
      stayId: normalizeId(linkedStay.id),
      statusLabel: hasAssignedRoom
        ? 'Recepcionada · Hab. asignada'
        : 'Recepcionada · Sin habitación',
      source: 'stay',
    };
  }

  const normalizedReservaState = normalizeState(reserva.state);
  const isRecepcionada = CHECKED_IN_RESERVA_STATES.has(normalizedReservaState);
  const hasAssignedRoom = Boolean(reservaRoomId);
  const isRecepcionadaConHabitacion = isRecepcionada && hasAssignedRoom;

  let statusLabel = 'Por recepcionar';
  if (isRecepcionadaConHabitacion) {
    statusLabel = 'Recepcionada · Hab. asignada';
  } else if (isRecepcionada) {
    statusLabel = 'Recepcionada · Sin habitación';
  } else if (hasAssignedRoom) {
    statusLabel = 'Hab. asignada · Por recepcionar';
  }

  return {
    isRecepcionada,
    hasAssignedRoom,
    isRecepcionadaConHabitacion,
    assignedRoomId: reservaRoomId,
    stayId: null,
    statusLabel,
    source: isRecepcionada ? 'reserva_state' : 'none',
  };
}

/**
 * Filtra y devuelve únicamente las reservas que ya están recepcionadas y cuentan con habitación asignada.
 */
export function filterReservasRecepcionadasConHabitacion(
  items: ReadonlyArray<ReservaViewItem>,
  stays: ReadonlyArray<StayVerificationRecord> = []
): ReservaViewItem[] {
  const staysMap = indexStaysByReservationId(stays);
  return items.filter(
    (item) =>
      (item.receptionStatus ?? verifyReservaReceptionAndRoom(item, staysMap))
        .isRecepcionadaConHabitacion
  );
}

/**
 * Evalúa un lote de reservas junto con estancias activas y entrega el listado enriquecido + métricas.
 */
export function evaluateReservasReceptionStatus(
  items: ReadonlyArray<ReservaViewItem>,
  stays: ReadonlyArray<StayVerificationRecord> = []
): {
  items: ReservaViewItem[];
  summary: ReservasReceptionSummary;
} {
  const staysMap = indexStaysByReservationId(stays);
  let recepcionadasConHabitacion = 0;
  let conHabitacionSinRecepcion = 0;
  let pendientesRecepcion = 0;

  const enriched = items.map((item) => {
    const receptionStatus = verifyReservaReceptionAndRoom(item, staysMap);
    if (receptionStatus.isRecepcionadaConHabitacion) {
      recepcionadasConHabitacion += 1;
    } else {
      pendientesRecepcion += 1;
      if (receptionStatus.hasAssignedRoom) {
        conHabitacionSinRecepcion += 1;
      }
    }
    return {
      ...item,
      receptionStatus,
    };
  });

  return {
    items: enriched,
    summary: {
      total: items.length,
      recepcionadasConHabitacion,
      pendientesRecepcion,
      conHabitacionSinRecepcion,
    },
  };
}

/**
 * Extrae y normaliza estancias desde la respuesta cruda de `/stay` y el respaldo local.
 */
export function extractStaysForVerification(
  rawStayResponse: unknown
): StayVerificationRecord[] {
  const result: StayVerificationRecord[] = [];

  const pushEntry = (raw: Record<string, unknown>) => {
    const reservationId = normalizeId(
      typeof raw.reservation_id === 'string'
        ? raw.reservation_id
        : typeof raw.reservaId === 'string'
          ? raw.reservaId
          : undefined
    );
    const roomId = normalizeId(
      typeof raw.room_id === 'string'
        ? raw.room_id
        : typeof raw.habitacionId === 'string'
          ? raw.habitacionId
          : undefined
    );
    if (!reservationId && !roomId) return;
    result.push({
      id: typeof raw.id === 'string' ? raw.id : undefined,
      reservation_id: reservationId,
      room_id: roomId,
      status:
        typeof raw.status === 'string'
          ? raw.status
          : typeof raw.estado === 'string'
            ? raw.estado
            : null,
    });
  };

  if (Array.isArray(rawStayResponse)) {
    rawStayResponse.forEach((entry) => {
      if (entry && typeof entry === 'object') {
        pushEntry(entry as Record<string, unknown>);
      }
    });
  } else if (rawStayResponse && typeof rawStayResponse === 'object') {
    const obj = rawStayResponse as Record<string, unknown>;
    const nested = Array.isArray(obj.data)
      ? obj.data
      : Array.isArray(obj.stays)
        ? obj.stays
        : null;
    if (nested) {
      nested.forEach((entry) => {
        if (entry && typeof entry === 'object') {
          pushEntry(entry as Record<string, unknown>);
        }
      });
    } else if (obj.id || obj.reservation_id) {
      pushEntry(obj);
    }
  }

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const rawLocal = window.localStorage.getItem('nexora_recepciones_list');
      if (rawLocal) {
        const parsed = JSON.parse(rawLocal) as unknown;
        if (Array.isArray(parsed)) {
          parsed.forEach((entry) => {
            if (entry && typeof entry === 'object') {
              pushEntry(entry as Record<string, unknown>);
            }
          });
        }
      }
    }
  } catch {
    // Ignorar lectura local si localStorage no está disponible
  }

  return result;
}
