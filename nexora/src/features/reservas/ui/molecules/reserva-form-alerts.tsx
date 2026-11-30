import { memo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import type { SubmitFeedbackState } from '../../domain/reserva-form-config';

export interface ReservaFormAlertsProps {
  roomError: string | null;
  submitFeedback: SubmitFeedbackState | null;
  submitStatusCode: number | null;
  onRetryRooms: () => void;
  onDismissFeedback: () => void;
}

export const ReservaFormAlerts = memo(function ReservaFormAlerts({
  roomError,
  submitFeedback,
  submitStatusCode,
  onRetryRooms,
  onDismissFeedback,
}: ReservaFormAlertsProps) {
  const showFeedback = Boolean(
    submitFeedback && submitFeedback.type !== 'success'
  );

  if (!roomError && !showFeedback) {
    return null;
  }

  return (
    <>
      {roomError && (
        <div
          role="alert"
          className="border-danger/30 bg-danger/10 text-danger flex items-center justify-between rounded-2xl border p-4 text-xs"
        >
          <span>{roomError}</span>
          <button
            type="button"
            onClick={onRetryRooms}
            className="hover:text-danger/80 ml-2 shrink-0 cursor-pointer font-bold underline"
          >
            Reintentar habitaciones
          </button>
        </div>
      )}

      {submitFeedback && submitFeedback.type !== 'success' && (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-2xl border p-4.5 text-xs leading-relaxed shadow-xs ${
            submitFeedback.type === 'warning' || submitStatusCode === 409
              ? 'border-amber-500/35 bg-amber-500/10 text-amber-950 dark:text-amber-200'
              : 'border-danger/35 bg-danger/10 text-danger'
          }`}
        >
          <span className="text-xl shrink-0 mt-0.5">
            {submitStatusCode === 409 ? '📅' : '🌿'}
          </span>
          <div className="space-y-1 flex-1">
            <div className="flex items-center justify-between gap-2">
              <strong className="block font-bold text-sm">
                {submitFeedback.title}
              </strong>
              {submitStatusCode !== null && submitStatusCode > 0 && (
                <span className="rounded-md border border-current/20 px-2 py-0.5 text-[10px] font-mono font-semibold">
                  Código {submitStatusCode}
                </span>
              )}
            </div>
            <p className="leading-relaxed">{submitFeedback.message}</p>
          </div>
          <button
            type="button"
            onClick={onDismissFeedback}
            aria-label="Cerrar notificación"
            className="text-current/60 hover:text-current ml-1 shrink-0 cursor-pointer p-1 transition-colors"
          >
            <FontAwesomeIcon icon={faXmark} className="size-3.5" />
          </button>
        </div>
      )}
    </>
  );
});
