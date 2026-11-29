import { memo } from 'react'
import { Input } from '../../../../shared/ui/Input'
import {
  MODALIDAD_MANTENIMIENTO_OPTIONS,
  PRIORIDAD_BASICA_OPTIONS,
  SUBTIPO_SECTION_CONFIG,
  type ModalidadMantenimiento,
  type PrioridadProceso,
  type ProcesoValidationErrors,
} from '../../domain/proceso-operativo'
import { BadgePill } from '../atoms/badge-pill'

export interface MantenimientoFieldsSectionProps {
  subtipo: string
  onSubtipoChange: (value: string) => void
  modalidad: ModalidadMantenimiento
  onModalidadChange: (value: ModalidadMantenimiento) => void
  requiereBloqueo: boolean
  onRequiereBloqueoChange: (checked: boolean) => void
  costoEstimado: string
  onCostoEstimadoChange: (value: string) => void
  prioridad: PrioridadProceso
  onPrioridadChange: (value: PrioridadProceso) => void
  errors: ProcesoValidationErrors
  onClearError: (field: keyof ProcesoValidationErrors) => void
}

export const MantenimientoFieldsSection = memo(function MantenimientoFieldsSection({
  subtipo,
  onSubtipoChange,
  modalidad,
  onModalidadChange,
  requiereBloqueo,
  onRequiereBloqueoChange,
  costoEstimado,
  onCostoEstimadoChange,
  prioridad,
  onPrioridadChange,
  errors,
  onClearError,
}: MantenimientoFieldsSectionProps) {
  const config = SUBTIPO_SECTION_CONFIG.mantenimiento

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="space-y-2">
        <legend className="text-ink text-xs font-semibold">{config.label}</legend>
        <div role="group" aria-label={config.label} className="flex flex-wrap gap-2">
          {config.options.map((option) => (
            <BadgePill
              key={option.value}
              label={option.label}
              active={subtipo === option.value}
              onClick={() => onSubtipoChange(option.value)}
            />
          ))}
        </div>
      </fieldset>

      <section
        aria-label="Opciones de mantenimiento"
        className="border-line/70 bg-canvas/40 flex flex-col gap-4 rounded-2xl border p-4"
      >
        <fieldset className="space-y-2">
          <legend className="text-ink text-xs font-semibold">
            Tipo de mantenimiento
          </legend>
          <div className="flex flex-wrap gap-2">
            {MODALIDAD_MANTENIMIENTO_OPTIONS.map((opt) => (
              <BadgePill
                key={opt.value}
                label={opt.label}
                active={modalidad === opt.value}
                onClick={() => onModalidadChange(opt.value)}
              />
            ))}
          </div>
        </fieldset>

        <label className="border-line bg-panel flex min-h-10 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5">
          <input
            type="checkbox"
            checked={requiereBloqueo}
            onChange={(e) => onRequiereBloqueoChange(e.target.checked)}
            className="accent-primary size-4 rounded"
          />
          <span className="text-ink text-xs font-medium">
            Bloquear la habitación mientras se repara
          </span>
        </label>

        <Input
          label="Costo estimado (COP)"
          type="number"
          min={0}
          placeholder="Ej. 85000"
          value={costoEstimado}
          onChange={(e) => {
            onCostoEstimadoChange(e.target.value)
            onClearError('costoEstimado')
          }}
          error={errors.costoEstimado}
          hint="Referencia financiera para insumos o servicio técnico."
        />

        <fieldset className="space-y-2">
          <legend className="text-ink text-xs font-semibold">Prioridad</legend>
          <div className="flex flex-wrap gap-2">
            {PRIORIDAD_BASICA_OPTIONS.map((opt) => (
              <BadgePill
                key={opt.value}
                label={opt.label}
                active={prioridad === opt.value}
                onClick={() => onPrioridadChange(opt.value)}
              />
            ))}
          </div>
        </fieldset>
      </section>
    </div>
  )
})
