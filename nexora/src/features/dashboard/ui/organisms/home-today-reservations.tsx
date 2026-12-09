import { memo, useCallback, useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faCalendarDay,
  faClock,
  faDoorOpen,
  faRotateRight,
  faUserCheck,
} from '@fortawesome/free-solid-svg-icons';
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert';
import { useNotificationsFeedStore } from '../../../../shared/lib/notifications-feed-store';
import type { StatusCodeValidationResult } from '../../../../shared/lib/status-code-validator';
import { Loading } from '../../../../shared/loading';
import type {
  TodayReservaBadgeKind,
  TodayReservaCardItem,
} from '../../domain/home-dashboard-overview';
import type { NavId } from '../navigation';

const KIND_STYLES: Record<TodayReservaBadgeKind, string> = {
  llega_hoy:
    'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  sale_hoy:
    'border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300',
  en_estancia: 'border-primary/30 bg-primary/12 text-primary',
};

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'H'
  );
}

export interface HomeTodayReservationsProps {
  items: ReadonlyArray<TodayReservaCardItem>;
  loading: boolean;
  error: StatusCodeValidationResult | null;
  onReload: () => void;
  onNavigate?: (id: NavId) => void;
}

export const HomeTodayReservations = memo(function HomeTodayReservations({
  items,
  loading,
  error,
  onReload,
  onNavigate,
}: HomeTodayReservationsProps) {
  const setPendingReservaId = useNotificationsFeedStore(
    (s) => s.setPendingReservaId
  );

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString('es-CO', {
        timeZone: 'America/Bogota',
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      }),
    []
  );

  const handleOpenReserva = useCallback(
    (reservaId: string) => {
      setPendingReservaId(reservaId);
      onNavigate?.('reservas');
    },
    [onNavigate, setPendingReservaId]
  );

  const handleGoReservas = useCallback(() => {
    onNavigate?.('reservas');
  }, [onNavigate]);

  return (
    <section
      aria-label="Reservas de hoy"
      className="border-line bg-panel flex h-full flex-col rounded-2xl border p-5 shadow-2xs sm:p-6"
    >
      <div className="border-line/70 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div className="flex items-center gap-3">
          <span className="bg-primary/12 text-primary inline-flex size-10 items-center justify-center rounded-xl">
            <FontAwesomeIcon
              icon={faCalendarDay}
              className="size-4"
              aria-hidden="true"
            />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-ink text-base font-bold">Reservas de hoy</h2>
              <span className="bg-surface text-ink-muted rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize">
                {todayFormatted}
              </span>
            </div>
            <p className="text-ink-muted text-xs">
              Únicamente entradas, salidas y estancias activas del día actual
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReload}
            disabled={loading}
            aria-label="Actualizar reservas de hoy"
            title="Actualizar reservas de hoy"
            className="border-line bg-surface/50 text-ink-muted hover:bg-surface hover:text-ink inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border transition-colors disabled:opacity-50"
          >
            <FontAwesomeIcon
              icon={faRotateRight}
              className={`size-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={handleGoReservas}
            className="border-line bg-surface/50 text-ink hover:border-primary/40 hover:text-primary inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors"
          >
            <span>Ver todas</span>
            <FontAwesomeIcon
              icon={faArrowRight}
              className="size-3"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <div className="mt-4 flex-1">
        {loading ? (
          <div className="py-10">
            <Loading
              visible
              variant="block"
              size="sm"
              label="Consultando reservas de hoy…"
              delay={0}
              minDuration={200}
            />
          </div>
        ) : error?.alertProps ? (
          <PlanetAlert
            variant={error.alertProps.variant}
            planet={error.alertProps.planet}
            title={error.alertProps.title}
            message={error.message ?? error.alertProps.message}
          />
        ) : items.length === 0 ? (
          <div className="border-line/70 bg-canvas/50 flex flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-10 text-center">
            <span className="bg-surface text-ink-muted mb-3 inline-flex size-11 items-center justify-center rounded-full">
              <FontAwesomeIcon
                icon={faCalendarDay}
                className="size-4"
                aria-hidden="true"
              />
            </span>
            <p className="text-ink text-sm font-semibold">
              Sin reservas programadas para hoy
            </p>
            <p className="text-ink-muted mt-1 max-w-xs text-xs">
              No se registran llegadas ni salidas para la fecha actual (
              {todayFormatted}).
            </p>
          </div>
        ) : (
          <ul className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
            {items.map(({ reserva, kind, kindLabel, timeFormatted }) => (
              <li key={reserva.id}>
                <button
                  type="button"
                  onClick={() => handleOpenReserva(reserva.id)}
                  className="border-line bg-canvas/55 hover:border-primary/40 hover:bg-surface/40 flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="bg-primary/15 text-primary grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold">
                      {getInitials(reserva.personDisplayName)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-ink truncate text-sm font-bold">
                        {reserva.personDisplayName}
                      </p>
                      <div className="text-ink-muted mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <FontAwesomeIcon
                            icon={
                              kind === 'sale_hoy' ? faDoorOpen : faUserCheck
                            }
                            className="size-3"
                            aria-hidden="true"
                          />
                          {reserva.roomDisplayName}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <FontAwesomeIcon
                            icon={faClock}
                            className="size-3"
                            aria-hidden="true"
                          />
                          {timeFormatted}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${KIND_STYLES[kind]}`}
                    >
                      {kindLabel}
                    </span>
                    <span className="text-ink-soft text-[11px] font-medium">
                      {reserva.totalPriceFormatted}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
});

export default HomeTodayReservations;
