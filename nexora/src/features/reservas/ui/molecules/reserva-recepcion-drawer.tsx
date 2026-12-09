import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ComponentProps,
  type ComponentType,
} from 'react';
import { MotionConfig } from 'motion/react';
import { faConciergeBell } from '@fortawesome/free-solid-svg-icons';
import { Drawer } from '../../../../shared/ui/Drawer';
import { Loading } from '../../../../shared/loading';
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert';
import { useDeviceResourceProfile } from '../../../../shared/lib/use-device-resource-profile';
import {
  useRecepcionForm,
  type AssignedReservaReceptionContext,
  type Recepcion,
} from '../../../recepciones';
import { invalidateReservasListCache } from '../../infrastructure/api-reserva-list-repository';
import { invalidateSharedReservasCatalog } from '../../infrastructure/reservas-shared-catalog';
import {
  isCheckInExpiredByDays,
  isReservaCanceled,
  shouldAutoCancelReservaByCheckIn,
} from '../../domain/reserva-state-evaluator';
import type { ReservaViewItem } from '../../domain/reserva-list-types';

type RecepcionCardFormProps = ComponentProps<
  typeof import('../../../recepciones')['RecepcionCardForm']
>;

type RecepcionSuccessProps = ComponentProps<
  typeof import('../../../recepciones')['RecepcionSuccess']
>;

const LazyRecepcionCardForm = lazy<ComponentType<RecepcionCardFormProps>>(
  async () => {
    try {
      const mod = await import('../../../recepciones');
      return { default: mod.RecepcionCardForm };
    } catch (error) {
      console.error('Error cargando RecepcionCardForm:', error);
      const Fallback: ComponentType<RecepcionCardFormProps> = () => (
        <PlanetAlert
          variant="danger"
          title="No pudimos cargar el formulario de recepción"
          message="Recarga la página e inténtalo nuevamente."
        />
      );
      return { default: Fallback };
    }
  }
);

const LazyRecepcionSuccess = lazy<ComponentType<RecepcionSuccessProps>>(
  async () => {
    try {
      const mod = await import('../../../recepciones');
      return { default: mod.RecepcionSuccess };
    } catch (error) {
      console.error('Error cargando RecepcionSuccess:', error);
      const Fallback: ComponentType<RecepcionSuccessProps> = () => null;
      return { default: Fallback };
    }
  }
);

export interface ReservaRecepcionDrawerProps {
  reserva: ReservaViewItem | null;
  onClose: () => void;
  onSuccessCreated?: (recepcion: Recepcion) => void;
}

const ReservaRecepcionDrawerBody = memo(function ReservaRecepcionDrawerBody({
  reserva,
  onClose,
  onSuccessCreated,
}: {
  reserva: ReservaViewItem;
  onClose: () => void;
  onSuccessCreated?: (recepcion: Recepcion) => void;
}) {
  const isExpiredCheckIn5Days = useMemo(
    () => isCheckInExpiredByDays(reserva.checkInDate, 5),
    [reserva.checkInDate]
  );
  const alreadyCanceled = useMemo(() => isReservaCanceled(reserva), [reserva]);
  const shouldAutoCancel = useMemo(
    () => shouldAutoCancelReservaByCheckIn(reserva, 5),
    [reserva]
  );

  const assignedContext = useMemo<
    AssignedReservaReceptionContext | undefined
  >(() => {
    const hasAssignedRoom = Boolean(
      reserva.receptionStatus?.hasAssignedRoom ||
        (reserva.roomId && reserva.roomId.trim())
    );
    if (!hasAssignedRoom && !isExpiredCheckIn5Days) return undefined;

    const roomId =
      reserva.receptionStatus?.assignedRoomId || reserva.roomId || '';
    const roomLabel = reserva.roomDisplayName
      ? reserva.roomDisplayName
      : roomId
        ? `Habitación ${roomId}`
        : 'Sin habitación asignada';
    const personIds =
      Array.isArray(reserva.personIds) && reserva.personIds.length > 0
        ? reserva.personIds
        : reserva.personId
          ? [reserva.personId]
          : [];
    const stayId =
      reserva.receptionStatus?.stayId ||
      (reserva.id.startsWith('stay-')
        ? reserva.id.replace(/^stay-/, '')
        : undefined);

    return {
      stayId,
      reservaId: reserva.id,
      roomId,
      roomLabel,
      personId: reserva.personId || personIds[0] || '',
      personIds,
      checkInDate: reserva.checkInDate,
      checkOutDate: reserva.checkOutDate,
      numberOfGuests: reserva.numberOfGuests || personIds.length || 1,
      totalPrice:
        typeof reserva.totalPrice === 'number' ? reserva.totalPrice : 0,
      paymentMethod: reserva.paymentMethod,
      securityDeposit: reserva.securityDeposit,
      remarks: isExpiredCheckIn5Days
        ? reserva.remarks ||
          'Cancelada automáticamente: la fecha de entrada superó el límite de 5 días.'
        : reserva.remarks,
      initialEstado: isExpiredCheckIn5Days ? 'cancelada' : undefined,
      isCheckInExpired5Days: isExpiredCheckIn5Days,
    };
  }, [isExpiredCheckIn5Days, reserva]);

  const handleStaySaved = useCallback(
    (saved: Recepcion) => {
      invalidateReservasListCache();
      invalidateSharedReservasCatalog();
      onSuccessCreated?.(saved);
    },
    [onSuccessCreated]
  );

  const {
    formValues,
    errors,
    loadingDependencies,
    loadingLocation,
    dependencyError,
    locationValidationError,
    detectedHeadquarter,
    detectedSubHeadquarter,
    isLocationLocked,
    isAssignedRoomMode,
    assignedRoomLabel,
    sedeOptions,
    edificioOptions,
    habitacionOptions,
    camaOptions,
    reservaDropdownOptions,
    huespedDropdownOptions,
    metodoPagoOptions,
    estadoOptions,
    submitting,
    submitError,
    submitValidation,
    successRecepcion,
    syncNotice,
    handleFieldChange,
    handleSubmit,
    loadDependencies,
    toggleManualLocation,
  } = useRecepcionForm(undefined, handleStaySaved, reserva.id, assignedContext);

  const autoCancelDispatchedRef = useRef(false);

  useEffect(() => {
    if (
      shouldAutoCancel &&
      !autoCancelDispatchedRef.current &&
      !submitting &&
      !successRecepcion
    ) {
      autoCancelDispatchedRef.current = true;
      void handleSubmit();
    }
  }, [handleSubmit, shouldAutoCancel, submitting, successRecepcion]);

  const handleRetryDependencies = useCallback(() => {
    void loadDependencies();
  }, [loadDependencies]);

  return (
    <div className="space-y-4">
      {isExpiredCheckIn5Days && !successRecepcion && (
        <PlanetAlert
          variant="danger"
          planet="mars"
          title={
            alreadyCanceled
              ? 'Reserva cancelada'
              : 'Cancelación automática por límite de fecha'
          }
          message={
            alreadyCanceled
              ? 'Esta reserva se encuentra cancelada porque superó el límite de 5 días desde la fecha de entrada prevista.'
              : 'La fecha de entrada superó el límite de 5 días. La reserva se cancela automáticamente.'
          }
        />
      )}

      {dependencyError && !successRecepcion && (
        <PlanetAlert
          variant="warning"
          planet="jupiter"
          title="No pudimos cargar todos los catálogos"
          message={dependencyError}
          actions={
            <button
              type="button"
              onClick={handleRetryDependencies}
              disabled={loadingDependencies}
              className="bg-primary text-cream hover:opacity-90 inline-flex min-h-8 cursor-pointer items-center rounded-xl px-3 py-1 text-xs font-semibold transition disabled:opacity-50"
            >
              {loadingDependencies ? 'Cargando…' : 'Volver a intentar'}
            </button>
          }
        />
      )}

      {successRecepcion ? (
        <Suspense
          fallback={
            <Loading
              visible
              variant="block"
              size="sm"
              label="Cargando confirmación…"
              delay={0}
              minDuration={200}
            />
          }
        >
          <LazyRecepcionSuccess
            recepcion={successRecepcion}
            onComplete={onClose}
          />
        </Suspense>
      ) : (
        <>
          <Suspense
            fallback={
              <Loading
                visible
                variant="block"
                size="md"
                label="Preparando formulario de recepción…"
                delay={0}
                minDuration={200}
              />
            }
          >
            <LazyRecepcionCardForm
              formValues={formValues}
              errors={errors}
              sedeOptions={sedeOptions}
              edificioOptions={edificioOptions}
              habitacionDropdownOptions={habitacionOptions}
              camaOptions={camaOptions}
              reservaDropdownOptions={reservaDropdownOptions}
              huespedDropdownOptions={huespedDropdownOptions}
              metodoPagoOptions={metodoPagoOptions}
              estadoOptions={estadoOptions}
              loadingDependencies={loadingDependencies}
              loadingLocation={loadingLocation}
              locationValidationError={locationValidationError}
              detectedHeadquarter={detectedHeadquarter}
              detectedSubHeadquarter={detectedSubHeadquarter}
              isLocationLocked={isLocationLocked}
              isAssignedRoomMode={isAssignedRoomMode}
              assignedRoomLabel={assignedRoomLabel}
              isCheckInExpired5Days={isExpiredCheckIn5Days}
              submitting={submitting}
              syncNotice={syncNotice}
              onToggleManualLocation={toggleManualLocation}
              onFieldChange={handleFieldChange}
              onSubmit={handleSubmit}
            />
          </Suspense>

          {(submitValidation?.alertProps || submitError) && (
            <PlanetAlert
              variant={submitValidation?.alertProps?.variant ?? 'danger'}
              planet={submitValidation?.alertProps?.planet ?? 'mars'}
              title={
                submitValidation?.alertProps?.title ??
                'No pudimos completar el registro'
              }
              message={submitError ?? submitValidation?.alertProps?.message ?? undefined}
            />
          )}
        </>
      )}
    </div>
  );
});

export const ReservaRecepcionDrawer = memo(function ReservaRecepcionDrawer({
  reserva,
  onClose,
  onSuccessCreated,
}: ReservaRecepcionDrawerProps) {
  const { policy } = useDeviceResourceProfile();
  const isCanceled = Boolean(reserva && isReservaCanceled(reserva));
  const shouldOpen = Boolean(reserva) && !isCanceled;

  return (
    <MotionConfig reducedMotion={policy.enableAnimations ? 'user' : 'always'}>
      <Drawer
        isOpen={shouldOpen}
        onClose={onClose}
        size="full"
        expandable
        className="sm:max-w-[90vw] lg:w-[45vw] lg:max-w-[45vw]"
        icon={faConciergeBell}
        title={
          reserva
            ? `Recepción · ${reserva.roomDisplayName}`
            : 'Recepción de reserva'
        }
        description={
          reserva
            ? `${reserva.personDisplayName} · ${reserva.checkInFormatted} → ${reserva.checkOutFormatted}`
            : undefined
        }
      >
        {reserva && !isCanceled && (
          <ReservaRecepcionDrawerBody
            key={reserva.id}
            reserva={reserva}
            onClose={onClose}
            onSuccessCreated={onSuccessCreated}
          />
        )}
      </Drawer>
    </MotionConfig>
  );
});
