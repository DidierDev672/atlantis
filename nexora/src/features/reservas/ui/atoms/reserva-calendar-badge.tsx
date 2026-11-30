import { memo, useMemo, useState } from 'react';
import { AnimatePresence, motion, type Variants } from 'motion/react';

/** Variantes de Framer Motion para el cruce vertical (hoja arrancada del calendario) */
const tearSheetVariants: Variants = {
  initial: (direction: number) => ({
    y: direction > 0 ? 18 : -18,
    opacity: 0,
    rotate: direction > 0 ? 8 : -8,
    scale: 0.9,
  }),
  animate: {
    y: 0,
    opacity: 1,
    rotate: 0,
    scale: 1,
    transition: {
      type: 'spring',
      stiffness: 420,
      damping: 24,
      mass: 0.55,
    },
  },
  exit: (direction: number) => ({
    y: direction > 0 ? -18 : 18,
    opacity: 0,
    rotate: direction > 0 ? -12 : 12,
    scale: 0.85,
    transition: {
      duration: 0.2,
      ease: [0.32, 0, 0.67, 0],
    },
  }),
};

export interface ReservaCalendarBadgeProps {
  enableAnimations: boolean;
}

export const ReservaCalendarBadge = memo(function ReservaCalendarBadge({
  enableAnimations,
}: ReservaCalendarBadgeProps) {
  const [isHovered, setIsHovered] = useState(false);
  const todayDate = useMemo(() => new Date(), []);
  const todayDay = todayDate.getDate();
  const nextDay = todayDay < 31 ? todayDay + 1 : 1;
  const monthAbbr = useMemo(
    () =>
      todayDate
        .toLocaleDateString('es-ES', { month: 'short' })
        .replace('.', '')
        .toUpperCase(),
    [todayDate]
  );

  const displayDay = enableAnimations && isHovered ? nextDay : todayDay;

  return (
    <motion.div
      onHoverStart={() => enableAnimations && setIsHovered(true)}
      onHoverEnd={() => enableAnimations && setIsHovered(false)}
      whileHover={enableAnimations ? { scale: 1.06, y: -1 } : undefined}
      whileTap={enableAnimations ? { scale: 0.96 } : undefined}
      className="relative flex size-10 shrink-0 cursor-pointer flex-col overflow-hidden rounded-xl border border-primary/25 bg-panel shadow-xs transition-shadow hover:shadow-md select-none group"
      title={`Fecha actual: ${todayDay} de ${monthAbbr}. Pasa el cursor para arrancar la hoja del día.`}
      aria-label={`Calendario: día ${displayDay} de ${monthAbbr}`}
    >
      {/* Anillos superiores del calendario */}
      <span
        aria-hidden="true"
        className="absolute -top-0.5 left-2 h-1.5 w-1 rounded-full bg-primary/40 border border-panel z-10"
      />
      <span
        aria-hidden="true"
        className="absolute -top-0.5 right-2 h-1.5 w-1 rounded-full bg-primary/40 border border-panel z-10"
      />

      {/* Cabecera del mes */}
      <div className="bg-primary flex h-3.5 w-full items-center justify-center px-1 text-[8px] font-black uppercase tracking-wider text-white">
        <span>{monthAbbr}</span>
      </div>

      {/* Línea de corte / picado de papel */}
      <div className="w-full border-t border-dashed border-primary/20" />

      {/* Hoja del día con efecto de cruce vertical (hoja arrancada) */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-panel">
        {enableAnimations ? (
          <AnimatePresence
            mode="popLayout"
            initial={false}
            custom={isHovered ? 1 : -1}
          >
            <motion.span
              key={isHovered ? 'calendar-next' : 'calendar-today'}
              custom={isHovered ? 1 : -1}
              variants={tearSheetVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="font-black text-xs text-primary leading-none"
            >
              {displayDay}
            </motion.span>
          </AnimatePresence>
        ) : (
          <span className="font-black text-xs text-primary leading-none">
            {todayDay}
          </span>
        )}

        {/* Pliegue de esquina de papel inferior derecha */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 size-1.5 rounded-tl-[2px] bg-primary/10 border-l border-t border-primary/20 transition-transform group-hover:scale-125"
        />
      </div>
    </motion.div>
  );
});
