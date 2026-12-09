import { memo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faUser,
  faCalendarDays,
  faUsers,
  faCircleDot,
  faDollarSign,
  faEye,
} from '@fortawesome/free-solid-svg-icons';
import { motion } from 'motion/react';
import {
  staggerContainer,
  staggerItem,
} from '../../../../design-tokens/motion';
import type { ReservaViewItem } from '../../domain/reserva-list-types';
import {
  isReservaCanceled,
  isReservaFinalizada,
} from '../../domain/reserva-state-evaluator';
import { ReservaStateBadge } from '../atoms/reserva-state-badge';
import { ReservaTerminalBadge } from '../atoms/reserva-terminal-badge';
import { ReservaCardItem } from './reserva-card-item';

const AGENT_GUEST_PALETTE = [
  {
    token: 'primary',
    bg: 'bg-primary/15',
    text: 'text-primary',
    border: 'border-primary/30',
  },
  {
    token: 'secondary',
    bg: 'bg-secondary/20',
    text: 'text-secondary',
    border: 'border-secondary/35',
  },
  {
    token: 'neutral',
    bg: 'bg-neutral/15',
    text: 'text-neutral',
    border: 'border-neutral/30',
  },
  {
    token: 'surface',
    bg: 'bg-surface/80',
    text: 'text-ink',
    border: 'border-surface',
  },
] as const;

interface ReservasTablaViewProps {
  items: ReservaViewItem[];
  onSelect?: (id: string) => void;
  onSelectHuesped?: (personId: string) => void;
}

export const ReservasTablaView = memo(function ReservasTablaView({
  items,
  onSelect,
  onSelectHuesped,
}: ReservasTablaViewProps) {
  return (
    <>
      {/* Visualización adaptable en tarjetas para dispositivos móviles */}
      <div className="grid grid-cols-1 gap-4 md:hidden">
        {items.map((item) => (
          <ReservaCardItem
            key={`responsive-card-${item.id}`}
            item={item}
            onSelect={onSelect}
            onSelectHuesped={onSelectHuesped}
          />
        ))}
      </div>

      {/* Visualización en tabla para pantallas medianas y de escritorio */}
      <div className="border-line bg-panel hidden overflow-hidden rounded-2xl border shadow-xs md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-line bg-surface/40 text-ink-muted border-b text-xs font-semibold tracking-wider uppercase">
              <tr>
                <th scope="col" className="px-5 py-3.5">
                  <span className="flex items-center gap-1.5">
                    <FontAwesomeIcon
                      icon={faUser}
                      className="text-neutral size-3"
                    />
                    <span>Huésped</span>
                  </span>
                </th>
                <th scope="col" className="px-5 py-3.5">
                  <span className="flex items-center gap-1.5">
                    <FontAwesomeIcon
                      icon={faCalendarDays}
                      className="text-neutral size-3"
                    />
                    <span>Entrada</span>
                  </span>
                </th>
                <th scope="col" className="px-5 py-3.5">
                  <span className="flex items-center gap-1.5">
                    <FontAwesomeIcon
                      icon={faCalendarDays}
                      className="text-neutral size-3"
                    />
                    <span>Salida</span>
                  </span>
                </th>
                <th scope="col" className="px-5 py-3.5 text-center">
                  <span className="inline-flex items-center gap-1.5">
                    <FontAwesomeIcon
                      icon={faUsers}
                      className="text-neutral size-3"
                    />
                    <span>Huéspedes</span>
                  </span>
                </th>
                <th scope="col" className="px-5 py-3.5">
                  <span className="flex items-center gap-1.5">
                    <FontAwesomeIcon
                      icon={faCircleDot}
                      className="text-neutral size-3"
                    />
                    <span>Estado</span>
                  </span>
                </th>
                <th scope="col" className="px-5 py-3.5 text-right">
                  <span className="inline-flex items-center justify-end gap-1.5">
                    <FontAwesomeIcon
                      icon={faDollarSign}
                      className="text-neutral size-3"
                    />
                    <span>Precio Total</span>
                  </span>
                </th>
                <th scope="col" className="w-14 px-5 py-3.5 text-center">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <motion.tbody
              variants={staggerContainer}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.05 }}
              className="divide-line/60 divide-y"
            >
              {items.map((item) => (
                <motion.tr
                  key={item.id}
                  variants={staggerItem}
                  initial="hidden"
                  animate="visible"
                  className="hover:bg-canvas/50 transition-colors [contain:layout_paint]"
                >
                  {/* Huésped */}
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const targetId = item.personId || item.personIds?.[0];
                          if (targetId && onSelectHuesped) {
                            onSelectHuesped(targetId);
                          }
                        }}
                        title="Ver información del huésped"
                        aria-label={`Ver información del huésped: ${item.personDisplayName}`}
                        className="bg-primary/15 text-primary border-primary/25 hover:bg-primary focus-visible:outline-primary grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg border text-[10px] font-bold shadow-2xs transition-all select-none hover:scale-105 hover:text-white focus-visible:outline-2 active:scale-95"
                      >
                        {item.personDisplayName
                          .split(' ')
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((w) => w[0]?.toUpperCase())
                          .join('') || 'HT'}
                      </button>
                      <span className="text-ink truncate font-medium">
                        {item.personDisplayName}
                      </span>
                    </div>
                  </td>

                  {/* Entrada */}
                  <td className="text-ink px-5 py-4 text-xs whitespace-nowrap">
                    {item.checkInFormatted}
                  </td>

                  {/* Salida */}
                  <td className="text-ink px-5 py-4 text-xs whitespace-nowrap">
                    <div>
                      <span>{item.checkOutFormatted}</span>
                      <span className="text-primary block text-[11px] font-medium">
                        ({item.nights} {item.nights === 1 ? 'noche' : 'noches'})
                      </span>
                    </div>
                  </td>

                  {/* Huéspedes */}
                  <td className="px-5 py-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <div className="flex items-center justify-center -space-x-1.5 overflow-hidden">
                        {(item.guests && item.guests.length > 0
                          ? item.guests
                          : [
                              {
                                id: item.personId,
                                name: item.personDisplayName,
                                initials:
                                  item.personDisplayName
                                    .split(' ')
                                    .filter(Boolean)
                                    .slice(0, 2)
                                    .map((w) => w[0]?.toUpperCase())
                                    .join('') || 'HT',
                              },
                            ]
                        )
                          .slice(0, 3)
                          .map((g, idx) => {
                            const pal =
                              AGENT_GUEST_PALETTE[
                                idx % AGENT_GUEST_PALETTE.length
                              ];
                            const targetId =
                              g.id || (idx === 0 ? item.personId : undefined);
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (targetId && onSelectHuesped) {
                                    onSelectHuesped(targetId);
                                  }
                                }}
                                title={`Ver información de ${g.name}`}
                                aria-label={`Ver información de ${g.name}`}
                                className={`ring-panel flex size-6 shrink-0 items-center justify-center rounded-full border text-[9px] font-bold shadow-2xs ring-2 select-none ${pal.bg} ${pal.text} ${pal.border} focus-visible:outline-primary cursor-pointer transition-transform hover:scale-110 focus-visible:outline-2 active:scale-95`}
                              >
                                {g.initials}
                              </button>
                            );
                          })}
                        {item.numberOfGuests > 3 && (
                          <span
                            className="bg-surface text-secondary border-surface/80 ring-panel flex size-6 shrink-0 items-center justify-center rounded-full border text-[9px] font-bold shadow-2xs ring-2 select-none"
                            title={`+${item.numberOfGuests - 3} huéspedes adicionales`}
                          >
                            +{item.numberOfGuests - 3}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Estado */}
                  <td className="px-5 py-4 whitespace-nowrap">
                    <div className="space-y-1">
                      {isReservaCanceled(item) || isReservaFinalizada(item) ? (
                        <ReservaTerminalBadge state={item} />
                      ) : (
                        <ReservaStateBadge
                          label={item.stateLabel}
                          tone={item.stateTone}
                          status={item.state}
                        />
                      )}
                      {!isReservaCanceled(item) &&
                        !isReservaFinalizada(item) &&
                        item.receptionStatus?.isRecepcionadaConHabitacion && (
                          <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            Recepcionada · {item.roomDisplayName}
                          </p>
                        )}
                      {item.timeline && !item.timeline.isTerminal && (
                        <p className="text-ink-muted text-[11px]">
                          {item.timeline.remainingLabel}
                        </p>
                      )}
                    </div>
                  </td>

                  {/* Precio */}
                  <td className="text-primary px-5 py-4 text-right font-bold whitespace-nowrap">
                    {item.totalPriceFormatted}
                  </td>

                  {/* Acción de visualización de detalle */}
                  <td className="px-5 py-4 text-center whitespace-nowrap">
                    {onSelect && (
                      <button
                        type="button"
                        onClick={() => onSelect(item.id)}
                        aria-label="Visualizar detalle de la reserva"
                        title="Visualizar detalle"
                        className="border-line bg-surface/60 text-ink-muted hover:border-primary/40 hover:bg-primary inline-flex size-8 items-center justify-center rounded-xl border transition-all hover:text-white active:scale-95"
                      >
                        <FontAwesomeIcon icon={faEye} className="size-3.5" />
                      </button>
                    )}
                  </td>
                </motion.tr>
              ))}
            </motion.tbody>
          </table>
        </div>
      </div>
    </>
  );
});
