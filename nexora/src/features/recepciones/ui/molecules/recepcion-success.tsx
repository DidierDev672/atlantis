import { memo, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { fadeUp } from '../../../../design-tokens/motion';
import {
  formatMetodoPago,
  formatPrecioCOP,
  formatReadableDateTime,
  type Recepcion,
} from '../../domain/recepcion';

const AUTO_CLOSE_DURATION_MS = 3000;
const TICK_INTERVAL_MS = 50;

export interface RecepcionSuccessProps {
  recepcion: Recepcion;
  onReset?: () => void;
  onComplete?: () => void;
  durationMs?: number;
}

export const RecepcionSuccess = memo(function RecepcionSuccess({
  recepcion,
  onReset,
  onComplete,
  durationMs = AUTO_CLOSE_DURATION_MS,
}: RecepcionSuccessProps) {
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const completeCallbackRef = useRef(onComplete ?? onReset);

  useEffect(() => {
    completeCallbackRef.current = onComplete ?? onReset;
  }, [onComplete, onReset]);

  useEffect(() => {
    const startTime = Date.now();
    let completed = false;

    const intervalId = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const nextRemaining = Math.max(0, durationMs - elapsed);
      setRemainingMs(nextRemaining);

      if (nextRemaining === 0 && !completed) {
        completed = true;
        window.clearInterval(intervalId);
        completeCallbackRef.current?.();
      }
    }, TICK_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [durationMs]);

  const progressPercent = Math.max(
    0,
    Math.min(100, Math.round((remainingMs / durationMs) * 100))
  );
  const remainingSeconds = Math.ceil(remainingMs / 1000);

  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      animate="visible"
      role="status"
      aria-live="polite"
      className="flex flex-col items-center rounded-2xl border border-emerald-500/25 bg-panel p-6 text-center shadow-sm sm:p-8"
    >
      <span className="grid size-14 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-7"
          aria-hidden="true"
        >
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <path d="m9 11 3 3L22 4" />
        </svg>
      </span>

      <h3 className="text-ink mt-4 max-w-lg text-xl font-bold sm:text-2xl">
        {recepcion.estado === 'canceled' || recepcion.estado === 'cancelada'
          ? '¡Reserva cancelada con éxito!'
          : '¡Recepción registrada con éxito! Tu huésped ya tiene su habitación lista'}
      </h3>

      {/* Barra de progreso de 3 segundos */}
      <div className="mt-4 w-full max-w-lg space-y-1.5">
        <div className="text-ink-muted flex items-center justify-between text-xs font-semibold">
          <span>
            {recepcion.estado === 'canceled' || recepcion.estado === 'cancelada'
              ? 'Actualizando reserva…'
              : 'Completando registro…'}
          </span>
          <span className="text-emerald-600 tabular-nums dark:text-emerald-400">
            {remainingSeconds} s
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Tiempo restante de confirmación"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPercent}
          className="bg-line/50 h-2 w-full overflow-hidden rounded-full"
        >
          <div
            className="h-full rounded-full bg-emerald-500 transition-[width] duration-75 ease-linear"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Resumen detallado del check-in */}
      <div className="mt-6 w-full max-w-lg space-y-3 rounded-xl border border-line bg-canvas/60 p-5 text-left text-sm">
        <div className="flex items-center justify-between border-b border-line/60 pb-2.5">
          <span className="text-ink-muted">Habitación asignada:</span>
          <strong className="text-right font-semibold text-ink">
            {recepcion.roomLabel}
          </strong>
        </div>

        <div className="flex items-center justify-between border-b border-line/60 pb-2.5">
          <span className="text-ink-muted">Huésped principal:</span>
          <strong className="text-right font-semibold text-ink">
            {recepcion.guestLabel}
          </strong>
        </div>

        {recepcion.reservaLabel && (
          <div className="flex items-center justify-between border-b border-line/60 pb-2.5">
            <span className="text-ink-muted">Reserva asociada:</span>
            <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              {recepcion.reservaLabel}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between border-b border-line/60 pb-2.5">
          <span className="text-ink-muted">Fecha y hora de entrada:</span>
          <strong className="font-semibold text-ink">
            {formatReadableDateTime(recepcion.checkIn)}
          </strong>
        </div>

        <div className="flex items-center justify-between border-b border-line/60 pb-2.5">
          <span className="text-ink-muted">Fecha y hora de salida:</span>
          <strong className="font-semibold text-ink">
            {formatReadableDateTime(recepcion.checkOut)}
          </strong>
        </div>

        <div className="flex items-center justify-between border-b border-line/60 pb-2.5">
          <span className="text-ink-muted">Método de pago:</span>
          <strong className="text-xs font-semibold tracking-wider text-ink uppercase">
            {formatMetodoPago(recepcion.metodoPagoLabel || recepcion.metodoPago)}
          </strong>
        </div>

        <div className="flex items-center justify-between border-b border-line/60 pb-2.5">
          <span className="text-ink-muted">Estado del registro:</span>
          <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {recepcion.estadoLabel}
          </span>
        </div>

        {recepcion.observaciones && (
          <div className="flex items-start justify-between border-b border-line/60 pb-2.5">
            <span className="text-ink-muted">Observaciones (remarks):</span>
            <span className="max-w-[60%] text-right text-xs font-medium text-ink">
              {recepcion.observaciones}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between pt-1 text-base">
          <span className="font-medium text-ink">Depósito en custodia:</span>
          <strong className="text-lg font-bold text-primary">
            {formatPrecioCOP(recepcion.depositoGarantia)}
          </strong>
        </div>
      </div>
    </motion.div>
  );
});
