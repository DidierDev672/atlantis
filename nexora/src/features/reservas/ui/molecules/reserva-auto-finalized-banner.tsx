import { memo, useCallback, useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck, faCopy } from '@fortawesome/free-solid-svg-icons';
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert';
import { useNotificationsFeedStore } from '../../../../shared/lib/notifications-feed-store';
import {
  dismissAutoFinalizedRecord,
  getUndismissedAutoFinalizedRecords,
  type StoredAutoFinalizedRecord,
} from '../../application/auto-finalize-expired-reservas';

export interface ReservaAutoFinalizedBannerProps {
  onReviewReserva?: (reservaId: string) => void;
}

export const ReservaAutoFinalizedBanner = memo(
  function ReservaAutoFinalizedBanner({
    onReviewReserva,
  }: ReservaAutoFinalizedBannerProps) {
    const [records, setRecords] = useState<StoredAutoFinalizedRecord[]>(() =>
      getUndismissedAutoFinalizedRecords()
    );
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const setPendingReservaId = useNotificationsFeedStore(
      (s) => s.setPendingReservaId
    );

    const syncRecords = useCallback(() => {
      setRecords(getUndismissedAutoFinalizedRecords());
    }, []);

    useEffect(() => {
      window.addEventListener('nexora:auto-finalized-updated', syncRecords);
      return () => {
        window.removeEventListener('nexora:auto-finalized-updated', syncRecords);
      };
    }, [syncRecords]);

    const handleCopyMessage = useCallback(
      async (reservaId: string, message: string) => {
        try {
          await navigator.clipboard.writeText(message);
          setCopiedId(reservaId);
          window.setTimeout(() => {
            setCopiedId((prev) => (prev === reservaId ? null : prev));
          }, 2200);
        } catch {
          // Portapapeles no disponible en contexto sin permisos
        }
      },
      []
    );

    const handleDismiss = useCallback((reservaId: string) => {
      dismissAutoFinalizedRecord(reservaId);
    }, []);

    const handleReview = useCallback(
      (reservaId: string) => {
        setPendingReservaId(reservaId);
        onReviewReserva?.(reservaId);
      },
      [onReviewReserva, setPendingReservaId]
    );

    if (records.length === 0) return null;

    const latest = records[0];

    return (
      <PlanetAlert
        variant="warning"
        planet="jupiter"
        dismissible
        onClose={() => handleDismiss(latest.reservaId)}
        title={`Finalización automática · Reserva N.º ${latest.reservaNumber} (${latest.guestName})`}
        actions={
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleReview(latest.reservaId)}
              className="bg-primary text-cream hover:opacity-90 inline-flex min-h-9 cursor-pointer items-center rounded-xl px-3.5 py-1.5 text-xs font-semibold transition"
            >
              Revisar caso
            </button>
            <button
              type="button"
              onClick={() =>
                void handleCopyMessage(latest.reservaId, latest.guestMessage)
              }
              className="border-line bg-panel text-ink hover:bg-surface/60 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition"
            >
              <FontAwesomeIcon
                icon={copiedId === latest.reservaId ? faCheck : faCopy}
                className="size-3"
                aria-hidden="true"
              />
              <span>
                {copiedId === latest.reservaId
                  ? 'Comunicado copiado'
                  : 'Copiar mensaje para huésped'}
              </span>
            </button>
          </div>
        }
      >
        <div className="space-y-2.5 text-xs leading-relaxed">
          <p className="font-medium">{latest.staffNotificationMessage}</p>
          <details className="border-line/70 bg-canvas/70 rounded-xl border p-3">
            <summary className="text-ink cursor-pointer font-semibold select-none">
              Ver mensaje formal de finalización generado para el huésped
            </summary>
            <p className="text-ink-muted mt-2 whitespace-pre-line">
              {latest.guestMessage}
            </p>
          </details>
        </div>
      </PlanetAlert>
    );
  }
);

export default ReservaAutoFinalizedBanner;
