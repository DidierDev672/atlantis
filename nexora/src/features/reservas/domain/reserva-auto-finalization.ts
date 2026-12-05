import type { ReservaViewItem } from './reserva-list-types';
import {
  isReservaCanceled,
  isReservaFinalizada,
} from './reserva-state-evaluator';

export const AUTO_FINALIZE_DAYS_LIMIT = 5;

const DAY_IN_MS = 1000 * 60 * 60 * 24;

export type DepositResolutionPolicy =
  | 'será reembolsado'
  | 'no es reembolsable'
  | 'se aplicará según la política vigente';

export interface AutoFinalizationContactConfig {
  phone?: string;
  email?: string;
  depositResolution?: DepositResolutionPolicy;
}

export interface AutoFinalizableReservaInput {
  id: string;
  roomId?: string | null;
  roomDisplayName?: string | null;
  personId?: string | null;
  personIds?: string[];
  personDisplayName?: string | null;
  checkInDate: string;
  checkInFormatted?: string;
  checkOutDate: string;
  checkOutFormatted?: string;
  numberOfGuests?: number;
  totalPrice?: number;
  securityDeposit?: number;
  state?: string | null;
  createdBy?: string | null;
  receptionStatus?: {
    stayId?: string | null;
    assignedRoomId?: string | null;
  };
}

export interface AutoFinalizeReservePayload {
  room_id: string;
  person_id: string;
  check_in_date: string;
  check_out_date: string;
  number_of_guests: number;
  state: 'completed';
  total_price: number;
  remarks: string;
}

export interface AutoFinalizedReservaSummary {
  reservaId: string;
  reservaNumber: string;
  guestName: string;
  roomNumber: string;
  checkInFormatted: string;
  checkOutFormatted: string;
  guestMessage: string;
  staffNotificationMessage: string;
  payload: AutoFinalizeReservePayload;
}

function getDaysSinceDate(dateStr?: string | null, now = new Date()): number {
  if (!dateStr) return -Infinity;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return -Infinity;
  return (now.getTime() - parsed.getTime()) / DAY_IN_MS;
}

export function formatReservaShortNumber(rawId: string): string {
  const clean = rawId.replace(/^stay-/, '').trim();
  if (!clean) return 'S/N';
  return clean.length > 8 ? clean.slice(0, 8).toUpperCase() : clean.toUpperCase();
}

export function extractRoomShortNumber(
  roomDisplayName?: string | null,
  roomId?: string | null
): string {
  if (roomDisplayName) {
    const match = roomDisplayName.match(/habitaci[oó]n\s+([^\s·-]+)/i);
    if (match?.[1]) return match[1];
    const trimmed = roomDisplayName.split('·')[0]?.trim();
    if (trimmed && !/por asignar|sin asignar/i.test(trimmed)) {
      return trimmed.replace(/^habitaci[oó]n\s+/i, '').trim();
    }
  }
  if (roomId && roomId.trim() && roomId !== 'undefined' && roomId !== 'null') {
    const cleanRoom = roomId.trim();
    return cleanRoom.length > 8 ? cleanRoom.slice(0, 6).toUpperCase() : cleanRoom;
  }
  return 'asignada';
}

function formatBogotaDate(isoDate: string, preformatted?: string): string {
  if (preformatted && preformatted.trim() && preformatted !== 'Fecha por definir') {
    return preformatted.trim();
  }
  try {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) return isoDate || 'fecha registrada';
    return parsed.toLocaleDateString('es-CO', {
      timeZone: 'America/Bogota',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return isoDate || 'fecha registrada';
  }
}

function toIsoUtcSafe(dateStr: string, defaultHourUtc: string): string {
  if (!dateStr) return new Date().toISOString();
  if (dateStr.includes('T')) {
    const parsed = new Date(dateStr);
    return Number.isNaN(parsed.getTime()) ? dateStr : parsed.toISOString();
  }
  return `${dateStr}T${defaultHourUtc}`;
}

/**
 * Evalúa si una reserva superó simultáneamente más de `daysLimit` días (por defecto 5)
 * tanto en su fecha de entrada como en su fecha de salida, y aún no está finalizada ni cancelada.
 */
export function shouldAutoFinalizeReserva(
  reserva: Pick<
    AutoFinalizableReservaInput,
    'checkInDate' | 'checkOutDate' | 'state'
  >,
  daysLimit = AUTO_FINALIZE_DAYS_LIMIT,
  now = new Date()
): boolean {
  if (!reserva.checkInDate || !reserva.checkOutDate) return false;
  if (isReservaFinalizada(reserva) || isReservaCanceled(reserva)) {
    return false;
  }

  const daysSinceCheckIn = getDaysSinceDate(reserva.checkInDate, now);
  const daysSinceCheckOut = getDaysSinceDate(reserva.checkOutDate, now);

  return daysSinceCheckIn > daysLimit && daysSinceCheckOut > daysLimit;
}

/**
 * Filtra las reservas que deben finalizarse automáticamente por superar +5 días en entrada y salida.
 */
export function filterReservasParaAutoFinalizar<
  T extends Pick<
    AutoFinalizableReservaInput,
    'checkInDate' | 'checkOutDate' | 'state'
  >,
>(
  reservas: ReadonlyArray<T>,
  daysLimit = AUTO_FINALIZE_DAYS_LIMIT,
  now = new Date()
): T[] {
  return reservas.filter((item) =>
    shouldAutoFinalizeReserva(item, daysLimit, now)
  );
}

/**
 * Genera el mensaje formal de finalización automática dirigido al huésped.
 */
export function buildAutoFinalizedGuestMessage(
  reserva: AutoFinalizableReservaInput,
  config?: AutoFinalizationContactConfig
): string {
  const reservaNumber = formatReservaShortNumber(reserva.id);
  const checkInLabel = formatBogotaDate(
    reserva.checkInDate,
    reserva.checkInFormatted
  );
  const checkOutLabel = formatBogotaDate(
    reserva.checkOutDate,
    reserva.checkOutFormatted
  );

  const hasDeposit =
    typeof reserva.securityDeposit === 'number' && reserva.securityDeposit > 0;
  const depositClause =
    hasDeposit || config?.depositResolution
      ? ` De acuerdo con las condiciones de su reserva, el depósito/anticipo ${
          config?.depositResolution ?? 'se aplicará según la política vigente'
        }.`
      : '';

  const phone = config?.phone?.trim() || '+57 (601) 742 0000';
  const email =
    config?.email?.trim() ||
    (reserva.createdBy && reserva.createdBy.includes('@')
      ? reserva.createdBy.trim()
      : 'reservas@nexora.com');

  return [
    `Le informamos que su reserva N.º ${reservaNumber}, con fecha de entrada el ${checkInLabel} y fecha de salida el ${checkOutLabel}, ha sido finalizada por haber superado el plazo establecido para el check-in/check-out, según nuestras políticas de reserva.`,
    `Como consecuencia, la habitación fue liberada y vuelve a estar disponible para otros huéspedes.${depositClause}`,
    `Si desea hacer una nueva reserva o considera que se trata de un error, con gusto le ayudaremos. Puede comunicarse con nosotros al ${phone} o al correo ${email}, o responder este mensaje.`,
    `Lamentamos los inconvenientes y quedamos atentos a atenderle en una próxima ocasión.`,
  ].join('\n\n');
}

/**
 * Genera el mensaje operativo interno para el menú de notificaciones (`notifications-menu.tsx`).
 */
export function buildAutoFinalizedStaffNotificationMessage(
  reserva: AutoFinalizableReservaInput
): string {
  const reservaNumber = formatReservaShortNumber(reserva.id);
  const guestName =
    reserva.personDisplayName?.trim() || 'Huésped registrado';
  const roomNumber = extractRoomShortNumber(
    reserva.roomDisplayName,
    reserva.receptionStatus?.assignedRoomId ?? reserva.roomId
  );

  return `La reserva N.º ${reservaNumber} de ${guestName} fue finalizada por superar el límite de fecha de entrada/salida. La habitación ${roomNumber} quedó liberada. Por favor, revisen el caso antes de realizar cualquier modificación.`;
}

/**
 * Construye el resumen integral y el payload HTTP (`PUT /reserve/{id}`) para finalizar una reserva vencida.
 */
export function prepareAutoFinalizedReserva(
  reserva: AutoFinalizableReservaInput | ReservaViewItem,
  config?: AutoFinalizationContactConfig
): AutoFinalizedReservaSummary {
  const reservaNumber = formatReservaShortNumber(reserva.id);
  const guestName =
    reserva.personDisplayName?.trim() || 'Huésped registrado';
  const resolvedRoomId =
    reserva.receptionStatus?.assignedRoomId || reserva.roomId || '';
  const roomNumber = extractRoomShortNumber(
    reserva.roomDisplayName,
    resolvedRoomId
  );
  const checkInFormatted = formatBogotaDate(
    reserva.checkInDate,
    reserva.checkInFormatted
  );
  const checkOutFormatted = formatBogotaDate(
    reserva.checkOutDate,
    reserva.checkOutFormatted
  );
  const guestMessage = buildAutoFinalizedGuestMessage(reserva, config);
  const staffNotificationMessage =
    buildAutoFinalizedStaffNotificationMessage(reserva);
  const personId =
    reserva.personId ||
    (Array.isArray(reserva.personIds) && reserva.personIds.length > 0
      ? reserva.personIds[0]
      : '') ||
    '';

  const payload: AutoFinalizeReservePayload = {
    room_id: resolvedRoomId,
    person_id: personId,
    check_in_date: toIsoUtcSafe(reserva.checkInDate, '15:00:00Z'),
    check_out_date: toIsoUtcSafe(reserva.checkOutDate, '12:00:00Z'),
    number_of_guests:
      reserva.numberOfGuests ||
      (Array.isArray(reserva.personIds) && reserva.personIds.length > 0
        ? reserva.personIds.length
        : 1),
    state: 'completed',
    total_price:
      typeof reserva.totalPrice === 'number' && !Number.isNaN(reserva.totalPrice)
        ? reserva.totalPrice
        : 0,
    remarks: guestMessage,
  };

  return {
    reservaId: reserva.id,
    reservaNumber,
    guestName,
    roomNumber,
    checkInFormatted,
    checkOutFormatted,
    guestMessage,
    staffNotificationMessage,
    payload,
  };
}
