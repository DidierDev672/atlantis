import type { ReservaApiDto, ReservaViewItem } from './reserva-list-types';

export type ReservaStateInput =
  | Pick<ReservaApiDto, 'state'>
  | Pick<ReservaViewItem, 'state'>
  | { state?: string | null; status?: string | null }
  | string
  | null
  | undefined;

export type ReservaStateCategory =
  | 'canceled'
  | 'completed'
  | 'in_progress'
  | 'confirmed'
  | 'pending'
  | 'no_show'
  | 'unknown';

export interface ReservaStateIdentificationResult {
  /** Indica si la reserva tiene estado cancelado. */
  isCanceled: boolean;
  /** Indica si la reserva tiene estado finalizado (check-out / completada). */
  isFinalizada: boolean;
  /** Indica si la reserva se encuentra activa (no cancelada ni finalizada). */
  isActive: boolean;
  /** Categoría unificada del estado. */
  category: ReservaStateCategory;
  /** Valor del estado normalizado (minúsculas, sin tildes ni espacios extra). */
  normalizedState: string;
  /** Etiqueta descriptiva legible para UI. */
  label: string;
}

/**
 * Variantes de estados cancelados reconocidos en el item `state` de `GET /reserve`.
 */
export const CANCELED_RESERVA_STATES: ReadonlySet<string> = new Set([
  'canceled',
  'cancelled',
  'cancelada',
  'cancelado',
  'anulada',
  'anulado',
]);

/**
 * Variantes de estados finalizados (check-out / completados) reconocidos en el item `state` de `GET /reserve`.
 */
export const FINALIZADA_RESERVA_STATES: ReadonlySet<string> = new Set([
  'completed',
  'completada',
  'completado',
  'finalizada',
  'finalizado',
  'checked_out',
  'checked-out',
  'check_out',
  'check-out',
  'checkout',
  'salida',
]);

const IN_PROGRESS_RESERVA_STATES: ReadonlySet<string> = new Set([
  'progress',
  'progreso',
  'in progress',
  'in_progress',
  'en curso',
  'checked_in',
  'checked-in',
  'recepcionada',
]);

const CONFIRMED_RESERVA_STATES: ReadonlySet<string> = new Set([
  'confirmed',
  'confirmada',
  'confirmado',
]);

const PENDING_RESERVA_STATES: ReadonlySet<string> = new Set([
  'pending',
  'pendiente',
]);

const NO_SHOW_RESERVA_STATES: ReadonlySet<string> = new Set([
  'no show',
  'no_show',
  'no se presento',
  'no se presentó',
]);

/**
 * Normaliza un valor arbitrario de `state` eliminando tildes, espacios y convirtiendo a minúsculas.
 */
export function normalizeReservaState(input: ReservaStateInput): string {
  if (!input) return '';
  const raw =
    typeof input === 'string'
      ? input
      : typeof input === 'object'
        ? (input.state ?? (input as { status?: string | null }).status ?? '')
        : '';

  return String(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Identifica si una reserva obtenida desde `GET /reserve` se encuentra en estado cancelado ("canceled").
 *
 * @param input Objeto reserva (`{ state }`), item o valor string del estado.
 * @returns `true` si el estado corresponde a cancelado.
 *
 * @example
 * isReservaCanceled({ state: 'canceled' }) // true
 * isReservaCanceled('Cancelada') // true
 * isReservaCanceled({ state: 'pending' }) // false
 */
export function isReservaCanceled(input: ReservaStateInput): boolean {
  const normalized = normalizeReservaState(input);
  return CANCELED_RESERVA_STATES.has(normalized);
}

/**
 * Identifica si una reserva obtenida desde `GET /reserve` se encuentra en estado finalizado ("completed" / "finalizada").
 *
 * @param input Objeto reserva (`{ state }`), item o valor string del estado.
 * @returns `true` si el estado corresponde a finalizado.
 *
 * @example
 * isReservaFinalizada({ state: 'completed' }) // true
 * isReservaFinalizada('Finalizada') // true
 * isReservaFinalizada({ state: 'canceled' }) // false
 */
export function isReservaFinalizada(input: ReservaStateInput): boolean {
  const normalized = normalizeReservaState(input);
  return FINALIZADA_RESERVA_STATES.has(normalized);
}

/**
 * Evalúa de forma exhaustiva el item `state` de una reserva referenciada desde `GET /reserve`,
 * detectando si está cancelada, finalizada, en progreso o pendiente.
 *
 * @param input Objeto reserva (`ReservaApiDto`, `ReservaViewItem`), item o string de estado.
 * @returns Diagnóstico estructurado con banderas booleanas y categoría.
 */
export function identifyReservaState(
  input: ReservaStateInput
): ReservaStateIdentificationResult {
  const normalized = normalizeReservaState(input);

  if (CANCELED_RESERVA_STATES.has(normalized)) {
    return {
      isCanceled: true,
      isFinalizada: false,
      isActive: false,
      category: 'canceled',
      normalizedState: normalized,
      label: 'Cancelada',
    };
  }

  if (FINALIZADA_RESERVA_STATES.has(normalized)) {
    return {
      isCanceled: false,
      isFinalizada: true,
      isActive: false,
      category: 'completed',
      normalizedState: normalized,
      label: 'Finalizada',
    };
  }

  if (IN_PROGRESS_RESERVA_STATES.has(normalized)) {
    return {
      isCanceled: false,
      isFinalizada: false,
      isActive: true,
      category: 'in_progress',
      normalizedState: normalized,
      label: 'En progreso',
    };
  }

  if (CONFIRMED_RESERVA_STATES.has(normalized)) {
    return {
      isCanceled: false,
      isFinalizada: false,
      isActive: true,
      category: 'confirmed',
      normalizedState: normalized,
      label: 'Confirmada',
    };
  }

  if (PENDING_RESERVA_STATES.has(normalized)) {
    return {
      isCanceled: false,
      isFinalizada: false,
      isActive: true,
      category: 'pending',
      normalizedState: normalized,
      label: 'Pendiente',
    };
  }

  if (NO_SHOW_RESERVA_STATES.has(normalized)) {
    return {
      isCanceled: false,
      isFinalizada: false,
      isActive: false,
      category: 'no_show',
      normalizedState: normalized,
      label: 'No se presentó',
    };
  }

  return {
    isCanceled: false,
    isFinalizada: false,
    isActive: Boolean(normalized),
    category: 'unknown',
    normalizedState: normalized,
    label: normalized || 'Sin estado',
  };
}

/**
 * Filtra una lista de reservas de `GET /reserve` devolviendo únicamente aquellas con estado "canceled".
 */
export function filterReservasCanceladas<
  T extends { state?: string | null; status?: string | null },
>(reservas: ReadonlyArray<T>): T[] {
  return reservas.filter((reserva) => isReservaCanceled(reserva));
}

/**
 * Filtra una lista de reservas de `GET /reserve` devolviendo únicamente aquellas con estado "finalizada" / "completed".
 */
export function filterReservasFinalizadas<
  T extends { state?: string | null; status?: string | null },
>(reservas: ReadonlyArray<T>): T[] {
  return reservas.filter((reserva) => isReservaFinalizada(reserva));
}

/**
 * Agrupa y separa un listado de reservas devuelto por `GET /reserve` en canceladas, finalizadas y activas.
 */
export function separateReservasByState<
  T extends { state?: string | null; status?: string | null },
>(reservas: ReadonlyArray<T>): {
  canceladas: T[];
  finalizadas: T[];
  activas: T[];
  otras: T[];
} {
  const canceladas: T[] = [];
  const finalizadas: T[] = [];
  const activas: T[] = [];
  const otras: T[] = [];

  for (const reserva of reservas) {
    const evaluation = identifyReservaState(reserva);
    if (evaluation.isCanceled) {
      canceladas.push(reserva);
    } else if (evaluation.isFinalizada) {
      finalizadas.push(reserva);
    } else if (evaluation.isActive) {
      activas.push(reserva);
    } else {
      otras.push(reserva);
    }
  }

  return {
    canceladas,
    finalizadas,
    activas,
    otras,
  };
}

export const AUTO_CANCEL_CHECK_IN_DAYS_LIMIT = 5;

/**
 * Calcula los días transcurridos desde la fecha de entrada de la reserva respecto a una fecha base (por defecto hoy).
 * Un valor positivo indica que la fecha de check-in ya pasó.
 */
export function getDaysSinceCheckIn(
  checkInDateStr?: string | null,
  now = new Date()
): number {
  if (!checkInDateStr) return 0;
  const checkIn = new Date(checkInDateStr);
  if (isNaN(checkIn.getTime())) return 0;
  const diffMs = now.getTime() - checkIn.getTime();
  return diffMs / (1000 * 60 * 60 * 24);
}

/**
 * Verifica si la fecha de entrada superó el límite permitido de días (por defecto 5 días).
 */
export function isCheckInExpiredByDays(
  checkInDateStr?: string | null,
  daysLimit = AUTO_CANCEL_CHECK_IN_DAYS_LIMIT,
  now = new Date()
): boolean {
  return getDaysSinceCheckIn(checkInDateStr, now) > daysLimit;
}

/**
 * Determina si una reserva debe ser cancelada automáticamente debido a que
 * su fecha de entrada superó el límite de 5 días y aún no se encuentra cancelada ni finalizada.
 */
export function shouldAutoCancelReservaByCheckIn(
  reserva: { checkInDate?: string | null; state?: string | null },
  daysLimit = AUTO_CANCEL_CHECK_IN_DAYS_LIMIT,
  now = new Date()
): boolean {
  if (!reserva.checkInDate) return false;
  if (isReservaCanceled(reserva) || isReservaFinalizada(reserva)) return false;
  return isCheckInExpiredByDays(reserva.checkInDate, daysLimit, now);
}
