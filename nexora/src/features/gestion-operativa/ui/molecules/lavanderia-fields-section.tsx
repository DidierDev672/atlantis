import { memo } from 'react'
import { Input } from '../../../../shared/ui/Input'
import { RecursosDropdown } from '../../../recursos/ui/molecules/recursos-dropdown'
import {
  ETAPA_LAVANDERIA_OPTIONS,
  ORIGEN_LAVANDERIA_OPTIONS,
  PRIORIDAD_BASICA_OPTIONS,
  SUBTIPO_SECTION_CONFIG,
  type LavanderiaInput,
  type OrigenLavanderia,
  type PrioridadProceso,
  type ProcesoValidationErrors,
} from '../../domain/proceso-operativo'
import { BadgePill } from '../atoms/badge-pill'

export interface LavanderiaFieldsSectionProps {
  subtipo: string
  onSubtipoChange: (value: string) => void
  lavanderiaDetalle: LavanderiaInput
  onLavanderiaDetalleChange: (next: LavanderiaInput) => void
  prioridad: PrioridadProceso
  onPrioridadChange: (value: PrioridadProceso) => void
  errors: ProcesoValidationErrors
  onClearError: (field: keyof ProcesoValidationErrors) => void
}

export const LavanderiaFieldsSection = memo(function LavanderiaFieldsSection({
  subtipo,
  onSubtipoChange,
  lavanderiaDetalle,
  onLavanderiaDetalleChange,
  prioridad,
  onPrioridadChange,
  errors,
  onClearError,
}: LavanderiaFieldsSectionProps) {
  const config = SUBTIPO_SECTION_CONFIG.lavanderia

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
        aria-label="Opciones de lavandería"
        className="border-line/70 bg-canvas/40 flex flex-col gap-4 rounded-2xl border p-4"
      >
        <Input
          label="Cantidad"
          type="number"
          min={1}
          step={1}
          placeholder="Ej. 12"
          value={lavanderiaDetalle.cantidad}
          onChange={(e) => {
            onLavanderiaDetalleChange({
              ...lavanderiaDetalle,
              cantidad: e.target.value,
            })
            onClearError('cantidadLavanderia')
          }}
          error={errors.cantidadLavanderia}
        />

        <fieldset className="space-y-2">
          <legend className="text-ink text-xs font-semibold">Etapas</legend>
          <div className="flex flex-wrap gap-2">
            {ETAPA_LAVANDERIA_OPTIONS.map((opt) => (
              <BadgePill
                key={opt.value}
                label={opt.label}
                active={lavanderiaDetalle.etapa === opt.value}
                onClick={() =>
                  onLavanderiaDetalleChange({ ...lavanderiaDetalle, etapa: opt.value })
                }
              />
            ))}
          </div>
        </fieldset>

        <RecursosDropdown
          label="Origen"
          placeholder="Selecciona el origen…"
          options={ORIGEN_LAVANDERIA_OPTIONS}
          value={lavanderiaDetalle.origen}
          onChange={(val) =>
            onLavanderiaDetalleChange({
              ...lavanderiaDetalle,
              origen: val as OrigenLavanderia,
            })
          }
          searchable={false}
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
