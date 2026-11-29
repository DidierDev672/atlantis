import { memo } from 'react'
import { Input } from '../../../../shared/ui/Input'
import { RecursosDropdown } from '../../../recursos/ui/molecules/recursos-dropdown'
import {
  CAUSA_PROBABLE_DANO_OPTIONS,
  ELEMENTO_DANO_HABITACION_OPTIONS,
  PRIORIDAD_BASICA_OPTIONS,
  SUBTIPO_SECTION_CONFIG,
  type CausaProbableDano,
  type DanoHabitacionesInput,
  type ElementoDanoHabitacion,
  type PrioridadProceso,
  type ProcesoValidationErrors,
} from '../../domain/proceso-operativo'
import { BadgePill } from '../atoms/badge-pill'

export interface DanoHabitacionesFieldsSectionProps {
  subtipo: string
  onSubtipoChange: (value: string) => void
  danoHabitaciones: DanoHabitacionesInput
  onDanoHabitacionesChange: (next: DanoHabitacionesInput) => void
  costoEstimado: string
  onCostoEstimadoChange: (value: string) => void
  prioridad: PrioridadProceso
  onPrioridadChange: (value: PrioridadProceso) => void
  errors: ProcesoValidationErrors
  onClearError: (field: keyof ProcesoValidationErrors) => void
}

export const DanoHabitacionesFieldsSection = memo(
  function DanoHabitacionesFieldsSection({
    subtipo,
    onSubtipoChange,
    danoHabitaciones,
    onDanoHabitacionesChange,
    costoEstimado,
    onCostoEstimadoChange,
    prioridad,
    onPrioridadChange,
    errors,
    onClearError,
  }: DanoHabitacionesFieldsSectionProps) {
    const gravedadConfig = SUBTIPO_SECTION_CONFIG.dano_habitaciones

    return (
      <section
        aria-label="Opciones de daño en habitaciones"
        className="border-line/70 bg-canvas/40 flex flex-col gap-4 rounded-2xl border p-4"
      >
        <RecursosDropdown
          label="Elemento afectado"
          placeholder="Selecciona el elemento…"
          options={ELEMENTO_DANO_HABITACION_OPTIONS}
          value={danoHabitaciones.elemento}
          onChange={(val) =>
            onDanoHabitacionesChange({
              ...danoHabitaciones,
              elemento: val as ElementoDanoHabitacion,
            })
          }
          searchable={false}
        />

        <fieldset className="space-y-2">
          <legend className="text-ink text-xs font-semibold">
            {gravedadConfig.label}
          </legend>
          <div
            role="group"
            aria-label={gravedadConfig.label}
            className="flex flex-wrap gap-2"
          >
            {gravedadConfig.options.map((option) => (
              <BadgePill
                key={option.value}
                label={option.label}
                active={subtipo === option.value}
                onClick={() => onSubtipoChange(option.value)}
              />
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-ink text-xs font-semibold">
            Causa probable
          </legend>
          <div className="flex flex-wrap gap-2">
            {CAUSA_PROBABLE_DANO_OPTIONS.map((opt) => (
              <BadgePill
                key={opt.value}
                label={opt.label}
                active={danoHabitaciones.causaProbable === opt.value}
                onClick={() =>
                  onDanoHabitacionesChange({
                    ...danoHabitaciones,
                    causaProbable: opt.value as CausaProbableDano,
                  })
                }
              />
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-ink text-xs font-semibold">
            ¿Crear orden de mantenimiento?
          </legend>
          <div className="grid grid-cols-2 gap-2.5">
            <label
              className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                danoHabitaciones.crearOrdenMantenimiento === true
                  ? 'border-primary/45 bg-primary/10 text-ink'
                  : 'border-line bg-panel text-ink-muted hover:border-primary/30 hover:text-ink'
              }`}
            >
              <input
                type="checkbox"
                checked={danoHabitaciones.crearOrdenMantenimiento === true}
                onChange={(e) =>
                  onDanoHabitacionesChange({
                    ...danoHabitaciones,
                    crearOrdenMantenimiento: e.target.checked ? true : null,
                  })
                }
                className="accent-primary size-4 rounded"
              />
              <span>Sí</span>
            </label>

            <label
              className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                danoHabitaciones.crearOrdenMantenimiento === false
                  ? 'border-primary/45 bg-primary/10 text-ink'
                  : 'border-line bg-panel text-ink-muted hover:border-primary/30 hover:text-ink'
              }`}
            >
              <input
                type="checkbox"
                checked={danoHabitaciones.crearOrdenMantenimiento === false}
                onChange={(e) =>
                  onDanoHabitacionesChange({
                    ...danoHabitaciones,
                    crearOrdenMantenimiento: e.target.checked ? false : null,
                  })
                }
                className="accent-primary size-4 rounded"
              />
              <span>No</span>
            </label>
          </div>
        </fieldset>

        <Input
          label="Costo estimado (COP)"
          type="number"
          min={0}
          placeholder="Ej. 120000"
          value={costoEstimado}
          onChange={(e) => {
            onCostoEstimadoChange(e.target.value)
            onClearError('costoEstimado')
          }}
          error={errors.costoEstimado}
          hint="Referencia financiera para reparación o reposición del daño."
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
    )
  },
)
