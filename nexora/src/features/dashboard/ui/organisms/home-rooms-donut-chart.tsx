import { memo, useCallback, useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faChartPie,
  faCircleCheck,
  faScrewdriverWrench,
  faUserLock,
  faWandMagicSparkles,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert';
import type { StatusCodeValidationResult } from '../../../../shared/lib/status-code-validator';
import { Loading } from '../../../../shared/loading';
import type {
  CanonicalRoomState,
  RoomStateSlice,
} from '../../domain/home-dashboard-overview';

const STATE_ICON_MAP: Record<CanonicalRoomState, IconDefinition> = {
  occupied: faUserLock,
  maintenance: faScrewdriverWrench,
  cleaning: faWandMagicSparkles,
  available: faCircleCheck,
};

const RADIUS = 62;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export interface HomeRoomsDonutChartProps {
  slices: ReadonlyArray<RoomStateSlice>;
  totalRooms: number;
  loading: boolean;
  error: StatusCodeValidationResult | null;
  selectedState: CanonicalRoomState | null;
  onSelectState: (state: CanonicalRoomState | null) => void;
}

export const HomeRoomsDonutChart = memo(function HomeRoomsDonutChart({
  slices,
  totalRooms,
  loading,
  error,
  selectedState,
  onSelectState,
}: HomeRoomsDonutChartProps) {
  const segments = useMemo(() => {
    if (totalRooms <= 0) return [];
    let accumulatedLength = 0;
    return slices
      .filter((slice) => slice.count > 0)
      .map((slice) => {
        const arcLength = (slice.count / totalRooms) * CIRCUMFERENCE;
        const dashOffset = -accumulatedLength;
        accumulatedLength += arcLength;
        return {
          ...slice,
          dashArray: `${Math.max(0, arcLength - 2)} ${CIRCUMFERENCE}`,
          dashOffset,
        };
      });
  }, [slices, totalRooms]);

  const activeSlice = useMemo(
    () =>
      selectedState
        ? slices.find((s) => s.key === selectedState) ?? null
        : null,
    [selectedState, slices]
  );

  const handleToggleState = useCallback(
    (key: CanonicalRoomState) => {
      onSelectState(selectedState === key ? null : key);
    },
    [onSelectState, selectedState]
  );

  return (
    <section
      aria-label="Estado de habitaciones"
      className="border-line bg-panel flex h-full flex-col rounded-2xl border p-5 shadow-2xs sm:p-6"
    >
      <div className="border-line/70 flex items-center justify-between gap-2 border-b pb-4">
        <div className="flex items-center gap-3">
          <span className="bg-primary/12 text-primary inline-flex size-10 items-center justify-center rounded-xl">
            <FontAwesomeIcon
              icon={faChartPie}
              className="size-4"
              aria-hidden="true"
            />
          </span>
          <div>
            <h2 className="text-ink text-base font-bold">
              Estado de habitaciones
            </h2>
            <p className="text-ink-muted text-xs">
              Ocupada, mantenimiento, limpieza y disponible
            </p>
          </div>
        </div>

        {selectedState && (
          <button
            type="button"
            onClick={() => onSelectState(null)}
            className="text-primary cursor-pointer text-xs font-semibold hover:underline"
          >
            Ver todas
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-1 flex-col justify-between gap-5">
        {loading ? (
          <div className="py-10">
            <Loading
              visible
              variant="block"
              size="sm"
              label="Calculando estados…"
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
        ) : (
          <>
            <div className="relative mx-auto flex size-44 items-center justify-center">
              <svg
                viewBox="0 0 160 160"
                className="size-full -rotate-90"
                role="img"
                aria-label={`Distribución de ${totalRooms} habitaciones por estado`}
              >
                <circle
                  cx="80"
                  cy="80"
                  r={RADIUS}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="18"
                  className="text-line/60"
                />
                {segments.map((seg) => {
                  const isDimmed =
                    selectedState !== null && selectedState !== seg.key;
                  return (
                    <circle
                      key={seg.key}
                      cx="80"
                      cy="80"
                      r={RADIUS}
                      fill="none"
                      stroke={seg.strokeHex}
                      strokeWidth={selectedState === seg.key ? 21 : 18}
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      strokeLinecap="butt"
                      onClick={() => handleToggleState(seg.key)}
                      className={`cursor-pointer transition-all duration-200 ${
                        isDimmed ? 'opacity-30' : 'opacity-100'
                      }`}
                    />
                  );
                })}
              </svg>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-ink text-2xl font-bold tabular-nums">
                  {activeSlice ? activeSlice.count : totalRooms}
                </span>
                <span className="text-ink-muted text-[11px] font-semibold">
                  {activeSlice
                    ? `${activeSlice.label} (${activeSlice.percentage}%)`
                    : 'Total cuartos'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {slices.map((slice) => {
                const isSelected = selectedState === slice.key;
                return (
                  <button
                    key={slice.key}
                    type="button"
                    onClick={() => handleToggleState(slice.key)}
                    aria-pressed={isSelected}
                    className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all ${
                      isSelected
                        ? `${slice.badgeClass} ring-1 ring-current`
                        : 'border-line bg-canvas/55 hover:bg-surface/50'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`size-2.5 shrink-0 rounded-full ${slice.dotClass}`}
                        aria-hidden="true"
                      />
                      <FontAwesomeIcon
                        icon={STATE_ICON_MAP[slice.key]}
                        className="text-ink-muted size-3 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-ink truncate text-xs font-semibold">
                        {slice.label}
                      </span>
                    </span>
                    <span className="text-ink shrink-0 text-xs font-bold tabular-nums">
                      {slice.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
});

export default HomeRoomsDonutChart;
