import {
  Suspense,
  lazy,
  memo,
  useCallback,
  type ComponentProps,
  type ComponentType,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { fadeIn } from '../../../../design-tokens/motion';
import { DatePicker, toISODate } from '../../../../shared/date-picker';
import { Input } from '../../../../shared/ui/Input';
import { useDeviceResourceProfile } from '../../../../shared/lib/use-device-resource-profile';
import { formatPrecioCOP } from '../../domain/reserva';
import { useReservaInteractiveForm } from '../../application/use-reserva-interactive-form';
import { ReservaCalendarBadge } from '../atoms/reserva-calendar-badge';
import { ReservaFormAlerts } from '../molecules/reserva-form-alerts';
import { ReservaSuccessCard } from '../molecules/reserva-success-card';
import { ReservaHuespedesField } from '../molecules/reserva-huespedes-field';
import { ReservaGuestsStateRow } from '../molecules/reserva-guests-state-row';
import { ReservaSubmitSummaryCard } from '../molecules/reserva-submit-summary-card';
import { ReservaSubmittingOverlay } from '../molecules/reserva-submitting-overlay';

export type {
  RoomApiResponseItem,
  RoomOption,
  PersonApiResponseItem,
} from '../../domain/reserva-form-config';

type NuevoHuespedModalProps = ComponentProps<
  typeof import('../molecules/nuevo-huesped-modal')['NuevoHuespedModal']
>;

type ReservaAcompanantesModalProps = ComponentProps<
  typeof import('../molecules/reserva-acompanantes-modal')['ReservaAcompanantesModal']
>;

const LazyNuevoHuespedModal = lazy<ComponentType<NuevoHuespedModalProps>>(
  async () => {
    try {
      const mod = await import('../molecules/nuevo-huesped-modal');
      return { default: mod.NuevoHuespedModal };
    } catch (error) {
      console.error('Error cargando NuevoHuespedModal:', error);
      const Fallback: ComponentType<NuevoHuespedModalProps> = () => null;
      return { default: Fallback };
    }
  }
);

const LazyReservaAcompanantesModal = lazy<
  ComponentType<ReservaAcompanantesModalProps>
>(async () => {
  try {
    const mod = await import('../molecules/reserva-acompanantes-modal');
    return { default: mod.ReservaAcompanantesModal };
  } catch (error) {
    console.error('Error cargando ReservaAcompanantesModal:', error);
    const Fallback: ComponentType<ReservaAcompanantesModalProps> = () => null;
    return { default: Fallback };
  }
});

export const ReservaInteractiveForm = memo(function ReservaInteractiveForm() {
  const { policy } = useDeviceResourceProfile();
  const form = useReservaInteractiveForm();

  const {
    setIsGuestModalOpen,
    setIsAcompanantesModalOpen,
    setSubmitFeedback,
    setCustomTotalPrice,
    handleClearTotalPriceError,
    handleCheckInChange,
    handleCheckOutChange,
  } = form;

  const openGuestModal = useCallback(
    () => setIsGuestModalOpen(true),
    [setIsGuestModalOpen]
  );
  const closeGuestModal = useCallback(
    () => setIsGuestModalOpen(false),
    [setIsGuestModalOpen]
  );
  const openAcompanantesModal = useCallback(
    () => setIsAcompanantesModalOpen(true),
    [setIsAcompanantesModalOpen]
  );
  const closeAcompanantesModal = useCallback(
    () => setIsAcompanantesModalOpen(false),
    [setIsAcompanantesModalOpen]
  );
  const dismissFeedback = useCallback(
    () => setSubmitFeedback(null),
    [setSubmitFeedback]
  );
  const restoreSuggestedPrice = useCallback(
    () => setCustomTotalPrice(null),
    [setCustomTotalPrice]
  );

  return (
    <div className="space-y-6">
      <AnimatePresence mode="wait">
        {form.successReservation ? (
          <ReservaSuccessCard
            reservation={form.successReservation}
            statusCode={form.submitStatusCode}
            feedbackMessage={form.submitFeedback?.message}
            onReset={form.handleResetForm}
          />
        ) : (
          <motion.div
            key="reserva-main-form"
            variants={fadeIn}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12"
          >
            {/* Columna Izquierda (8 columnas): Campos del formulario */}
            <div className="border-line bg-panel space-y-6 rounded-3xl border p-6 shadow-sm sm:p-8 lg:col-span-8">
              <div className="border-line/60 border-b pb-4">
                <h2 className="text-ink flex items-center gap-3 text-xl font-bold">
                  <ReservaCalendarBadge
                    enableAnimations={policy.enableAnimations}
                  />
                  Datos de la Reserva
                </h2>
                <p className="text-ink-muted mt-1 text-xs">
                  Ingresa o selecciona la información esencial para reservar y
                  asegurar el alojamiento.
                </p>
              </div>

              <ReservaFormAlerts
                roomError={form.roomError}
                submitFeedback={form.submitFeedback}
                submitStatusCode={form.submitStatusCode}
                onRetryRooms={form.handleRetryRooms}
                onDismissFeedback={dismissFeedback}
              />

              <form onSubmit={form.handleSubmit} noValidate className="space-y-6">
                <ReservaHuespedesField
                  loadingPersons={form.loadingPersons}
                  submitting={form.submitting}
                  personDropdownOptions={form.personDropdownOptions}
                  selectedPersonIds={form.selectedPersonIds}
                  personError={form.personError}
                  fieldError={form.errors.personId}
                  selectedPerson={form.selectedPerson}
                  selectedCompanions={form.selectedCompanions}
                  onMultiChange={form.handleHuespedesMultiChange}
                  onOpenNewGuestModal={openGuestModal}
                  onRetryPersons={form.handleRetryPersons}
                />

                {/* Periodo de estadía */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-ink block text-xs font-semibold">
                      Periodo de la estadía{' '}
                      <span className="text-danger">*</span>
                    </span>
                    <span className="bg-primary/10 text-primary inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                      {form.nights} {form.nights === 1 ? 'noche' : 'noches'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <DatePicker
                      id="check-in-date"
                      label="Fecha de entrada"
                      placeholder="Elegir fecha de entrada…"
                      value={form.parsedCheckIn}
                      onChange={(date) =>
                        handleCheckInChange(date ? toISODate(date) : '')
                      }
                      minDate={form.todayMinDate}
                      disabled={form.submitting}
                      error={form.errors.checkInDate}
                      required
                      clearable={false}
                    />

                    <DatePicker
                      id="check-out-date"
                      label="Fecha de salida"
                      placeholder="Elegir fecha de salida…"
                      value={form.parsedCheckOut}
                      onChange={(date) =>
                        handleCheckOutChange(date ? toISODate(date) : '')
                      }
                      minDate={form.parsedCheckIn ?? form.todayMinDate}
                      disabled={form.submitting}
                      error={form.errors.checkOutDate}
                      required
                      clearable={false}
                    />
                  </div>
                </div>

                <ReservaGuestsStateRow
                  numberOfGuests={form.numberOfGuests}
                  guestDirection={form.guestDirection}
                  selectedRoom={form.selectedRoom}
                  companionsCount={form.companions.length}
                  submitting={form.submitting}
                  guestsError={form.errors.numberOfGuests}
                  estadoDropdownOptions={form.estadoDropdownOptions}
                  stateValue={form.stateValue}
                  selectedStateObj={form.selectedStateObj}
                  enableAnimations={policy.enableAnimations}
                  onGuestsChange={form.handleNumberOfGuestsChange}
                  onOpenAcompanantesModal={openAcompanantesModal}
                  onStateChange={form.setStateValue}
                />

                {/* Precio Total */}
                <div>
                  <div className="mb-1 flex items-center justify-end">
                    {form.customTotalPrice !== null && (
                      <button
                        type="button"
                        onClick={restoreSuggestedPrice}
                        className="text-primary cursor-pointer text-[11px] font-medium hover:underline"
                        title="Restaurar precio calculado por noches"
                      >
                        Restaurar precio sugerido (
                        {formatPrecioCOP(form.suggestedPrice)})
                      </button>
                    )}
                  </div>

                  <Input
                    id="total-price"
                    label="Precio total (COP)"
                    type="number"
                    min={0}
                    value={form.effectiveTotalPrice}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) setCustomTotalPrice(val);
                      handleClearTotalPriceError();
                    }}
                    disabled={form.submitting}
                    required
                    error={form.errors.totalPrice}
                    icon={
                      <span className="text-ink-muted text-xs font-bold">
                        $ COP
                      </span>
                    }
                    className="[&_input]:pl-16 [&_input]:font-bold [&_input]:text-xs"
                  />

                  <div className="text-ink-muted mt-1.5 flex items-center justify-between text-[11px]">
                    <span>
                      Representación:{' '}
                      <strong className="text-ink">
                        {formatPrecioCOP(form.effectiveTotalPrice)}
                      </strong>
                    </span>
                    {form.selectedRoom && (
                      <span>
                        Base sugerida: {formatPrecioCOP(form.selectedRoom.price)}{' '}
                        × {form.nights}{' '}
                        {form.nights === 1 ? 'noche' : 'noches'}
                      </span>
                    )}
                  </div>
                </div>
              </form>
            </div>

            <ReservaSubmitSummaryCard
              selectedStateObj={form.selectedStateObj}
              selectedRoom={form.selectedRoom}
              selectedPerson={form.selectedPerson}
              checkInDate={form.checkInDate}
              checkOutDate={form.checkOutDate}
              nights={form.nights}
              numberOfGuests={form.numberOfGuests}
              effectiveTotalPrice={form.effectiveTotalPrice}
              submitting={form.submitting}
              loadingRooms={form.loadingRooms}
              onSubmit={form.handleSubmit}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {form.isGuestModalOpen && (
        <Suspense fallback={null}>
          <LazyNuevoHuespedModal
            isOpen
            onClose={closeGuestModal}
            onSuccess={form.handleGuestCreated}
          />
        </Suspense>
      )}

      {form.isAcompanantesModalOpen && (
        <Suspense fallback={null}>
          <LazyReservaAcompanantesModal
            isOpen
            onClose={closeAcompanantesModal}
            totalGuests={form.numberOfGuests}
            titularPerson={form.selectedPerson}
            companions={form.companions}
            onSaveCompanion={form.handleSaveCompanion}
          />
        </Suspense>
      )}

      {form.submitting && <ReservaSubmittingOverlay />}
    </div>
  );
});
