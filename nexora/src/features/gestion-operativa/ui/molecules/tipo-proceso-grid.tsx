import { memo } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  TIPO_PROCESO_OPTIONS,
  type TipoProceso,
} from '../../domain/proceso-operativo'
import { TIPO_BADGE_META } from '../lib/tipo-proceso-meta'

export interface TipoProcesoGridProps {
  value: TipoProceso
  onChange: (tipo: TipoProceso) => void
  error?: string
}

/**
 * Molécula: Línea horizontal de badges con scroll horizontal para seleccionar el tipo de proceso.
 */
export const TipoProcesoGrid = memo(function TipoProcesoGrid({
  value,
  onChange,
  error,
}: TipoProcesoGridProps) {
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-ink text-xs font-semibold">
        Tipo de proceso <span className="text-danger">*</span>
      </legend>

      <div
        tabIndex={0}
        role="group"
        aria-label="Selector de tipos de proceso"
        className="border-line/70 bg-canvas/40 w-full overflow-x-auto overscroll-x-contain rounded-2xl border p-2.5 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
      >
        <div className="grid grid-flow-col auto-cols-max items-center gap-2">
          {TIPO_PROCESO_OPTIONS.map((option) => {
            const active = value === option.value
            const meta = TIPO_BADGE_META[option.value]
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(option.value)}
                className={`flex min-h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                  active ? meta.activeClass : meta.idleClass
                }`}
              >
                <FontAwesomeIcon
                  icon={meta.icon}
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{option.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {error && <p className="text-danger text-xs font-medium">{error}</p>}
    </fieldset>
  )
})
