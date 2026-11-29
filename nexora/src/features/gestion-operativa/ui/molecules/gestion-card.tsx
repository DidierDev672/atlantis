import { memo } from 'react'
import { motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronRight, type IconDefinition } from '@fortawesome/free-solid-svg-icons'
import { staggerItem } from '../../../../design-tokens/motion'

export interface GestionCardMetric {
  label: string
  value: string | number
}

export interface GestionCardProps {
  title: string
  badgeText: string
  icon: IconDefinition
  accentClass: string
  metrics: ReadonlyArray<GestionCardMetric>
  onAction: () => void
}

/**
 * Molécula: Card interactiva del panel de Gestión Operativa y Talento.
 * Toda la tarjeta actúa como disparador accesible (`button`) con micro-interacciones.
 */
export const GestionCard = memo(function GestionCard({
  title,
  badgeText,
  icon,
  accentClass,
  metrics,
  onAction,
}: GestionCardProps) {
  const gridColsClass =
    metrics.length === 1
      ? 'grid-cols-1'
      : metrics.length === 2 || metrics.length === 4
        ? 'grid-cols-2'
        : 'grid-cols-3'

  return (
    <motion.button
      type="button"
      onClick={onAction}
      variants={staggerItem}
      whileHover={{
        y: -4,
        scale: 1.012,
        transition: { type: 'spring', stiffness: 400, damping: 26 },
      }}
      whileTap={{
        scale: 0.985,
        transition: { type: 'spring', stiffness: 400, damping: 26 },
      }}
      aria-label={title}
      className="group border-line bg-panel hover:border-primary/45 focus-visible:ring-primary flex h-full w-full cursor-pointer flex-col justify-between rounded-2xl border p-5 text-left shadow-xs transition-colors hover:shadow-md focus:outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 sm:p-6"
    >
      <div className="w-full">
        <div className="flex items-start justify-between gap-3">
          <span
            className={`grid size-12 shrink-0 place-items-center rounded-xl transition-transform group-hover:scale-105 ${accentClass}`}
          >
            <FontAwesomeIcon icon={icon} className="size-5" aria-hidden="true" />
          </span>

          <div className="flex items-center gap-2">
            <span className="border-line bg-canvas text-ink-muted group-hover:border-primary/25 group-hover:text-primary inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors">
              {badgeText}
            </span>
            <span
              aria-hidden="true"
              className="bg-canvas text-ink-muted group-hover:bg-primary group-hover:text-cream grid size-7 place-items-center rounded-full transition-colors"
            >
              <FontAwesomeIcon
                icon={faChevronRight}
                className="size-3 transition-transform group-hover:translate-x-0.5"
              />
            </span>
          </div>
        </div>

        <div className="mt-4">
          <span className="text-ink group-hover:text-primary block text-lg font-bold tracking-tight transition-colors">
            {title}
          </span>
        </div>
      </div>

      {metrics.length > 0 && (
        <div className={`mt-5 grid w-full gap-2 ${gridColsClass}`}>
          {metrics.map((metric) => (
            <div
              key={metric.label}
              className="border-line/70 bg-canvas/70 group-hover:border-primary/20 rounded-xl border px-2.5 py-2 text-center transition-colors"
            >
              <span className="text-ink-muted block truncate text-[11px] font-medium">
                {metric.label}
              </span>
              <span className="text-ink mt-0.5 block text-base font-bold">
                {metric.value}
              </span>
            </div>
          ))}
        </div>
      )}
    </motion.button>
  )
})
