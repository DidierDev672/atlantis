import { memo, useCallback, useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBuilding,
  faChevronDown,
  faCircleCheck,
  faLayerGroup,
  faScrewdriverWrench,
  faUserLock,
  faWandMagicSparkles,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert';
import type { StatusCodeValidationResult } from '../../../../shared/lib/status-code-validator';
import { Loading } from '../../../../shared/loading';
import {
  ROOM_STATE_LABELS,
  type CanonicalRoomState,
  type DashboardFloorGroup,
} from '../../domain/home-dashboard-overview';
import type { NavId } from '../navigation';

const ROOM_STATE_STYLES: Record<
  CanonicalRoomState,
  { badge: string; dot: string; icon: IconDefinition }
> = {
  available: {
    badge:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    dot: 'bg-emerald-500',
    icon: faCircleCheck,
  },
  occupied: {
    badge: 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300',
    dot: 'bg-red-500',
    icon: faUserLock,
  },
  cleaning: {
    badge: 'border-primary/30 bg-primary/10 text-primary',
    dot: 'bg-primary',
    icon: faWandMagicSparkles,
  },
  maintenance: {
    badge:
      'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    dot: 'bg-amber-500',
    icon: faScrewdriverWrench,
  },
};

export interface HomeFloorsAccordionProps {
  floorGroups: ReadonlyArray<DashboardFloorGroup>;
  loading: boolean;
  error: StatusCodeValidationResult | null;
  selectedState: CanonicalRoomState | null;
  onClearStateFilter: () => void;
  onNavigate?: (id: NavId) => void;
}

export const HomeFloorsAccordion = memo(function HomeFloorsAccordion({
  floorGroups,
  loading,
  error,
  selectedState,
  onClearStateFilter,
  onNavigate,
}: HomeFloorsAccordionProps) {
  const [expandedFloors, setExpandedFloors] = useState<Set<string> | null>(
    null
  );

  const filteredGroups = useMemo(() => {
    if (!selectedState) return floorGroups;
    return floorGroups
      .map((group) => ({
        ...group,
        rooms: group.rooms.filter((r) => r.canonicalState === selectedState),
      }))
      .filter((group) => group.rooms.length > 0);
  }, [floorGroups, selectedState]);

  const effectiveExpanded = useMemo(() => {
    if (expandedFloors !== null) return expandedFloors;
    return filteredGroups.length > 0
      ? new Set([filteredGroups[0].floorKey])
      : new Set<string>();
  }, [expandedFloors, filteredGroups]);

  const toggleFloor = useCallback(
    (floorKey: string) => {
      setExpandedFloors((prev) => {
        const base =
          prev ??
          (filteredGroups.length > 0
            ? new Set([filteredGroups[0].floorKey])
            : new Set<string>());
        const next = new Set(base);
        if (next.has(floorKey)) {
          next.delete(floorKey);
        } else {
          next.add(floorKey);
        }
        return next;
      });
    },
    [filteredGroups]
  );

  const handleOpenHabitaciones = useCallback(() => {
    onNavigate?.('habitacion');
  }, [onNavigate]);

  return (
    <section
      aria-label="Habitaciones por piso"
      className="border-line bg-panel space-y-4 rounded-2xl border p-5 shadow-2xs sm:p-6"
    >
      <div className="border-line/70 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div className="flex items-center gap-3">
          <span className="bg-primary/12 text-primary inline-flex size-10 items-center justify-center rounded-xl">
            <FontAwesomeIcon
              icon={faLayerGroup}
              className="size-4"
              aria-hidden="true"
            />
          </span>
          <div>
            <h2 className="text-ink text-base font-bold sm:text-lg">
              Habitaciones por piso
            </h2>
            <p className="text-ink-muted text-xs">
              Despliega cada piso para inspeccionar sus habitaciones y estado
              actual
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedState && (
            <button
              type="button"
              onClick={onClearStateFilter}
              className="border-primary/30 bg-primary/10 text-primary inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold"
            >
              <span>Filtro: {ROOM_STATE_LABELS[selectedState]}</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenHabitaciones}
            className="border-line bg-surface/50 text-ink hover:border-primary/40 hover:text-primary inline-flex min-h-9 cursor-pointer items-center rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors"
          >
            Ir al tablero de pisos
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-10">
          <Loading
            visible
            variant="block"
            size="md"
            label="Cargando habitaciones por piso…"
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
      ) : filteredGroups.length === 0 ? (
        <div className="border-line/70 bg-canvas/50 rounded-2xl border border-dashed py-10 text-center">
          <p className="text-ink text-sm font-semibold">
            No se encontraron habitaciones para mostrar
          </p>
          {selectedState && (
            <button
              type="button"
              onClick={onClearStateFilter}
              className="text-primary mt-2 cursor-pointer text-xs font-semibold hover:underline"
            >
              Limpiar filtro de estado
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredGroups.map((group) => {
            const isExpanded = effectiveExpanded.has(group.floorKey);
            return (
              <div
                key={group.floorKey}
                className="border-line bg-canvas/40 overflow-hidden rounded-2xl border"
              >
                <button
                  type="button"
                  onClick={() => toggleFloor(group.floorKey)}
                  aria-expanded={isExpanded}
                  className="hover:bg-surface/40 flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors sm:px-5"
                >
                  <div className="flex items-center gap-3">
                    <span className="bg-primary text-cream inline-flex size-9 items-center justify-center rounded-xl text-xs font-bold">
                      P{group.floorKey}
                    </span>
                    <div>
                      <p className="text-ink text-sm font-bold">
                        {group.floorLabel}
                      </p>
                      <p className="text-ink-muted text-xs">
                        {group.rooms.length}{' '}
                        {group.rooms.length === 1
                          ? 'habitación'
                          : 'habitaciones'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      Disp. {group.counts.available}
                    </span>
                    <span className="rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-300">
                      Ocup. {group.counts.occupied}
                    </span>
                    {group.counts.cleaning > 0 && (
                      <span className="border-primary/30 bg-primary/10 text-primary rounded-full border px-2.5 py-0.5 text-[11px] font-semibold">
                        Limp. {group.counts.cleaning}
                      </span>
                    )}
                    {group.counts.maintenance > 0 && (
                      <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        Mant. {group.counts.maintenance}
                      </span>
                    )}
                    <FontAwesomeIcon
                      icon={faChevronDown}
                      className={`text-ink-muted ml-1 size-3.5 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-line/70 bg-panel grid grid-cols-2 gap-3 border-t p-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {group.rooms.map((room) => {
                      const style = ROOM_STATE_STYLES[room.canonicalState];
                      return (
                        <button
                          key={room.id}
                          type="button"
                          onClick={handleOpenHabitaciones}
                          className="border-line bg-canvas/50 hover:border-primary/45 hover:bg-surface/40 flex cursor-pointer flex-col justify-between gap-2.5 rounded-xl border p-3.5 text-left transition-all"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-ink text-lg leading-none font-bold">
                              {room.number}
                            </span>
                            <span
                              className={`size-2.5 shrink-0 rounded-full ${style.dot}`}
                              aria-hidden="true"
                            />
                          </div>

                          {room.buildingName && (
                            <p className="text-ink-muted flex items-center gap-1 truncate text-[11px]">
                              <FontAwesomeIcon
                                icon={faBuilding}
                                className="size-2.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">
                                {room.buildingName}
                              </span>
                            </p>
                          )}

                          <span
                            className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${style.badge}`}
                          >
                            <FontAwesomeIcon
                              icon={style.icon}
                              className="size-2.5"
                              aria-hidden="true"
                            />
                            <span>{room.stateLabel}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
});

export default HomeFloorsAccordion;
