import { memo } from 'react'
import { Input } from '../../../../shared/ui/Input'
import { RecursosDropdown } from '../../../recursos/ui/molecules/recursos-dropdown'
import {
  CAUSA_DANO_LAVANDERIA_OPTIONS,
  EQUIPO_AREA_LAVANDERIA_OPTIONS,
  ETAPA_DANO_LAVANDERIA_OPTIONS,
  PRIORIDAD_BASICA_OPTIONS,
  type DanoLavanderiaInput,
  type EquipoAreaLavanderia,
  type PrioridadProceso,
  type ProcesoValidationErrors,
} from '../../domain/proceso-operativo'
import { BadgePill } from '../atoms/badge-pill'

export interface DanoLavanderiaFieldsSectionProps {
  danoLavanderia: DanoLavanderiaInput
  onDanoLavanderiaChange: (next: DanoLavanderiaInput) => void
  prioridad: PrioridadProceso
  onPrioridadChange: (value: PrioridadProceso) => void
  errors: ProcesoValidationErrors
  onClearError: (field: keyof ProcesoValidationErrors) => void
}

export const DanoLavanderiaFieldsSection = memo(
  function DanoLavanderiaFieldsSection({
    danoLavanderia,
    onDanoLavanderiaChange,
    prioridad,
    onPrioridadChange,
    errors,
    onClearError,
  }: DanoLavanderiaFieldsSectionProps) {
    return (
      <section
        aria-label="Opciones de daño en lavandería"
        className="border-line/70 bg-canvas/40 flex flex-col gap-4 rounded-2xl border p-4"
      >
        <h4 className="text-ink text-xs font-bold tracking-wide uppercase">
          Detalle de daño en lavandería
        </h4>

        <RecursosDropdown
          label="Equipos o áreas"
          placeholder="Selecciona un equipo o área…"
          options={EQUIPO_AREA_LAVANDERIA_OPTIONS}
          value={danoLavanderia.equipoArea}
          onChange={(val) =>
            onDanoLavanderiaChange({
              ...danoLavanderia,
              equipoArea: val as EquipoAreaLavanderia,
            })
          }
          searchable={false}
        />

        <Input
          label="Artículos afectados"
          placeholder="Ej. Sábanas king, fundas o toallas"
          value={danoLavanderia.articulosAfectados}
          onChange={(e) =>
            onDanoLavanderiaChange({
              ...danoLavanderia,
              articulosAfectados: e.target.value,
            })
          }
        />

        <Input
          label="Cantidad"
          type="number"
          min={1}
          step={1}
          placeholder="Ej. 2"
          value={danoLavanderia.cantidad}
          onChange={(e) => {
            onDanoLavanderiaChange({ ...danoLavanderia, cantidad: e.target.value })
            onClearError('cantidad')
          }}
          error={errors.cantidad}
        />

        <fieldset className="space-y-2">
          <legend className="text-ink text-xs font-semibold">Causa</legend>
          <div className="flex flex-wrap gap-2">
            {CAUSA_DANO_LAVANDERIA_OPTIONS.map((opt) => (
              <BadgePill
                key={opt.value}
                label={opt.label}
                active={danoLavanderia.causa === opt.value}
                onClick={() =>
                  onDanoLavanderiaChange({ ...danoLavanderia, causa: opt.value })
                }
              />
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-ink text-xs font-semibold">
            Parte en que ocurrió
          </legend>
          <div className="flex flex-wrap gap-2">
            {ETAPA_DANO_LAVANDERIA_OPTIONS.map((opt) => (
              <BadgePill
                key={opt.value}
                label={opt.label}
                active={danoLavanderia.etapa === opt.value}
                onClick={() =>
                  onDanoLavanderiaChange({ ...danoLavanderia, etapa: opt.value })
                }
              />
            ))}
          </div>
        </fieldset>

        <Input
          label="Costo de operación (COP)"
          type="number"
          min={0}
          placeholder="Ej. 95000"
          value={danoLavanderia.costoOperacion}
          onChange={(e) => {
            onDanoLavanderiaChange({
              ...danoLavanderia,
              costoOperacion: e.target.value,
            })
            onClearError('costoReposicion')
          }}
          error={errors.costoReposicion}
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
