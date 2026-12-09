import { memo, useCallback, useEffect, useRef } from 'react';
import { dispatchPlanetNotificationToast } from '../../../../shared/lib/dispatch-planet-notification';
import { useNotificationsFeedStore } from '../../../../shared/lib/notifications-feed-store';
import {
  evaluateReservaTimelineState,
  type ReservaNotificationLevel,
  type ReservaTimelineStage,
} from '../../domain/reserva-timeline';
import { autoFinalizeExpiredReservas } from '../../application/auto-finalize-expired-reservas';
import { fetchReservasFromApi } from '../../infrastructure/api-reserva-list-repository';

export interface ReservaNotificationsMonitorProps {
  onSelectReserva?: (reservaId: string) => void;
}

interface TimelineAlertEntry {
  reservaId: string;
  guestName: string;
  roomDisplayName: string;
  stage: ReservaTimelineStage;
  level: Exclude<ReservaNotificationLevel, 'none'>;
  stageLabel: string;
  remainingLabel: string;
  summary: string;
  remainingMs: number;
}

const MONITOR_POLL_MS = 60 * 1000;
const STAGGER_INTERVAL_MS = 450;

const NOTIFICATION_RANK: Record<Exclude<ReservaNotificationLevel, 'none'>, number> = {
  urgent: 0,
  warning: 1,
  info: 2,
};

function dispatchReservaStateToast(
  item: TimelineAlertEntry,
  onSelectReserva?: (id: string) => void
): void {
  dispatchPlanetNotificationToast({
    id: `reserva-state-${item.reservaId}`,
    level: item.level,
    title: `${item.stageLabel} · ${item.roomDisplayName}`,
    description: `${item.guestName} — ${item.summary}`,
    timeLabel: item.remainingLabel,
    duration:
      item.level === 'urgent' ? 9000 : item.level === 'warning' ? 7000 : 5500,
    actionLabel: onSelectReserva ? 'Revisar' : undefined,
    onAction: onSelectReserva
      ? () => onSelectReserva(item.reservaId)
      : undefined,
  });
}

/**
 * Monitor global sin render visual: consulta periódicamente `/reserve` (vía caché TTL),
 * sincroniza el feed de notificaciones del Header y dispara toasts Sonner + sonido
 * `bell_noti.mp3` por cada alerta nueva o escalada sin depender de abrir `reservas-page.tsx`.
 */
export const ReservaNotificationsMonitor = memo(
  function ReservaNotificationsMonitor({
    onSelectReserva,
  }: ReservaNotificationsMonitorProps) {
    const notifiedStagesRef = useRef<Map<string, string>>(new Map());
    const timersRef = useRef<number[]>([]);
    const latestAlertsRef = useRef<TimelineAlertEntry[]>([]);

    const clearScheduledTimers = useCallback(() => {
      for (const timerId of timersRef.current) {
        window.clearTimeout(timerId);
      }
      timersRef.current = [];
    }, []);

    const scheduleBatch = useCallback(
      (items: ReadonlyArray<TimelineAlertEntry>) => {
        clearScheduledTimers();
        items.forEach((item, index) => {
          const signature = `${item.stage}:${item.level}`;
          const emit = () => {
            notifiedStagesRef.current.set(item.reservaId, signature);
            dispatchReservaStateToast(item, onSelectReserva);
          };

          if (index === 0) {
            emit();
          } else {
            const timerId = window.setTimeout(emit, index * STAGGER_INTERVAL_MS);
            timersRef.current.push(timerId);
          }
        });
      },
      [clearScheduledTimers, onSelectReserva]
    );

    const evaluateAndSync = useCallback(
      async (forceRefresh = false) => {
        try {
          const result = await fetchReservasFromApi({ forceRefresh });
          const now = new Date();
          const autoFinalized = await autoFinalizeExpiredReservas(
            result.items,
            { now, onSelectReserva }
          );
          const autoFinalizedIds = new Set(
            autoFinalized.map((entry) => entry.reservaId)
          );
          const alerts: TimelineAlertEntry[] = [];

          for (const rawItem of result.items) {
            if (autoFinalizedIds.has(rawItem.id)) continue;
            const timeline = evaluateReservaTimelineState({
              checkInDate: rawItem.checkInDate,
              checkOutDate: rawItem.checkOutDate,
              rawState: rawItem.state,
              now,
            });
            if (timeline.notificationLevel === 'none') continue;

            alerts.push({
              reservaId: rawItem.id,
              guestName: rawItem.personDisplayName,
              roomDisplayName: rawItem.roomDisplayName,
              stage: timeline.stage,
              level: timeline.notificationLevel,
              stageLabel: timeline.stageLabel,
              remainingLabel: timeline.remainingLabel,
              summary: timeline.notificationSummary,
              remainingMs: timeline.remainingMs,
            });
          }

          alerts.sort((a, b) => {
            const rankDiff = NOTIFICATION_RANK[a.level] - NOTIFICATION_RANK[b.level];
            if (rankDiff !== 0) return rankDiff;
            return a.remainingMs - b.remainingMs;
          });

          latestAlertsRef.current = alerts;

          useNotificationsFeedStore.getState().syncGroupNotifications(
            'reserva-state-',
            alerts.slice(0, 15).map((item) => ({
              id: `reserva-state-${item.reservaId}`,
              title: `${item.stageLabel} · ${item.roomDisplayName}`,
              description: `${item.guestName} — ${item.summary}`,
              level: item.level,
              timeLabel: item.remainingLabel,
              navId: 'reservas',
              entityId: item.reservaId,
              stageKey: `${item.stage}:${item.level}`,
            }))
          );

          const activeIds = new Set(alerts.map((n) => n.reservaId));
          for (const existingId of Array.from(notifiedStagesRef.current.keys())) {
            if (!activeIds.has(existingId)) {
              notifiedStagesRef.current.delete(existingId);
            }
          }

          const arriving = alerts.filter(
            (item) =>
              notifiedStagesRef.current.get(item.reservaId) !==
              `${item.stage}:${item.level}`
          );
          if (arriving.length > 0) {
            scheduleBatch(arriving);
          }
        } catch {
          // Falla silenciosa; el monitor reintentará en el próximo ciclo
        }
      },
      [onSelectReserva, scheduleBatch]
    );

    useEffect(() => {
      void evaluateAndSync(false);

      const pollTimer = window.setInterval(() => {
        void evaluateAndSync(false);
      }, MONITOR_POLL_MS);

      const handleReservasUpdated = () => {
        void evaluateAndSync(true);
      };

      const handleReplay = () => {
        if (latestAlertsRef.current.length > 0) {
          scheduleBatch(latestAlertsRef.current.slice(0, 4));
        }
      };

      window.addEventListener('nexora:reservas-updated', handleReservasUpdated);
      window.addEventListener('nexora:headquarter-change', handleReservasUpdated);
      window.addEventListener('nexora:replay-reserva-alerts', handleReplay);

      return () => {
        window.clearInterval(pollTimer);
        window.removeEventListener('nexora:reservas-updated', handleReservasUpdated);
        window.removeEventListener(
          'nexora:headquarter-change',
          handleReservasUpdated
        );
        window.removeEventListener('nexora:replay-reserva-alerts', handleReplay);
        clearScheduledTimers();
      };
    }, [clearScheduledTimers, evaluateAndSync, scheduleBatch]);

    return null;
  }
);
