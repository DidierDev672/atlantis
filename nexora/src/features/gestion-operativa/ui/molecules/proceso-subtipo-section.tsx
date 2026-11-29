import { memo } from 'react'
import { Input } from '../../../../shared/ui/Input'
import {
  LIMPIEZA_VERIFICACIONES_OPTIONS,
  PRIORIDAD_BASICA_OPTIONS,
  SUBTIPO_SECTION_CONFIG,
  type DanoHabitacionesInput,
  type DanoLavanderiaInput,
  type LavanderiaInput,
  type LimpiezaInput,
  type ModalidadMantenimiento,
  type PrioridadProceso,
  type ProcesoValidationErrors,
  type TipoProceso,
} from '../../domain/proceso-operativo'
import { BadgePill } from '../atoms/badge-pill'
import { DanoHabitacionesFieldsSection } from './dano-habitaciones-fields-section'
import { DanoLavanderiaFieldsSection } from './dano-lavanderia-fields-section'
import { LavanderiaFieldsSection } from './lavanderia-fields-section'
import { MantenimientoFieldsSection } from './mantenimiento-fields-section'

export interface ProcesoSubtipoSectionProps {
  tipo: TipoProceso
  subtipo: string
  onSubtipoChange: (value: string) => void
  modalidadMantenimiento: ModalidadMantenimiento
  onModalidadMantenimientoChange: (value: ModalidadMantenimiento) => void
  requiereBloqueo: boolean
  onRequiereBloqueoChange: (checked: boolean) => void
  costoEstimado: string
  onCostoEstimadoChange: (value: string) => void
  danoHabitaciones: DanoHabitacionesInput
  onDanoHabitacionesChange: (next: DanoHabitacionesInput) => void
  limpiezaDetalle: LimpiezaInput
  onLimpiezaDetalleChange: (next: LimpiezaInput) => void
  lavanderiaDetalle: LavanderiaInput
  onLavanderiaDetalleChange: (next: LavanderiaInput) => void
  danoLavanderia: DanoLavanderiaInput
  onDanoLavanderiaChange: (next: DanoLavanderiaInput) => void
  prioridad: PrioridadProceso
  onPrioridadChange: (value: PrioridadProceso) => void
  errors: ProcesoValidationErrors
  onClearError: (field: keyof ProcesoValidationErrors) => void
}

/**
 * Molécula: Sección contextual debajo de Habitaciones con badges y controles
 * específicos según el tipo de proceso seleccionado.
 */
export const ProcesoSubtipoSection = memo(function ProcesoSubtipoSection({
  tipo,
  subtipo,
  onSubtipoChange,
  modalidadMantenimiento,
  onModalidadMantenimientoChange,
  requiereBloqueo,
  onRequiereBloqueoChange,
  costoEstimado,
  onCostoEstimadoChange,
  danoHabitaciones,
  onDanoHabitacionesChange,
  limpiezaDetalle,
  onLimpiezaDetalleChange,
  lavanderiaDetalle,
  onLavanderiaDetalleChange,
  danoLavanderia,
  onDanoLavanderiaChange,
  prioridad,
  onPrioridadChange,
  errors,
  onClearError,
}: ProcesoSubtipoSectionProps) {
  if (tipo === 'limpieza') {
    const config = SUBTIPO_SECTION_CONFIG.limpieza
    const toggleCheck = (itemKey: string) => {
      const exists = limpiezaDetalle.verificaciones.includes(itemKey)
      const nextChecks = exists
        ? limpiezaDetalle.verificaciones.filter((v) => v !== itemKey)
        : [...limpiezaDetalle.verificaciones, itemKey]
      onLimpiezaDetalleChange({ ...limpiezaDetalle, verificaciones: nextChecks })
    }

    return (
      <div className="flex flex-col gap-5">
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

        <fieldset className="border-line/70 bg-canvas/40 space-y-2.5 rounded-2xl border p-4">
          <div className="flex items-center justify-between gap-2">
            <legend className="text-ink text-xs font-bold tracking-wide uppercase">
              Lista de verificaciones
            </legend>
            <span className="text-ink-muted text-[11px] font-semibold">
              {limpiezaDetalle.verificaciones.length}/{LIMPIEZA_VERIFICACIONES_OPTIONS.length}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {LIMPIEZA_VERIFICACIONES_OPTIONS.map((item) => {
              const checked = limpiezaDetalle.verificaciones.includes(item.value)
              return (
                <label
                  key={item.value}
                  className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    checked
                      ? 'border-primary/40 bg-primary/8 text-ink'
                      : 'border-line bg-panel text-ink-muted hover:border-primary/30 hover:text-ink'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCheck(item.value)}
                    className="accent-primary size-4 shrink-0 rounded"
                  />
                  <span>{item.label}</span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <Input
          label="Tiempo empleado (minutos)"
          type="number"
          min={1}
          step={1}
          placeholder="Ej. 35"
          value={limpiezaDetalle.tiempoEmpleado}
          onChange={(e) => {
            onLimpiezaDetalleChange({
              ...limpiezaDetalle,
              tiempoEmpleado: e.target.value,
            })
            onClearError('tiempoEmpleado')
          }}
          error={errors.tiempoEmpleado}
          hint="Duración estimada o real del servicio en minutos."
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
      </div>
    )
  }

  if (tipo === 'lavanderia') {
    return (
      <LavanderiaFieldsSection
        subtipo={subtipo}
        onSubtipoChange={onSubtipoChange}
        lavanderiaDetalle={lavanderiaDetalle}
        onLavanderiaDetalleChange={onLavanderiaDetalleChange}
        prioridad={prioridad}
        onPrioridadChange={onPrioridadChange}
        errors={errors}
        onClearError={onClearError}
      />
    )
  }

  if (tipo === 'mantenimiento') {
    return (
      <MantenimientoFieldsSection
        subtipo={subtipo}
        onSubtipoChange={onSubtipoChange}
        modalidad={modalidadMantenimiento}
        onModalidadChange={onModalidadMantenimientoChange}
        requiereBloqueo={requiereBloqueo}
        onRequiereBloqueoChange={onRequiereBloqueoChange}
        costoEstimado={costoEstimado}
        onCostoEstimadoChange={onCostoEstimadoChange}
        prioridad={prioridad}
        onPrioridadChange={onPrioridadChange}
        errors={errors}
        onClearError={onClearError}
      />
    )
  }

  if (tipo === 'dano_habitaciones') {
    return (
      <DanoHabitacionesFieldsSection
        subtipo={subtipo}
        onSubtipoChange={onSubtipoChange}
        danoHabitaciones={danoHabitaciones}
        onDanoHabitacionesChange={onDanoHabitacionesChange}
        costoEstimado={costoEstimado}
        onCostoEstimadoChange={onCostoEstimadoChange}
        prioridad={prioridad}
        onPrioridadChange={onPrioridadChange}
        errors={errors}
        onClearError={onClearError}
      />
    )
  }

  return (
    <DanoLavanderiaFieldsSection
      danoLavanderia={danoLavanderia}
      onDanoLavanderiaChange={onDanoLavanderiaChange}
      prioridad={prioridad}
      onPrioridadChange={onPrioridadChange}
      errors={errors}
      onClearError={onClearError}
    />
  )
})
