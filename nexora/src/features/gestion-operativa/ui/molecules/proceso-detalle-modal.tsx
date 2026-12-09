import { memo, useCallback, useEffect, useState } from 'react'
import { brandPalette, darkThemeTokens } from '../../../../design-tokens/colors'
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert'
import { Modal } from '../../../edificios/ui/atoms/modal'
import { ImagenPreviewMiniatura } from '../../../servicio-habitaciones/ui/atoms/ImagenPreviewMiniatura'
import {
  getSubtipoLabel,
  type ProcesoOperativo,
} from '../../domain/proceso-operativo'
import { checkEvidenciaVisualizable } from '../../infrastructure/local-storage-proceso-repository'
import {
  ProcesoEstadoBadge,
  ProcesoPrioridadBadge,
  ProcesoTipoBadge,
} from '../atoms/proceso-tipo-badge'
import { TIPO_BADGE_META } from '../lib/tipo-proceso-meta'

export interface ProcesoDetalleModalProps {
  proceso: ProcesoOperativo | null
  onClose: () => void
}

const LIGHT_ACCENT_STYLE = {
  background: `linear-gradient(90deg, ${darkThemeTokens.surface} 0%, ${darkThemeTokens.primary} 55%, ${darkThemeTokens.secondary} 100%)`,
} as const

const DARK_ACCENT_STYLE = {
  background: `linear-gradient(90deg, ${brandPalette.navy} 0%, ${brandPalette.royalBlue} 60%, ${brandPalette.cyberLime} 100%)`,
} as const

function CardTopAccent() {
  return (
    <>
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[3px] dark:hidden"
        style={LIGHT_ACCENT_STYLE}
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 hidden h-[3px] dark:block"
        style={DARK_ACCENT_STYLE}
      />
    </>
  )
}

function formatEvidenceSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB'
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  return `${(kb / 1024).toFixed(2)} MB`
}

function formatCreatedAtBogota(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return `${date.toLocaleString('es-CO', {
    timeZone: 'America/Bogota',
    dateStyle: 'medium',
    timeStyle: 'short',
  })} (America/Bogota)`
}

/**
 * Molécula: Modal de detalle completo para un proceso operativo
 * reutilizando el átomo `Modal` de edificios.
 */
export const ProcesoDetalleModal = memo(function ProcesoDetalleModal({
  proceso,
  onClose,
}: ProcesoDetalleModalProps) {
  const [failedImageIds, setFailedImageIds] = useState<Record<string, boolean>>({})

  useEffect(() => {
    setFailedImageIds({})
  }, [proceso?.id])

  const handleImageError = useCallback((evidenciaId: string) => {
    setFailedImageIds((prev) =>
      prev[evidenciaId] ? prev : { ...prev, [evidenciaId]: true },
    )
  }, [])

  const subtipoLabel = proceso
    ? getSubtipoLabel(proceso.tipo, proceso.subtipo)
    : null

  return (
    <Modal
      isOpen={Boolean(proceso)}
      onClose={onClose}
      title={proceso?.titulo ?? 'Detalle del proceso'}
      icon={proceso ? TIPO_BADGE_META[proceso.tipo].icon : undefined}
      className="w-full max-w-none md:w-1/2"
    >
      {proceso && (
        <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <ProcesoTipoBadge tipo={proceso.tipo} />
            {subtipoLabel && (
              <span className="border-line bg-canvas text-ink rounded-full border px-2.5 py-0.5 text-[11px] font-semibold">
                {subtipoLabel}
              </span>
            )}
            {proceso.modalidadMantenimiento && (
              <span className="border-line bg-canvas text-ink rounded-full border px-2.5 py-0.5 text-[11px] font-semibold">
                {proceso.modalidadMantenimiento === 'preventivo'
                  ? 'Preventivo'
                  : 'Correctivo'}
              </span>
            )}
            <ProcesoPrioridadBadge prioridad={proceso.prioridad} />
            <ProcesoEstadoBadge estado={proceso.estado} />
            {proceso.requiereBloqueoHabitacion && (
              <span className="border-danger/30 bg-danger/10 text-danger rounded-full border px-2.5 py-0.5 text-[11px] font-semibold">
                Requiere bloqueo
              </span>
            )}
          </div>

          <div className="border-line/70 bg-canvas/50 space-y-2 rounded-xl border p-3.5">
            <div>
              <span className="text-ink-muted block text-[11px] font-semibold uppercase">
                Descripción y pasos
              </span>
              <p className="text-ink mt-1 leading-relaxed">
                {proceso.descripcion}
              </p>
            </div>
            {proceso.observaciones && (
              <div className="border-line/60 border-t pt-2">
                <span className="text-ink-muted block text-[11px] font-semibold uppercase">
                  Observaciones
                </span>
                <p className="text-ink-muted mt-1 italic">
                  {proceso.observaciones}
                </p>
              </div>
            )}
          </div>

          <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {proceso.habitacionLabel && (
              <div className="border-line/60 relative overflow-hidden rounded-xl border pt-3.5 px-3 pb-2.5">
                <CardTopAccent />
                <dt className="text-ink-muted text-[11px]">Ubicación</dt>
                <dd className="text-ink mt-0.5 font-semibold">
                  {proceso.habitacionLabel}
                </dd>
              </div>
            )}
            {proceso.responsable && (
              <div className="border-line/60 relative overflow-hidden rounded-xl border pt-3.5 px-3 pb-2.5">
                <CardTopAccent />
                <dt className="text-ink-muted text-[11px]">Responsable</dt>
                <dd className="text-ink mt-0.5 font-semibold">
                  {proceso.responsable}
                </dd>
              </div>
            )}
            <div className="border-line/60 relative overflow-hidden rounded-xl border pt-3.5 px-3 pb-2.5">
              <CardTopAccent />
              <dt className="text-ink-muted text-[11px]">Registrado por</dt>
              <dd className="text-ink mt-0.5 font-semibold">
                {proceso.creadoPor}
              </dd>
            </div>
            <div className="border-line/60 relative overflow-hidden rounded-xl border pt-3.5 px-3 pb-2.5">
              <CardTopAccent />
              <dt className="text-ink-muted text-[11px]">Fecha de registro</dt>
              <dd className="text-ink mt-0.5 font-semibold">
                {formatCreatedAtBogota(proceso.creadoEn)}
              </dd>
            </div>
            {typeof proceso.costoEstimado === 'number' && (
              <div className="border-line/60 relative overflow-hidden rounded-xl border pt-3.5 px-3 pb-2.5">
                <CardTopAccent />
                <dt className="text-ink-muted text-[11px]">Costo estimado</dt>
                <dd className="text-ink mt-0.5 font-semibold">
                  ${proceso.costoEstimado.toLocaleString('es-CO')} COP
                </dd>
              </div>
            )}
          </dl>

          {proceso.limpiezaDetalle && (
            <div className="border-line/60 relative space-y-1.5 overflow-hidden rounded-xl border pt-3.5 px-3 pb-3">
              <CardTopAccent />
              <p className="text-ink font-semibold">Detalle de limpieza</p>
              {proceso.limpiezaDetalle.tiempoEmpleado && (
                <p className="text-ink-muted">
                  Tiempo empleado: {proceso.limpiezaDetalle.tiempoEmpleado} min
                </p>
              )}
              {proceso.limpiezaDetalle.verificaciones.length > 0 && (
                <p className="text-ink-muted">
                  Verificaciones:{' '}
                  {proceso.limpiezaDetalle.verificaciones
                    .map((v) => v.replace(/_/g, ' '))
                    .join(', ')}
                </p>
              )}
            </div>
          )}

          {proceso.lavanderiaDetalle && (
            <div className="border-line/60 space-y-1 rounded-xl border p-3">
              <p className="text-ink font-semibold">Detalle de lavandería</p>
              <p className="text-ink-muted">
                {proceso.lavanderiaDetalle.cantidad != null
                  ? `Cantidad: ${proceso.lavanderiaDetalle.cantidad} · `
                  : ''}
                {proceso.lavanderiaDetalle.etapa
                  ? `Etapa: ${proceso.lavanderiaDetalle.etapa} · `
                  : ''}
                {proceso.lavanderiaDetalle.origen
                  ? `Origen: ${proceso.lavanderiaDetalle.origen.replace(/_/g, ' ')}`
                  : ''}
              </p>
            </div>
          )}

          {proceso.danoHabitacionesDetalle && (
            <div className="border-line/60 space-y-1 rounded-xl border p-3">
              <p className="text-ink font-semibold">Detalle de daño en habitación</p>
              <p className="text-ink-muted">
                {proceso.danoHabitacionesDetalle.elemento
                  ? `Elemento: ${proceso.danoHabitacionesDetalle.elemento.replace(/_/g, ' ')} · `
                  : ''}
                {proceso.danoHabitacionesDetalle.causaProbable
                  ? `Causa: ${proceso.danoHabitacionesDetalle.causaProbable} · `
                  : ''}
                {typeof proceso.danoHabitacionesDetalle.crearOrdenMantenimiento ===
                'boolean'
                  ? `Orden de mantenimiento: ${proceso.danoHabitacionesDetalle.crearOrdenMantenimiento ? 'Sí' : 'No'}`
                  : ''}
              </p>
            </div>
          )}

          {proceso.danoLavanderia && (
            <div className="border-line/60 space-y-1 rounded-xl border p-3">
              <p className="text-ink font-semibold">Detalle de daño en lavandería</p>
              <p className="text-ink-muted">
                {proceso.danoLavanderia.equipoArea
                  ? `Equipo/Área: ${proceso.danoLavanderia.equipoArea.replace(/_/g, ' ')} · `
                  : ''}
                {proceso.danoLavanderia.articulosAfectados
                  ? `Artículos: ${proceso.danoLavanderia.articulosAfectados} · `
                  : ''}
                {proceso.danoLavanderia.cantidad != null
                  ? `Cant.: ${proceso.danoLavanderia.cantidad} · `
                  : ''}
                {proceso.danoLavanderia.causa
                  ? `Causa: ${proceso.danoLavanderia.causa} · `
                  : ''}
                {proceso.danoLavanderia.etapa
                  ? `Etapa: ${proceso.danoLavanderia.etapa}`
                  : ''}
              </p>
            </div>
          )}

          {proceso.evidencias && proceso.evidencias.length > 0 && (
            <div className="space-y-2">
              <p className="text-ink font-semibold">
                Evidencias fotográficas ({proceso.evidencias.length})
              </p>
              <ul className="space-y-2.5">
                {proceso.evidencias.map((ev) => {
                  const check = checkEvidenciaVisualizable(ev)
                  const loadFailed = Boolean(failedImageIds[ev.id])

                  if (!check.visualizable || !check.src || loadFailed) {
                    const friendlyReason = loadFailed
                      ? 'No pudimos cargar esta fotografía desde el servidor. Verifica tu conexión o confirma que siga disponible en el almacenamiento.'
                      : (check.reason ??
                        'No fue posible mostrar esta fotografía en este momento.')
                    return (
                      <li key={ev.id}>
                        <PlanetAlert
                          variant="warning"
                          planet="jupiter"
                          title={`No se pudo mostrar "${ev.name}"`}
                          message={friendlyReason}
                        />
                      </li>
                    )
                  }

                  return (
                    <li key={ev.id}>
                      <ImagenPreviewMiniatura
                        imagePreview={check.src}
                        imageFile={null}
                        imageName={ev.name}
                        subtitle="Evidencia fotográfica del proceso"
                        formattedSize={formatEvidenceSize(ev.sizeBytes)}
                        onImageError={() => handleImageError(ev.id)}
                      />
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          <div className="border-line flex justify-end border-t pt-3">
            <button
              type="button"
              onClick={onClose}
              className="border-line text-ink hover:bg-canvas min-h-10 cursor-pointer rounded-xl border px-4 py-2 text-xs font-semibold transition"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
})
