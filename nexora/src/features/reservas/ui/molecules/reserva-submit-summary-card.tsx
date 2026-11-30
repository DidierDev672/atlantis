import { memo, type FormEvent } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck } from '@fortawesome/free-solid-svg-icons';
import { Loader } from '../../../tema/ui/atoms/loader';
import { formatPrecioCOP, type PersonApiResponse } from '../../domain/reserva';
import type { ESTADOS_RESERVA, RoomOption } from '../../domain/reserva-form-config';
import { ReservaStateBadge } from '../atoms/reserva-state-badge';

export interface ReservaSubmitSummaryCardProps {
  selectedStateObj?: (typeof ESTADOS_RESERVA)[number];
  selectedRoom?: RoomOption;
  selectedPerson?: PersonApiResponse;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  numberOfGuests: number;
  effectiveTotalPrice: number;
  submitting: boolean;
  loadingRooms: boolean;
  onSubmit: (e: FormEvent) => Promise<void> | void;
}

export const ReservaSubmitSummaryCard = memo(function ReservaSubmitSummaryCard({
  selectedStateObj,
  selectedRoom,
  selectedPerson,
  checkInDate,
  checkOutDate,
  nights,
  numberOfGuests,
  effectiveTotalPrice,
  submitting,
  loadingRooms,
  onSubmit,
}: ReservaSubmitSummaryCardProps) {
  return (
    <div className="sticky top-6 space-y-4 lg:col-span-4">
      <div className="border-line bg-panel space-y-5 rounded-3xl border p-6 shadow-sm">
        <div className="border-line/60 flex items-center justify-between border-b pb-3">
          <h3 className="text-ink text-sm font-bold tracking-wider uppercase">
            Resumen de Estadía
          </h3>
          {selectedStateObj && (
            <ReservaStateBadge
              label={selectedStateObj.label}
              status={selectedStateObj.value}
              size="sm"
            />
          )}
        </div>

        <div className="space-y-3 text-xs">
          {selectedRoom && (
            <div className="flex items-start justify-between">
              <span className="text-ink-muted">Habitación:</span>
              <strong className="text-ink max-w-[180px] truncate text-right">
                {selectedRoom.number} - {selectedRoom.floor}
              </strong>
            </div>
          )}

          <div className="flex items-start justify-between">
            <span className="text-ink-muted">Huésped:</span>
            <strong className="text-ink max-w-[180px] truncate text-right">
              {selectedPerson ? selectedPerson.name : 'Sin seleccionar'}
            </strong>
          </div>

          <div className="flex items-start justify-between">
            <span className="text-ink-muted">Entrada / Salida:</span>
            <span className="text-ink text-right font-semibold">
              {checkInDate} <br />
              <span className="text-ink-muted text-[11px]">
                hasta {checkOutDate}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Noches:</span>
            <strong className="text-ink">
              {nights} {nights === 1 ? 'noche' : 'noches'}
            </strong>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Aforo:</span>
            <strong className="text-ink">{numberOfGuests} personas</strong>
          </div>

          {selectedRoom && (
            <div className="border-line/50 flex items-center justify-between border-t pt-2 text-[11px]">
              <span className="text-ink-muted">Tarifa por noche:</span>
              <span className="text-ink">
                {formatPrecioCOP(selectedRoom.price)}
              </span>
            </div>
          )}

          <div className="border-line/70 flex items-baseline justify-between border-t pt-3">
            <span className="text-ink text-sm font-bold">Total a pagar:</span>
            <span className="text-primary text-xl font-black">
              {formatPrecioCOP(effectiveTotalPrice)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onSubmit}
          disabled={submitting || loadingRooms}
          className="bg-primary hover:bg-primary/90 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-xs font-bold text-white shadow-md transition-all active:scale-[0.98] disabled:opacity-50"
        >
          {submitting ? (
            <>
              <Loader size={16} visible={true} className="text-white" />
              <span>Confirmando y asegurando reserva…</span>
            </>
          ) : (
            <>
              <FontAwesomeIcon icon={faCheck} className="size-4" />
              <span>Confirmar y asegurar reserva</span>
            </>
          )}
        </button>

        <p className="text-ink-muted text-center text-[11px] leading-tight">
          Tus datos están protegidos. La reserva se confirmará inmediatamente en
          el sistema.
        </p>
      </div>
    </div>
  );
});
