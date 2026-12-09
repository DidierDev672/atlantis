import { memo } from 'react'
import { Textarea } from '../../../../shared/ui/Textarea'
import { DESCRIPCION_PRESETS_BY_TIPO } from '../../domain/proceso-descripcion-presets'
import type { TipoProceso } from '../../domain/proceso-operativo'

export interface ProcesoDescripcionFieldProps {
  tipo: TipoProceso
  value: string
  placeholder: string
  error?: string
  onChange: (value: string) => void
}

/**
 * Molécula: Campo "Descripción y pasos del proceso" con 3 plantillas rápidas
 * por tipo de proceso para acelerar la redacción en recepción.
 */
export const ProcesoDescripcionField = memo(function ProcesoDescripcionField({
  tipo,
  value,
  placeholder,
  error,
  onChange,
}: ProcesoDescripcionFieldProps) {
  const presets = DESCRIPCION_PRESETS_BY_TIPO[tipo]

  return (
    <div className="space-y-2">
      <div className="space-y-1.5">
        <span className="text-ink-muted block text-[11px] font-medium">
          Opciones predeterminadas para redactar rápido:
        </span>
        <div
          role="group"
          aria-label="Opciones predeterminadas de descripción"
          className="flex flex-wrap gap-2"
        >
          {presets.map((preset) => {
            const isSelected = value.trim() === preset.text
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onChange(preset.text)}
                className={`focus-visible:ring-primary/40 min-h-9 cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition focus-visible:ring-2 focus-visible:outline-none ${
                  isSelected
                    ? 'border-primary bg-primary/12 text-primary'
                    : 'border-line bg-panel text-ink-muted hover:border-primary/45 hover:text-ink'
                }`}
              >
                {preset.label}
              </button>
            )
          })}
        </div>
      </div>

      <Textarea
        label="Descripción y pasos del proceso"
        placeholder={placeholder}
        rows={4}
        maxLength={400}
        showCount
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error}
      />
    </div>
  )
})
