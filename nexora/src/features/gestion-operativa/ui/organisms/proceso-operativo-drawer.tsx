import { memo } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faClock } from '@fortawesome/free-solid-svg-icons'
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert'
import { Drawer } from '../../../../shared/ui/Drawer'
import { Input } from '../../../../shared/ui/Input'
import { Textarea } from '../../../../shared/ui/Textarea'
import type { DropdownOption } from '../../../recursos/domain/dropdown'
import { RecursosDropdown } from '../../../recursos/ui/molecules/recursos-dropdown'
import { useProcesoForm } from '../../application/use-proceso-form'
import type {
  ProcesoOperativoInput,
  TipoProceso,
} from '../../domain/proceso-operativo'
import type { ResponsableDropdownItem } from '../../infrastructure/gestion-api-service'
import { TIPO_BADGE_META } from '../lib/tipo-proceso-meta'
import { EvidenciasUploader } from '../molecules/evidencias-uploader'
import { GestionRocketFeedback } from '../molecules/gestion-rocket-feedback'
import { ProcesoSubtipoSection } from '../molecules/proceso-subtipo-section'
import { ResponsableSelector } from '../molecules/responsable-selector'
import { TipoProcesoGrid } from '../molecules/tipo-proceso-grid'

export interface ProcesoOperativoDrawerProps {
  isOpen: boolean
  initialTipo?: TipoProceso
  habitacionOptions: ReadonlyArray<DropdownOption>
  habitacionesLoading?: boolean
  responsableItems: ReadonlyArray<ResponsableDropdownItem>
  responsablesLoading?: boolean
  onClose: () => void
  onCreateProceso: (input: ProcesoOperativoInput) => void
}

export const ProcesoOperativoDrawer = memo(function ProcesoOperativoDrawer({
  isOpen,
  initialTipo = 'limpieza',
  habitacionOptions,
  habitacionesLoading = false,
  responsableItems,
  responsablesLoading = false,
  onClose,
  onCreateProceso,
}: ProcesoOperativoDrawerProps) {
  const form = useProcesoForm({
    initialTipo,
    habitacionOptions,
    onCreateProceso,
  })

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      size="full"
      expandable
      className="sm:max-w-lg md:w-[45vw] md:max-w-[45vw]"
      icon={TIPO_BADGE_META[form.tipo].icon}
      title="Crear proceso operativo"
      description="Registra protocolos y reportes de limpieza, lavandería, mantenimiento o daños."
    >
      {form.submitting ? (
        <GestionRocketFeedback
          title="Registrando proceso operativo…"
          subtitle="Guardando protocolo y prioridad en el tablero del hotel."
        />
      ) : (
        <form
          onSubmit={form.handleSubmit}
          className="flex flex-col gap-5"
          noValidate
        >
          {form.successMessage && (
            <PlanetAlert
              variant="success"
              planet="earth"
              title="Proceso creado"
              message={form.successMessage}
              dismissible
              onClose={() => form.setSuccessMessage(null)}
            />
          )}

          {/* Línea horizontal scrollable de badges para los tipos de proceso */}
          <TipoProcesoGrid
            value={form.tipo}
            onChange={form.handleChangeTipo}
            error={form.errors.tipo}
          />

          {/* Título dinámico según tipo seleccionado + badge de meta + subtítulo por esquema */}
          <section
            aria-label="Encabezado del formulario por tipo de proceso"
            className="border-line/70 bg-canvas/50 space-y-1.5 rounded-2xl border p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-ink text-sm font-bold sm:text-base">
                {form.schema.title}
              </h3>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                <FontAwesomeIcon
                  icon={faClock}
                  className="size-3"
                  aria-hidden="true"
                />
                <span>{form.schema.slaBadge}</span>
              </span>
            </div>
            <p className="text-ink-muted text-xs leading-relaxed">
              {form.schema.subtitle}
            </p>
          </section>

          {/* Dropdown reutilizable con selección múltiple de habitaciones */}
          <RecursosDropdown
            label={form.schema.roomLabel}
            placeholder={form.schema.roomPlaceholder}
            options={habitacionOptions}
            isLoading={habitacionesLoading}
            multiple
            selectedValues={form.selectedHabitacionIds}
            onMultiChange={form.setSelectedHabitacionIds}
          />

          {/* Sección contextual debajo de Habitaciones según el tipo de proceso */}
          <ProcesoSubtipoSection
            tipo={form.tipo}
            subtipo={form.subtipo}
            onSubtipoChange={form.setSubtipo}
            modalidadMantenimiento={form.modalidadMantenimiento}
            onModalidadMantenimientoChange={form.setModalidadMantenimiento}
            requiereBloqueo={form.requiereBloqueo}
            onRequiereBloqueoChange={form.setRequiereBloqueo}
            costoEstimado={form.costoEstimado}
            onCostoEstimadoChange={form.setCostoEstimado}
            danoHabitaciones={form.danoHabitaciones}
            onDanoHabitacionesChange={form.setDanoHabitaciones}
            limpiezaDetalle={form.limpiezaDetalle}
            onLimpiezaDetalleChange={form.setLimpiezaDetalle}
            lavanderiaDetalle={form.lavanderiaDetalle}
            onLavanderiaDetalleChange={form.setLavanderiaDetalle}
            danoLavanderia={form.danoLavanderia}
            onDanoLavanderiaChange={form.setDanoLavanderia}
            prioridad={form.prioridad}
            onPrioridadChange={form.setPrioridad}
            errors={form.errors}
            onClearError={form.clearError}
          />

          <Input
            label="Título del proceso"
            placeholder={form.schema.tituloPlaceholder}
            required
            value={form.titulo}
            onChange={(e) => {
              form.setTitulo(e.target.value)
              form.clearError('titulo')
            }}
            error={form.errors.titulo}
          />

          <ResponsableSelector
            items={responsableItems}
            isLoading={responsablesLoading}
            value={form.responsableId}
            onSelect={(id, name) => {
              form.setResponsableId(id)
              form.setResponsable(name)
            }}
          />

          <Textarea
            label="Descripción y pasos del proceso"
            placeholder={form.schema.descripcionPlaceholder}
            rows={4}
            maxLength={400}
            showCount
            required
            value={form.descripcion}
            onChange={(e) => {
              form.setDescripcion(e.target.value)
              form.clearError('descripcion')
            }}
            error={form.errors.descripcion}
          />

          <Textarea
            label="Observaciones"
            placeholder="Notas adicionales, novedades de turno o indicaciones especiales…"
            rows={3}
            maxLength={350}
            showCount
            value={form.observaciones}
            onChange={(e) => form.setObservaciones(e.target.value)}
          />

          <EvidenciasUploader
            evidencias={form.evidencias}
            onChange={form.setEvidencias}
          />

          {!form.isMaintenance && (
            <label className="border-line bg-canvas/60 flex min-h-10 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5">
              <input
                type="checkbox"
                checked={form.requiereBloqueo}
                onChange={(e) => form.setRequiereBloqueo(e.target.checked)}
                className="accent-primary size-4 rounded"
              />
              <span className="text-ink text-xs font-medium">
                Marcar habitación o zona como no disponible hasta completar este
                proceso
              </span>
            </label>
          )}

          <div className="border-line flex flex-wrap items-center justify-end gap-3 border-t pt-4">
            <button
              type="button"
              onClick={onClose}
              className="border-line text-ink hover:bg-canvas min-h-10 cursor-pointer rounded-xl border px-4 py-2 text-sm font-semibold transition"
            >
              Cerrar
            </button>
            <button
              type="submit"
              className="bg-primary text-cream hover:bg-primary/90 min-h-10 cursor-pointer rounded-xl px-5 py-2 text-sm font-semibold shadow-xs transition"
            >
              Crear proceso
            </button>
          </div>
        </form>
      )}
    </Drawer>
  )
})
