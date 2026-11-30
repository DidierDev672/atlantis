import { memo } from 'react';
import { motion } from 'motion/react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleCheck } from '@fortawesome/free-solid-svg-icons';
import { fadeUp } from '../../../../design-tokens/motion';
import { formatPrecioCOP } from '../../domain/reserva';
import type { SuccessReservationSummary } from '../../domain/reserva-form-config';

export interface ReservaSuccessCardProps {
  reservation: SuccessReservationSummary;
  statusCode: number | null;
  feedbackMessage?: string;
  onReset: () => void;
}

export const ReservaSuccessCard = memo(function ReservaSuccessCard({
  reservation,
  statusCode,
  feedbackMessage,
  onReset,
}: ReservaSuccessCardProps) {
  return (
    <motion.div
      key="reserva-success-card"
      variants={fadeUp}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="bg-panel mx-auto max-w-2xl rounded-3xl border border-emerald-500/30 p-8 text-center shadow-xl sm:p-12"
    >
      <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 shadow-sm dark:text-emerald-400">
        <FontAwesomeIcon icon={faCircleCheck} className="size-8" />
      </div>

      <div className="mt-5 space-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          ¡Reserva Garantizada {statusCode ? `· Código ${statusCode}` : ''}!
        </span>
        <h2 className="text-ink text-2xl font-bold sm:text-3xl">
          ¡Estadía reservada con éxito!
        </h2>
        <p className="text-ink-muted mx-auto max-w-md text-xs leading-relaxed">
          {feedbackMessage ||
            '¡Excelente trabajo! La reserva ha quedado vinculada y registrada de forma segura en el sistema de Aloja.'}
        </p>
      </div>

      {/* Ficha Resumen */}
      <div className="divide-line/60 border-line bg-canvas/60 mt-6 divide-y rounded-2xl border p-5 text-left text-xs">
        {reservation.roomNumber ? (
          <div className="flex items-center justify-between py-2.5">
            <span className="text-ink-muted">Habitación:</span>
            <span className="text-ink font-bold">
              {reservation.roomNumber} - {reservation.roomFloor}
            </span>
          </div>
        ) : null}
        <div className="flex items-center justify-between py-2.5">
          <span className="text-ink-muted">Huésped titular:</span>
          <span className="text-ink font-semibold">{reservation.personName}</span>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <span className="text-ink-muted">Periodo:</span>
          <span className="text-ink font-semibold">
            {reservation.checkInDate} al {reservation.checkOutDate} (
            {reservation.nights}{' '}
            {reservation.nights === 1 ? 'noche' : 'noches'})
          </span>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <span className="text-ink-muted">Número de huéspedes:</span>
          <span className="text-ink font-semibold">
            {reservation.numberOfGuests} personas
          </span>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <span className="text-ink-muted">Estado inicial:</span>
          <span className="text-ink font-semibold">
            {reservation.stateLabel}
          </span>
        </div>
        <div className="flex items-center justify-between pt-3">
          <span className="text-ink text-sm font-bold">Total pagado:</span>
          <span className="text-primary text-lg font-black">
            {formatPrecioCOP(reservation.totalPrice)}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onReset}
        className="bg-primary hover:bg-primary/90 mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-bold text-white shadow-sm transition-all active:scale-95"
      >
        <span>Registrar otra reserva</span>
      </button>
    </motion.div>
  );
});
