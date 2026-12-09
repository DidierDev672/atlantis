import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useState,
  type ComponentType,
} from 'react';
import { Loading } from '../../../../shared/loading';
import { useDashboardHomeData } from '../../application/use-dashboard-home-data';
import type { CanonicalRoomState } from '../../domain/home-dashboard-overview';
import type { NavId } from '../navigation';
import { HomeModulesCarousel } from './home-modules-carousel';
import type { HomeFloorsAccordionProps } from './home-floors-accordion';
import type { HomeRoomsDonutChartProps } from './home-rooms-donut-chart';
import type { HomeTodayReservationsProps } from './home-today-reservations';

function lazyOrganism<P>(
  loader: () => Promise<ComponentType<P>>,
  sectionName: string
) {
  return lazy<ComponentType<P>>(async () => {
    try {
      const Component = await loader();
      return { default: Component };
    } catch (error) {
      console.error(`Error cargando ${sectionName}:`, error);
      const Fallback: ComponentType<P> = () => (
        <div
          role="alert"
          className="border-danger/30 bg-danger/10 text-danger rounded-2xl border p-4 text-xs"
        >
          No fue posible cargar {sectionName}. Recarga la página e inténtalo de
          nuevo.
        </div>
      );
      return { default: Fallback };
    }
  });
}

const LazyHomeTodayReservations = lazyOrganism<HomeTodayReservationsProps>(
  async () => (await import('./home-today-reservations')).HomeTodayReservations,
  'Reservas de hoy'
);

const LazyHomeRoomsDonutChart = lazyOrganism<HomeRoomsDonutChartProps>(
  async () => (await import('./home-rooms-donut-chart')).HomeRoomsDonutChart,
  'Estado de habitaciones'
);

const LazyHomeFloorsAccordion = lazyOrganism<HomeFloorsAccordionProps>(
  async () => (await import('./home-floors-accordion')).HomeFloorsAccordion,
  'Habitaciones por piso'
);

export interface HomeOverviewProps {
  onNavigate?: (id: NavId) => void;
}

export const HomeOverview = memo(function HomeOverview({
  onNavigate,
}: HomeOverviewProps) {
  const {
    todayReservas,
    rooms,
    stateSlices,
    floorGroups,
    loadingReservas,
    loadingRooms,
    reservasError,
    roomsError,
    reload,
  } = useDashboardHomeData();

  const [selectedRoomState, setSelectedRoomState] =
    useState<CanonicalRoomState | null>(null);

  const handleClearStateFilter = useCallback(() => {
    setSelectedRoomState(null);
  }, []);

  return (
    <div className="space-y-8">
      {/* 1. Carrusel de cards operativas (Habitaciones, Registros, Reservas, Servicio de habitaciones) */}
      <HomeModulesCarousel onNavigate={onNavigate} />

      {/* 2. Fila central: Reservas del día actual (izquierda) + Gráfico circular de estados (derecha) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Suspense
            fallback={
              <Loading
                visible
                variant="block"
                size="md"
                label="Cargando reservas de hoy…"
                delay={0}
                minDuration={200}
              />
            }
          >
            <LazyHomeTodayReservations
              items={todayReservas}
              loading={loadingReservas}
              error={reservasError}
              onReload={reload}
              onNavigate={onNavigate}
            />
          </Suspense>
        </div>

        <div className="lg:col-span-5">
          <Suspense
            fallback={
              <Loading
                visible
                variant="block"
                size="md"
                label="Cargando gráfico de estados…"
                delay={0}
                minDuration={200}
              />
            }
          >
            <LazyHomeRoomsDonutChart
              slices={stateSlices}
              totalRooms={rooms.length}
              loading={loadingRooms}
              error={roomsError}
              selectedState={selectedRoomState}
              onSelectState={setSelectedRoomState}
            />
          </Suspense>
        </div>
      </div>

      {/* 3. Sección inferior: Habitaciones por piso en formato Accordion */}
      <Suspense
        fallback={
          <Loading
            visible
            variant="block"
            size="md"
            label="Preparando pisos y habitaciones…"
            delay={0}
            minDuration={200}
          />
        }
      >
        <LazyHomeFloorsAccordion
          floorGroups={floorGroups}
          loading={loadingRooms}
          error={roomsError}
          selectedState={selectedRoomState}
          onClearStateFilter={handleClearStateFilter}
          onNavigate={onNavigate}
        />
      </Suspense>
    </div>
  );
});

export default HomeOverview;
