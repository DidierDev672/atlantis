import { memo } from 'react';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUsers } from '@fortawesome/free-solid-svg-icons';
import { Input } from '../../../../shared/ui/Input';
import {
  RecursosDropdown,
  type DropdownOption,
} from '../../../recursos/ui/molecules/recursos-dropdown';
import type { ESTADOS_RESERVA, RoomOption } from '../../domain/reserva-form-config';

/** Variantes de Framer Motion para el número que se desliza según la dirección */
const slidingGuestNumberVariants: Variants = {
  initial: (direction: number) => ({
    y: direction > 0 ? 20 : -20,
    opacity: 0,
    scale: 0.85,
  }),
  animate: {
    y: 0,
    opacity: 1,
    scale: 1,
    transition: {
      type: 'spring',
      stiffness: 450,
      damping: 25,
      mass: 0.5,
    },
  },
  exit: (direction: number) => ({
    y: direction > 0 ? -20 : 20,
    opacity: 0,
    scale: 0.85,
    transition: {
      duration: 0.18,
      ease: [0.32, 0, 0.67, 0],
    },
  }),
};

export interface ReservaGuestsStateRowProps {
  numberOfGuests: number;
  guestDirection: number;
  selectedRoom?: RoomOption;
  companionsCount: number;
  submitting: boolean;
  guestsError?: string;
  estadoDropdownOptions: DropdownOption[];
  stateValue: string;
  selectedStateObj?: (typeof ESTADOS_RESERVA)[number];
  enableAnimations: boolean;
  onGuestsChange: (nextVal: number) => void;
  onOpenAcompanantesModal: () => void;
  onStateChange: (val: string) => void;
}

export const ReservaGuestsStateRow = memo(function ReservaGuestsStateRow({
  numberOfGuests,
  guestDirection,
  selectedRoom,
  companionsCount,
  submitting,
  guestsError,
  estadoDropdownOptions,
  stateValue,
  selectedStateObj,
  enableAnimations,
  onGuestsChange,
  onOpenAcompanantesModal,
  onStateChange,
}: ReservaGuestsStateRowProps) {
  return (
    <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-2">
      <div>
        <div className="flex items-end gap-2">
          <motion.button
            whileHover={enableAnimations ? { scale: 1.05 } : undefined}
            whileTap={enableAnimations ? { scale: 0.95 } : undefined}
            type="button"
            onClick={() => onGuestsChange(Math.max(1, numberOfGuests - 1))}
            disabled={numberOfGuests <= 1 || submitting}
            aria-label="Disminuir huéspedes"
            className="border-line bg-canvas text-ink hover:bg-panel grid size-[42px] shrink-0 cursor-pointer place-items-center rounded-xl border transition disabled:opacity-40 mb-[1px]"
          >
            <span className="text-base font-bold">−</span>
          </motion.button>

          <div className="relative flex-1">
            <Input
              id="number-of-guests"
              label="Número de huéspedes"
              type="number"
              min={1}
              max={selectedRoom ? selectedRoom.capacity : 10}
              value={numberOfGuests}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (!Number.isNaN(val)) {
                  onGuestsChange(val);
                }
              }}
              disabled={submitting}
              required
              error={guestsError}
              className="[&_input]:text-center [&_input]:font-bold [&_input]:text-xs [&_input]:text-transparent select-none"
            />

            {/* Número animado direccional */}
            <div className="pointer-events-none absolute inset-x-0 top-[26px] flex h-[42px] items-center justify-center overflow-hidden">
              {enableAnimations ? (
                <AnimatePresence mode="popLayout" initial={false} custom={guestDirection}>
                  <motion.span
                    key={numberOfGuests}
                    custom={guestDirection}
                    variants={slidingGuestNumberVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="font-bold text-xs text-ink select-none"
                  >
                    {numberOfGuests}
                  </motion.span>
                </AnimatePresence>
              ) : (
                <span className="font-bold text-xs text-ink select-none">
                  {numberOfGuests}
                </span>
              )}
            </div>
          </div>

          <motion.button
            whileHover={enableAnimations ? { scale: 1.05 } : undefined}
            whileTap={enableAnimations ? { scale: 0.95 } : undefined}
            type="button"
            onClick={() => onGuestsChange(numberOfGuests + 1)}
            disabled={
              (selectedRoom && numberOfGuests >= selectedRoom.capacity) || submitting
            }
            aria-label="Aumentar huéspedes"
            className="border-line bg-canvas text-ink hover:bg-panel grid size-[42px] shrink-0 cursor-pointer place-items-center rounded-xl border transition disabled:opacity-40 mb-[1px]"
          >
            <span className="text-base font-bold">+</span>
          </motion.button>
        </div>

        {/* Botón para abrir/gestionar acompañantes si superamos 1 huésped */}
        {numberOfGuests > 1 && (
          <button
            type="button"
            onClick={onOpenAcompanantesModal}
            className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary/20 active:scale-[0.99] cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <FontAwesomeIcon icon={faUsers} className="size-3.5 shrink-0" />
              <span className="truncate">
                Acompañantes: {companionsCount} de {numberOfGuests - 1} registrados
              </span>
            </div>
            <span className="shrink-0 rounded-lg bg-primary px-2 py-0.5 text-[10px] font-bold text-white">
              {companionsCount >= numberOfGuests - 1 ? 'Gestionar' : 'Registrar'}
            </span>
          </button>
        )}

        {selectedRoom && (
          <p className="text-ink-muted mt-1 text-[11px]">
            Habitación {selectedRoom.number} (Piso {selectedRoom.floor}): Capacidad sugerida hasta{' '}
            {selectedRoom.capacity} personas.
          </p>
        )}
      </div>

      {/* Estado de la reserva */}
      <div>
        <RecursosDropdown
          id="select-estado"
          label="Estado de la reserva"
          options={estadoDropdownOptions}
          value={stateValue}
          onChange={onStateChange}
          disabled={submitting}
          required
        />

        {selectedStateObj && (
          <div className="mt-2 flex items-center gap-1.5">
            <span
              className={`size-2 rounded-full ${selectedStateObj.dotColor}`}
              aria-hidden="true"
            />
            <span className="text-neutral text-[11px] font-medium">
              Estado seleccionado:{' '}
              <strong className="text-ink">{selectedStateObj.label}</strong>
            </span>
          </div>
        )}
      </div>
    </div>
  );
});
