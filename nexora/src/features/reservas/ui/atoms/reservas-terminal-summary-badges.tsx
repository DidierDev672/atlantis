import { memo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBan, faFlagCheckered } from '@fortawesome/free-solid-svg-icons';

export interface ReservasTerminalSummaryBadgesProps {
  finalizadasCount: number;
  canceladasCount: number;
  activeFilter?: string;
  onSelectTerminalFilter?: (filter: 'completed' | 'canceled') => void;
}

/**
 * Átomo: Badges interactivos de resumen en `reservas-page.tsx` para identificar y filtrar
 * rápidamente todas las reservas Finalizadas y Canceladas (manuales o automáticas).
 */
export const ReservasTerminalSummaryBadges = memo(
  function ReservasTerminalSummaryBadges({
    finalizadasCount,
    canceladasCount,
    activeFilter,
    onSelectTerminalFilter,
  }: ReservasTerminalSummaryBadgesProps) {
    const isFinalizadasActive = activeFilter === 'completed';
    const isCanceladasActive = activeFilter === 'canceled';

    return (
      <div
        className="flex flex-wrap items-center gap-2"
        aria-label="Resumen de reservas finalizadas y canceladas"
      >
        <button
          type="button"
          onClick={() => onSelectTerminalFilter?.('completed')}
          aria-pressed={isFinalizadasActive}
          title="Filtrar reservas finalizadas (manuales y automáticas)"
          className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-all ${
            isFinalizadasActive
              ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
              : 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
          }`}
        >
          <FontAwesomeIcon
            icon={faFlagCheckered}
            className="size-3 shrink-0"
            aria-hidden="true"
          />
          <span>Finalizadas</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
              isFinalizadasActive
                ? 'bg-white/20 text-white'
                : 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            {finalizadasCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTerminalFilter?.('canceled')}
          aria-pressed={isCanceladasActive}
          title="Filtrar reservas canceladas (manuales y automáticas)"
          className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-all ${
            isCanceladasActive
              ? 'border-red-600 bg-red-600 text-white shadow-xs'
              : 'border-red-500/35 bg-red-500/12 text-red-700 hover:bg-red-500/20 dark:text-red-300'
          }`}
        >
          <FontAwesomeIcon
            icon={faBan}
            className="size-3 shrink-0"
            aria-hidden="true"
          />
          <span>Canceladas</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
              isCanceladasActive
                ? 'bg-white/20 text-white'
                : 'bg-red-500/20 text-red-800 dark:text-red-200'
            }`}
          >
            {canceladasCount}
          </span>
        </button>
      </div>
    );
  }
);

export default ReservasTerminalSummaryBadges;
