import { memo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBan, faFlagCheckered } from '@fortawesome/free-solid-svg-icons';
import {
  isReservaCanceled,
  isReservaFinalizada,
  type ReservaStateInput,
} from '../../domain/reserva-state-evaluator';

export interface ReservaTerminalBadgeProps {
  state: ReservaStateInput;
  compact?: boolean;
  className?: string;
}

/**
 * Átomo: Badge semántico unificado para identificar reservas Canceladas o Finalizadas,
 * sin importar si el cambio provino de gestión manual o de funciones automáticas.
 */
export const ReservaTerminalBadge = memo(function ReservaTerminalBadge({
  state,
  compact = false,
  className = '',
}: ReservaTerminalBadgeProps) {
  const canceled = isReservaCanceled(state);
  const finalizada = !canceled && isReservaFinalizada(state);

  if (!canceled && !finalizada) {
    return null;
  }

  if (canceled) {
    return (
      <span
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/12 px-2.5 py-0.5 text-[11px] font-bold text-red-700 dark:text-red-300 ${className}`.trim()}
      >
        <span
          className="size-1.5 shrink-0 rounded-full bg-red-500"
          aria-hidden="true"
        />
        <FontAwesomeIcon
          icon={faBan}
          className="size-2.5 shrink-0"
          aria-hidden="true"
        />
        <span>{compact ? 'Cancelada' : 'Reserva cancelada'}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 ${className}`.trim()}
    >
      <span
        className="size-1.5 shrink-0 rounded-full bg-emerald-500"
        aria-hidden="true"
      />
      <FontAwesomeIcon
        icon={faFlagCheckered}
        className="size-2.5 shrink-0"
        aria-hidden="true"
      />
      <span>{compact ? 'Finalizada' : 'Reserva finalizada'}</span>
    </span>
  );
});

export default ReservaTerminalBadge;
