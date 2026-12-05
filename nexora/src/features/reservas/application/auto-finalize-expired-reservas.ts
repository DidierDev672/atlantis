import { BoundedTtlCache } from '../../../shared/lib/bounded-ttl-cache';
import { dispatchPlanetNotificationToast } from '../../../shared/lib/dispatch-planet-notification';
import { useNotificationsFeedStore } from '../../../shared/lib/notifications-feed-store';
import {
  AUTO_FINALIZE_DAYS_LIMIT,
  filterReservasParaAutoFinalizar,
  prepareAutoFinalizedReserva,
  type AutoFinalizableReservaInput,
  type AutoFinalizationContactConfig,
  type AutoFinalizedReservaSummary,
} from '../domain/reserva-auto-finalization';
import { putAutoFinalizeReservaApi } from '../infrastructure/api-auto-finalize-reserva';
import { invalidateReservasListCache } from '../infrastructure/api-reserva-list-repository';
import { invalidateSharedReservasCatalog } from '../infrastructure/reservas-shared-catalog';

const AUTO_FINALIZED_STORAGE_KEY = 'nexora.reservas.auto_finalized_v1';
const MAX_STORED_FINALIZED = 60;

const processedCache = new BoundedTtlCache<string, AutoFinalizedReservaSummary>(
  100,
  24 * 60 * 60 * 1000
);
const inFlightReservaIds = new Set<string>();

export interface StoredAutoFinalizedRecord {
  reservaId: string;
  reservaNumber: string;
  guestName: string;
  roomNumber: string;
  guestMessage: string;
  staffNotificationMessage: string;
  finalizedAt: number;
  dismissedInPage?: boolean;
}

function readStoredAutoFinalizedMap(): Map<string, StoredAutoFinalizedRecord> {
  const map = new Map<string, StoredAutoFinalizedRecord>();
  if (typeof window === 'undefined') return map;
  try {
    const raw = window.localStorage.getItem(AUTO_FINALIZED_STORAGE_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return map;
    for (const entry of parsed) {
      if (
        entry &&
        typeof entry === 'object' &&
        typeof (entry as StoredAutoFinalizedRecord).reservaId === 'string'
      ) {
        const record = entry as StoredAutoFinalizedRecord;
        map.set(record.reservaId, record);
      }
    }
  } catch {
    // Ignorar errores de acceso a localStorage
  }
  return map;
}

function saveStoredAutoFinalizedMap(
  map: Map<string, StoredAutoFinalizedRecord>
): void {
  if (typeof window === 'undefined') return;
  try {
    const list = Array.from(map.values())
      .sort((a, b) => b.finalizedAt - a.finalizedAt)
      .slice(0, MAX_STORED_FINALIZED);
    window.localStorage.setItem(
      AUTO_FINALIZED_STORAGE_KEY,
      JSON.stringify(list)
    );
  } catch {
    // Ignorar cuota o restricción de almacenamiento
  }
}

export function getUndismissedAutoFinalizedRecords(): StoredAutoFinalizedRecord[] {
  return Array.from(readStoredAutoFinalizedMap().values())
    .filter((item) => !item.dismissedInPage)
    .sort((a, b) => b.finalizedAt - a.finalizedAt);
}

export function dismissAutoFinalizedRecord(reservaId: string): void {
  const map = readStoredAutoFinalizedMap();
  const existing = map.get(reservaId);
  if (!existing) return;
  map.set(reservaId, { ...existing, dismissedInPage: true });
  saveStoredAutoFinalizedMap(map);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('nexora:auto-finalized-updated'));
  }
}

function notifyAutoFinalizedReserva(
  summary: AutoFinalizedReservaSummary,
  onSelectReserva?: (reservaId: string) => void
): void {
  const notificationId = `reserva-auto-finalized-${summary.reservaId}`;
  const title = `Reserva N.º ${summary.reservaNumber} finalizada`;

  useNotificationsFeedStore.getState().pushNotification({
    id: notificationId,
    title,
    description: summary.staffNotificationMessage,
    level: 'warning',
    timeLabel: 'Finalización automática',
    navId: 'reservas',
    entityId: summary.reservaId,
    stageKey: 'auto_finalized:warning',
  });

  dispatchPlanetNotificationToast({
    id: notificationId,
    level: 'warning',
    title,
    description: summary.staffNotificationMessage,
    timeLabel: 'Habitación liberada',
    duration: 9000,
    actionLabel: onSelectReserva ? 'Revisar' : undefined,
    onAction: onSelectReserva
      ? () => onSelectReserva(summary.reservaId)
      : undefined,
  });
}

export interface AutoFinalizeBatchOptions {
  daysLimit?: number;
  now?: Date;
  contactConfig?: AutoFinalizationContactConfig;
  onSelectReserva?: (reservaId: string) => void;
}

/**
 * Caso de uso: Evalúa una lista de reservas y finaliza automáticamente en el servidor
 * aquellas cuya fecha de entrada y salida superaron más de 5 días, emitiendo el mensaje
 * formal de finalización y notificando en `notifications-menu.tsx`.
 */
export async function autoFinalizeExpiredReservas(
  reservas: ReadonlyArray<AutoFinalizableReservaInput>,
  options?: AutoFinalizeBatchOptions
): Promise<AutoFinalizedReservaSummary[]> {
  const daysLimit = options?.daysLimit ?? AUTO_FINALIZE_DAYS_LIMIT;
  const now = options?.now ?? new Date();
  const storedMap = readStoredAutoFinalizedMap();

  // Hidratar en el feed de notificaciones registros auto-finalizados recientes si el feed está vacío tras recarga
  const feedItems = useNotificationsFeedStore.getState().items;
  for (const stored of storedMap.values()) {
    const notifId = `reserva-auto-finalized-${stored.reservaId}`;
    if (!feedItems.some((i) => i.id === notifId)) {
      useNotificationsFeedStore.getState().pushNotification({
        id: notifId,
        title: `Reserva N.º ${stored.reservaNumber} finalizada`,
        description: stored.staffNotificationMessage,
        level: 'warning',
        timeLabel: 'Finalización automática',
        navId: 'reservas',
        entityId: stored.reservaId,
        stageKey: 'auto_finalized:warning',
      });
    }
  }

  const candidates = filterReservasParaAutoFinalizar(reservas, daysLimit, now).filter(
    (item) =>
      !processedCache.get(item.id) &&
      !storedMap.has(item.id) &&
      !inFlightReservaIds.has(item.id)
  );

  if (candidates.length === 0) {
    return [];
  }

  const finalizedSummaries: AutoFinalizedReservaSummary[] = [];

  for (const candidate of candidates) {
    inFlightReservaIds.add(candidate.id);
    try {
      const summary = prepareAutoFinalizedReserva(
        candidate,
        options?.contactConfig
      );
      const apiResult = await putAutoFinalizeReservaApi({
        reservaId: candidate.id,
        stayId: candidate.receptionStatus?.stayId,
        payload: summary.payload,
      });

      if (apiResult.ok) {
        processedCache.set(candidate.id, summary);
        storedMap.set(candidate.id, {
          reservaId: summary.reservaId,
          reservaNumber: summary.reservaNumber,
          guestName: summary.guestName,
          roomNumber: summary.roomNumber,
          guestMessage: summary.guestMessage,
          staffNotificationMessage: summary.staffNotificationMessage,
          finalizedAt: Date.now(),
          dismissedInPage: false,
        });
        saveStoredAutoFinalizedMap(storedMap);
        notifyAutoFinalizedReserva(summary, options?.onSelectReserva);
        finalizedSummaries.push(summary);
      }
    } finally {
      inFlightReservaIds.delete(candidate.id);
    }
  }

  if (finalizedSummaries.length > 0) {
    invalidateSharedReservasCatalog();
    invalidateReservasListCache();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('nexora:auto-finalized-updated'));
    }
  }

  return finalizedSummaries;
}
