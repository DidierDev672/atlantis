import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useEffect,
  useState,
  type ComponentProps,
  type ComponentType,
} from 'react';
import { AnimatePresence } from 'motion/react';
import { useReservasList } from '../application/use-reservas-list';
import { ReservasListaToolbar } from './molecules/reservas-lista-toolbar';
import { ReservasFeedbackBanner } from './molecules/reservas-feedback-banner';
import { ReservasListContainer } from './organisms/reservas-list-container';
import { Loading, useDelayVisibility } from '../../../shared/loading';
import { useDeviceResourceProfile } from '../../../shared/lib/use-device-resource-profile';
import { useNotificationsFeedStore } from '../../../shared/lib/notifications-feed-store';
import { PlanetAlert } from '../../../shared/alert/organisms/PlanetAlert';
import { isReservaCanceled } from '../domain/reserva-state-evaluator';
import type { ReservaViewItem } from '../domain/reserva-list-types';
import { invalidateReservasListCache } from '../infrastructure/api-reserva-list-repository';

type ReservaDetalleModalProps = ComponentProps<
  typeof import('./molecules/reserva-detalle-modal')['ReservaDetalleModal']
>;

type ReservaHuespedInfoModalProps = ComponentProps<
  typeof import('./molecules/reserva-huesped-info-modal')['ReservaHuespedInfoModal']
>;

type ReservaRecepcionDrawerProps = ComponentProps<
  typeof import('./molecules/reserva-recepcion-drawer')['ReservaRecepcionDrawer']
>;

const LazyReservaRecepcionDrawer = lazy<
  ComponentType<ReservaRecepcionDrawerProps>
>(async () => {
  try {
    const mod = await import('./molecules/reserva-recepcion-drawer');
    return { default: mod.ReservaRecepcionDrawer };
  } catch (error) {
    console.error('Error cargando ReservaRecepcionDrawer:', error);
    const Fallback: ComponentType<ReservaRecepcionDrawerProps> = () => null;
    return { default: Fallback };
  }
});

const LazyReservaDetalleModal = lazy<ComponentType<ReservaDetalleModalProps>>(
  async () => {
    try {
      const mod = await import('./molecules/reserva-detalle-modal');
      return { default: mod.ReservaDetalleModal };
    } catch (error) {
      console.error('Error cargando ReservaDetalleModal:', error);
      const Fallback: ComponentType<ReservaDetalleModalProps> = () => null;
      return { default: Fallback };
    }
  }
);

const LazyReservaHuespedInfoModal = lazy<
  ComponentType<ReservaHuespedInfoModalProps>
>(async () => {
  try {
    const mod = await import('./molecules/reserva-huesped-info-modal');
    return { default: mod.ReservaHuespedInfoModal };
  } catch (error) {
    console.error('Error cargando ReservaHuespedInfoModal:', error);
    const Fallback: ComponentType<ReservaHuespedInfoModalProps> = () => null;
    return { default: Fallback };
  }
});

export interface ReservasListaPageProps {
  onNuevaReserva?: () => void;
}

export const ReservasListaPage = memo(function ReservasListaPage({
  onNuevaReserva,
}: ReservasListaPageProps) {
  const { policy } = useDeviceResourceProfile();
  const storePendingId = useNotificationsFeedStore((s) => s.pendingReservaId);
  const clearPendingReservaId = useNotificationsFeedStore(
    (s) => s.clearPendingReservaId
  );
  const [selectedReservaId, setSelectedReservaId] = useState<string | null>(
    null
  );
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedHuespedId, setSelectedHuespedId] = useState<string | null>(
    null
  );
  const [selectedRecepcionReserva, setSelectedRecepcionReserva] =
    useState<ReservaViewItem | null>(null);
  const [canceledAlertReserva, setCanceledAlertReserva] =
    useState<ReservaViewItem | null>(null);
  const {
    viewMode,
    setViewMode,
    visibleItems,
    loading,
    isLoadingMore,
    refreshing,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    hasMore,
    loadMore,
    feedback,
    clearFeedback,
    refetch,
    approachingCount,
    recepcionadasCount,
    totalCount,
    filteredCount,
  } = useReservasList();

  // Visibilidad controlada de la carga balanceada con useDelayVisibility
  const isBalancedLoading = loading || refreshing;
  const isVisibleLoading = useDelayVisibility(isBalancedLoading, {
    delay: 0,
    minDuration: 200,
  });

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('all');
  }, [setSearchQuery, setStatusFilter]);

  const handleOpenDetail = useCallback((id: string) => {
    setSelectedReservaId(id);
    setIsDetailModalOpen(true);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setIsDetailModalOpen(false);
    setSelectedReservaId(null);
    clearPendingReservaId();
  }, [clearPendingReservaId]);

  const handleOpenHuesped = useCallback((personId: string) => {
    setSelectedHuespedId(personId);
  }, []);

  const handleCloseHuesped = useCallback(() => {
    setSelectedHuespedId(null);
  }, []);

  const handleOpenRecepcionDrawer = useCallback((reserva: ReservaViewItem) => {
    if (isReservaCanceled(reserva)) {
      setSelectedRecepcionReserva(null);
      setCanceledAlertReserva(reserva);
      return;
    }
    setCanceledAlertReserva(null);
    setSelectedRecepcionReserva(reserva);
  }, []);

  const handleDismissCanceledAlert = useCallback(() => {
    setCanceledAlertReserva(null);
  }, []);

  useEffect(() => {
    if (!canceledAlertReserva) return;
    const timer = window.setTimeout(() => {
      setCanceledAlertReserva(null);
    }, 3000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [canceledAlertReserva]);

  const handleCloseRecepcionDrawer = useCallback(() => {
    setSelectedRecepcionReserva(null);
  }, []);

  const handleRecepcionCreated = useCallback(() => {
    invalidateReservasListCache();
    void refetch();
  }, [refetch]);

  const effectiveReservaId = selectedReservaId ?? storePendingId;
  const isEffectiveDetailOpen = isDetailModalOpen || Boolean(storePendingId);

  return (
    <div className="space-y-6">
      {/* Aviso temporal (3 s) al intentar abrir recepción de una reserva cancelada */}
      {canceledAlertReserva && (
        <PlanetAlert
          key={canceledAlertReserva.id}
          variant="warning"
          planet="jupiter"
          title="Reserva cancelada"
          message={`La reserva (${canceledAlertReserva.personDisplayName}) ya está cancelada y no puede abrir recepción.`}
          dismissible
          onClose={handleDismissCanceledAlert}
        />
      )}

      {/* Banner de feedback si hay avisos o respuestas del servidor */}
      <AnimatePresence>
        {feedback && feedback.message && (
          <ReservasFeedbackBanner
            feedback={feedback}
            onDismiss={clearFeedback}
          />
        )}
      </AnimatePresence>

      {/* Barra de herramientas: Búsqueda, filtros, recarga y switch cards/tabla */}
      <ReservasListaToolbar
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        refreshing={refreshing}
        onRefresh={refetch}
        totalCount={totalCount}
        filteredCount={filteredCount}
        approachingCount={approachingCount}
        recepcionadasCount={recepcionadasCount}
        enableAnimations={policy.enableAnimations}
      />

      {/* Contenedor principal con carga balanceada y scroll infinito para tarjetas o tabla */}
      <div className="relative min-h-[300px]">
        {isVisibleLoading && visibleItems.length === 0 ? (
          <div className="border-line bg-panel flex flex-col items-center justify-center rounded-2xl border p-16 text-center shadow-xs">
            <Loading
              variant="block"
              size="md"
              label="Cargando reservas balanceadas…"
              description="Consultando el endpoint /reserve mediante balanceo preventivo de carga."
              delay={0}
              minDuration={200}
            />
          </div>
        ) : (
          <>
            <ReservasListContainer
              viewMode={viewMode}
              items={visibleItems}
              loading={isVisibleLoading || isLoadingMore}
              hasMore={hasMore}
              onLoadMore={loadMore}
              onResetFilters={handleResetFilters}
              onNuevaReserva={onNuevaReserva}
              onSelectReserva={handleOpenDetail}
              onSelectHuesped={handleOpenHuesped}
              onReceiveReserva={handleOpenRecepcionDrawer}
            />

            {/* Overlay sutil mientras se actualiza con balanceo de carga */}
            {isVisibleLoading && refreshing && visibleItems.length > 0 && (
              <Loading
                variant="overlay"
                size="md"
                label="Actualizando reservas…"
                description="Sincronizando el catálogo de reservas desde /reserve con balanceo de carga."
                delay={0}
                minDuration={200}
              />
            )}
          </>
        )}
      </div>

      {/* Modal lazy para visualizar el detalle completo de la reserva (GET /reserve/{id}) */}
      {isEffectiveDetailOpen && (
        <Suspense fallback={null}>
          <LazyReservaDetalleModal
            isOpen
            reservaId={effectiveReservaId}
            onClose={handleCloseDetail}
          />
        </Suspense>
      )}

      {/* Modal lazy para visualizar información del huésped (GET /persons/{id}) */}
      {Boolean(selectedHuespedId) && (
        <Suspense fallback={null}>
          <LazyReservaHuespedInfoModal
            isOpen
            personId={selectedHuespedId}
            onClose={handleCloseHuesped}
          />
        </Suspense>
      )}

      {/* Drawer lazy (45% pantalla) para realizar la recepción desde una card de reserva */}
      {Boolean(selectedRecepcionReserva) && (
        <Suspense fallback={null}>
          <LazyReservaRecepcionDrawer
            reserva={selectedRecepcionReserva}
            onClose={handleCloseRecepcionDrawer}
            onSuccessCreated={handleRecepcionCreated}
          />
        </Suspense>
      )}
    </div>
  );
});
