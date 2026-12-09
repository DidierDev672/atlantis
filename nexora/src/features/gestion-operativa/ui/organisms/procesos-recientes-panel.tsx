import { memo, useDeferredValue, useMemo, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faEye,
  faMagnifyingGlass,
  faTrashCan,
  faXmark,
} from '@fortawesome/free-solid-svg-icons'
import { Accordion, type AccordionItem } from '../../../../shared/ui'
import { Input } from '../../../../shared/ui/Input'
import {
  ESTADO_PROCESO_OPTIONS,
  TIPO_PROCESO_OPTIONS,
  getSubtipoLabel,
  type EstadoProceso,
  type ProcesoOperativo,
  type TipoProceso,
} from '../../domain/proceso-operativo'
import {
  ProcesoEstadoBadge,
  ProcesoPrioridadBadge,
  ProcesoTipoBadge,
} from '../atoms/proceso-tipo-badge'
import {
  buildProcesoSearchHaystack,
  normalizeProcesoSearchText,
} from '../lib/proceso-search'

export interface ProcesosRecientesPanelProps {
  procesos: ProcesoOperativo[]
  onUpdateStatus: (id: string, estado: EstadoProceso) => void
  onDeleteProceso: (id: string) => void
  onOpenCreate: (tipo?: TipoProceso) => void
  onSelectProceso?: (proceso: ProcesoOperativo) => void
}

export const ProcesosRecientesPanel = memo(function ProcesosRecientesPanel({
  procesos,
  onUpdateStatus,
  onDeleteProceso,
  onOpenCreate,
  onSelectProceso,
}: ProcesosRecientesPanelProps) {
  const [tipoFilter, setTipoFilter] = useState<'todos' | TipoProceso>('todos')
  const [searchQuery, setSearchQuery] = useState('')
  const deferredSearch = useDeferredValue(searchQuery)

  // Pre-indexación O(n) solo cuando cambia `procesos` (evita recalcular en cada tecla)
  const indexedProcesos = useMemo(
    () =>
      procesos.map((item) => ({
        item,
        searchText: buildProcesoSearchHaystack(item),
      })),
    [procesos],
  )

  // Conteo único O(n) por tipo para evitar múltiples `.filter(...)` en el render
  const typeCounts = useMemo(() => {
    const counts: Record<TipoProceso, number> = {
      limpieza: 0,
      lavanderia: 0,
      mantenimiento: 0,
      dano_habitaciones: 0,
      dano_lavanderia: 0,
    }
    for (const item of procesos) {
      counts[item.tipo] += 1
    }
    return counts
  }, [procesos])

  const filtered = useMemo(() => {
    const normalizedQuery = normalizeProcesoSearchText(deferredSearch)
    return indexedProcesos
      .filter(({ item, searchText }) => {
        if (tipoFilter !== 'todos' && item.tipo !== tipoFilter) return false
        if (!normalizedQuery) return true
        return searchText.includes(normalizedQuery)
      })
      .map(({ item }) => item)
  }, [indexedProcesos, tipoFilter, deferredSearch])

  const hasActiveSearch = searchQuery.trim().length > 0

  const accordionItems: AccordionItem[] = [
    {
      id: 'procesos-operativos',
      title: (
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-ink text-base font-bold sm:text-lg">
              Procesos de limpieza, lavandería, mantenimiento y daños
            </h2>
            <p className="text-ink-muted text-xs">
              Mostrando {filtered.length} de {procesos.length} procesos registrados
            </p>
          </div>
          <span className="border-line bg-panel text-ink-muted inline-flex w-fit shrink-0 items-center rounded-full border px-3 py-1 text-[11px] font-semibold">
            {procesos.length} {procesos.length === 1 ? 'proceso' : 'procesos'}
          </span>
        </div>
      ),
      content: (
        <div className="space-y-4 pt-1">
          <div className="flex flex-col gap-3">
            <div className="w-full">
              <Input
                type="text"
                inputMode="search"
                role="searchbox"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por título, habitación, responsable o estado…"
                aria-label="Buscar procesos operativos en tiempo real"
                icon={<FontAwesomeIcon icon={faMagnifyingGlass} className="size-4" />}
                action={
                  hasActiveSearch ? (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Limpiar búsqueda"
                      title="Limpiar búsqueda"
                      className="text-ink-soft hover:text-ink flex size-8 cursor-pointer items-center justify-center rounded-lg transition-colors"
                    >
                      <FontAwesomeIcon icon={faXmark} className="size-3.5" aria-hidden="true" />
                    </button>
                  ) : undefined
                }
              />
            </div>

            <div
              className="flex max-h-24 flex-wrap items-center gap-2 overflow-y-auto pr-1"
              role="group"
              aria-label="Filtrar procesos por tipo"
            >
              <button
                type="button"
                onClick={() => setTipoFilter('todos')}
                className={`min-h-9 cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  tipoFilter === 'todos'
                    ? 'border-primary bg-primary text-cream'
                    : 'border-line bg-panel text-ink-muted hover:text-ink'
                }`}
              >
                Todos ({procesos.length})
              </button>
              {TIPO_PROCESO_OPTIONS.map((opt) => {
                const count = typeCounts[opt.value]
                const active = tipoFilter === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTipoFilter(opt.value)}
                    className={`min-h-9 cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-primary bg-primary text-cream'
                        : 'border-line bg-panel text-ink-muted hover:text-ink'
                    }`}
                  >
                    {opt.label} ({count})
                  </button>
                )
              })}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
              <p className="text-ink-muted text-sm">
                {hasActiveSearch
                  ? `No se encontraron procesos para "${searchQuery.trim()}".`
                  : 'No hay procesos registrados en esta categoría todavía.'}
              </p>
              {hasActiveSearch ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="border-line text-ink hover:bg-panel min-h-10 cursor-pointer rounded-xl border px-4 py-2 text-xs font-semibold transition"
                >
                  Limpiar búsqueda
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onOpenCreate(tipoFilter === 'todos' ? 'limpieza' : tipoFilter)
                  }
                  className="border-primary text-primary hover:bg-primary/10 min-h-10 cursor-pointer rounded-xl border px-4 py-2 text-xs font-semibold transition"
                >
                  Crear primer proceso
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-line/60">
              {filtered.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <ProcesoTipoBadge tipo={item.tipo} />
                      {getSubtipoLabel(item.tipo, item.subtipo) && (
                        <span className="border-line bg-panel text-ink rounded-full border px-2.5 py-0.5 text-[11px] font-semibold">
                          {getSubtipoLabel(item.tipo, item.subtipo)}
                        </span>
                      )}
                      {item.modalidadMantenimiento && (
                        <span className="border-line bg-panel text-ink rounded-full border px-2.5 py-0.5 text-[11px] font-semibold">
                          {item.modalidadMantenimiento === 'preventivo'
                            ? 'Preventivo'
                            : 'Correctivo'}
                        </span>
                      )}
                      <ProcesoPrioridadBadge prioridad={item.prioridad} />
                      <ProcesoEstadoBadge estado={item.estado} />
                      {item.requiereBloqueoHabitacion && (
                        <span className="border-danger/30 bg-danger/10 text-danger rounded-full border px-2 py-0.5 text-[11px] font-semibold">
                          Requiere bloqueo
                        </span>
                      )}
                    </div>
                    <p className="text-ink text-sm font-bold">{item.titulo}</p>
                    <p className="text-ink-muted text-xs leading-relaxed">
                      {item.descripcion}
                    </p>
                    {item.observaciones && (
                      <p className="text-ink-muted text-xs italic">
                        Obs.: {item.observaciones}
                      </p>
                    )}
                    <p className="text-ink-muted text-[11px]">
                      {item.habitacionLabel ? `Ubicación: ${item.habitacionLabel} · ` : ''}
                      {item.responsable ? `Responsable: ${item.responsable} · ` : ''}
                      {item.evidencias && item.evidencias.length > 0
                        ? `Evidencias: ${item.evidencias.length} foto(s) · `
                        : ''}
                      {item.limpiezaDetalle && item.limpiezaDetalle.verificaciones.length > 0
                        ? `Verificaciones: ${item.limpiezaDetalle.verificaciones.length}/7 · `
                        : ''}
                      {item.limpiezaDetalle?.tiempoEmpleado
                        ? `Tiempo: ${item.limpiezaDetalle.tiempoEmpleado} min · `
                        : ''}
                      {item.lavanderiaDetalle?.cantidad
                        ? `Cant.: ${item.lavanderiaDetalle.cantidad} · `
                        : ''}
                      {item.lavanderiaDetalle?.etapa
                        ? `Etapa: ${item.lavanderiaDetalle.etapa} · `
                        : ''}
                      {item.lavanderiaDetalle?.origen
                        ? `Origen: ${item.lavanderiaDetalle.origen === 'servicio_habitaciones' ? 'Servicio de habitaciones' : 'Habitación'} · `
                        : ''}
                      {item.danoHabitacionesDetalle?.elemento
                        ? `Elemento: ${item.danoHabitacionesDetalle.elemento.replace(/_/g, ' ')} · `
                        : ''}
                      {item.danoHabitacionesDetalle?.causaProbable
                        ? `Causa: ${item.danoHabitacionesDetalle.causaProbable} · `
                        : ''}
                      {typeof item.danoHabitacionesDetalle?.crearOrdenMantenimiento ===
                      'boolean'
                        ? `Orden mant.: ${item.danoHabitacionesDetalle.crearOrdenMantenimiento ? 'Sí' : 'No'} · `
                        : ''}
                      {item.danoLavanderia?.equipoArea
                        ? `Equipo/Área: ${item.danoLavanderia.equipoArea.replace(/_/g, ' ')} · `
                        : ''}
                      {item.danoLavanderia?.articulosAfectados
                        ? `Artículos: ${item.danoLavanderia.articulosAfectados} · `
                        : ''}
                      {item.danoLavanderia?.cantidad
                        ? `Cant.: ${item.danoLavanderia.cantidad} · `
                        : ''}
                      {item.danoLavanderia?.causa
                        ? `Causa: ${item.danoLavanderia.causa} · `
                        : ''}
                      {item.danoLavanderia?.etapa
                        ? `Etapa: ${item.danoLavanderia.etapa} · `
                        : ''}
                      {typeof item.costoEstimado === 'number'
                        ? `Costo est.: $${item.costoEstimado.toLocaleString('es-CO')} · `
                        : ''}
                      Creado por {item.creadoPor}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {ESTADO_PROCESO_OPTIONS.map((est) => {
                      const active = item.estado === est.value
                      return (
                        <button
                          key={est.value}
                          type="button"
                          disabled={active}
                          onClick={() => onUpdateStatus(item.id, est.value)}
                          className={`min-h-9 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'border-primary/40 bg-primary/10 text-primary cursor-default'
                              : 'border-line bg-panel text-ink-muted hover:border-primary/40 hover:text-ink cursor-pointer'
                          }`}
                        >
                          {est.label}
                        </button>
                      )
                    })}
                    <button
                      type="button"
                      onClick={() => onSelectProceso?.(item)}
                      aria-label={`Ver detalle del proceso ${item.titulo}`}
                      title="Ver detalle del proceso"
                      className="border-line text-ink-muted hover:border-primary/40 hover:bg-primary/10 hover:text-primary grid size-9 cursor-pointer place-items-center rounded-lg border transition"
                    >
                      <FontAwesomeIcon
                        icon={faEye}
                        className="size-3.5"
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProceso(item.id)}
                      aria-label={`Eliminar proceso ${item.titulo}`}
                      title="Eliminar proceso"
                      className="border-line text-ink-muted hover:border-danger/40 hover:bg-danger/10 hover:text-danger grid size-9 cursor-pointer place-items-center rounded-lg border transition"
                    >
                      <FontAwesomeIcon
                        icon={faTrashCan}
                        className="size-3.5"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ),
    },
  ]

  return (
    <section
      aria-label="Listado de procesos operativos"
      className="border-line bg-panel rounded-2xl border p-3 shadow-xs sm:p-4"
    >
      <Accordion
        items={accordionItems}
        singleOpen
        defaultOpenIds={[]}
      />
    </section>
  )
})
