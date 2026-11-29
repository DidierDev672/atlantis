import {
  ESTADO_PROCESO_OPTIONS,
  TIPO_PROCESO_OPTIONS,
  getSubtipoLabel,
  type ProcesoOperativo,
} from '../../domain/proceso-operativo'

export function normalizeProcesoSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

/**
 * Construye una cadena normalizada con todos los campos relevantes de un proceso
 * para filtrar coincidencias en tiempo real.
 */
export function buildProcesoSearchHaystack(item: ProcesoOperativo): string {
  const tipoLabel =
    TIPO_PROCESO_OPTIONS.find((opt) => opt.value === item.tipo)?.label ?? item.tipo
  const subtipoLabel = getSubtipoLabel(item.tipo, item.subtipo) ?? ''
  const estadoLabel =
    ESTADO_PROCESO_OPTIONS.find((opt) => opt.value === item.estado)?.label ??
    item.estado

  return normalizeProcesoSearchText(
    [
      item.titulo,
      item.descripcion,
      item.observaciones ?? '',
      tipoLabel,
      item.tipo,
      subtipoLabel,
      item.subtipo ?? '',
      item.modalidadMantenimiento ?? '',
      item.prioridad,
      estadoLabel,
      item.estado,
      item.habitacionLabel ?? '',
      ...(item.habitacionLabels ?? []),
      item.responsable ?? '',
      item.creadoPor,
      ...(item.limpiezaDetalle?.verificaciones ?? []),
      item.limpiezaDetalle?.tiempoEmpleado ?? '',
      item.lavanderiaDetalle?.etapa ?? '',
      item.lavanderiaDetalle?.origen ?? '',
      item.danoHabitacionesDetalle?.elemento?.replace(/_/g, ' ') ?? '',
      item.danoHabitacionesDetalle?.causaProbable ?? '',
      item.danoLavanderia?.equipoArea?.replace(/_/g, ' ') ?? '',
      item.danoLavanderia?.articulosAfectados ?? '',
      item.danoLavanderia?.causa ?? '',
      item.danoLavanderia?.etapa ?? '',
    ].join(' '),
  )
}
