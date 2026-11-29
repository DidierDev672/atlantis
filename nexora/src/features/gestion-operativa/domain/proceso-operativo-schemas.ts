import {
  SUBTIPO_SECTION_CONFIG,
  type CausaDanoLavanderia,
  type CausaProbableDano,
  type ElementoDanoHabitacion,
  type EquipoAreaLavanderia,
  type EstadoProceso,
  type EtapaDanoLavanderia,
  type EtapaLavanderia,
  type ModalidadMantenimiento,
  type OrigenLavanderia,
  type PrioridadProceso,
  type TipoProceso,
} from './proceso-operativo'

export const TIPO_PROCESO_OPTIONS: ReadonlyArray<{
  value: TipoProceso
  label: string
  shortLabel: string
  description: string
}> = [
  {
    value: 'limpieza',
    label: 'Limpieza',
    shortLabel: 'Limpieza',
    description:
      'Protocolos de aseo profundo, desinfección y alistamiento de habitaciones o áreas comunes.',
  },
  {
    value: 'lavanderia',
    label: 'Lavandería',
    shortLabel: 'Lavandería',
    description:
      'Ciclos de lavado, planchado, desmanchado y reposición de lencería y toallas.',
  },
  {
    value: 'mantenimiento',
    label: 'Mantenimiento',
    shortLabel: 'Mantenimiento',
    description:
      'Revisiones preventivas o correctivas de plomería, electricidad, climatización y mobiliario.',
  },
  {
    value: 'dano_habitaciones',
    label: 'Daño en habitaciones',
    shortLabel: 'Daño hab.',
    description:
      'Registro de averías, roturas o afectaciones en infraestructura y mobiliario de habitaciones.',
  },
  {
    value: 'dano_lavanderia',
    label: 'Daño en lavandería',
    shortLabel: 'Daño lav.',
    description:
      'Incidencias en equipos de lavado, deterioro de lencería o prendas dañadas.',
  },
] as const

export function isDanoProceso(tipo: TipoProceso): boolean {
  return tipo === 'dano_habitaciones' || tipo === 'dano_lavanderia'
}

export interface ProcesoFormSchema {
  title: string
  subtitle: string
  slaBadge: string
  roomLabel: string
  roomPlaceholder: string
  tituloPlaceholder: string
  responsablePlaceholder: string
  descripcionPlaceholder: string
  showCosto: boolean
}

export const PROCESO_FORM_SCHEMAS: Record<TipoProceso, ProcesoFormSchema> = {
  limpieza: {
    title: 'Registrar limpieza',
    subtitle:
      'Protocolo estándar de aseo, desinfección y alistamiento de habitación.',
    slaBadge: 'Meta de atención = 45 minutos',
    roomLabel: 'Habitaciones',
    roomPlaceholder: 'Selecciona una o más habitaciones…',
    tituloPlaceholder: 'Ej. Limpieza profunda post check-out',
    responsablePlaceholder: 'Ej. Equipo de aseo / Camarera',
    descripcionPlaceholder:
      'Detalla el protocolo de limpieza, insumos y verificación final…',
    showCosto: false,
  },
  lavanderia: {
    title: 'Registrar lavandería',
    subtitle:
      'Control de lavado, desmanchado, planchado y reposición de lencería.',
    slaBadge: 'Meta de atención = 45 minutos',
    roomLabel: 'Habitaciones',
    roomPlaceholder: 'Selecciona una o más habitaciones…',
    tituloPlaceholder: 'Ej. Lavado y desmanchado de lencería',
    responsablePlaceholder: 'Ej. Equipo de lavandería',
    descripcionPlaceholder:
      'Detalla las prendas, tratamiento requerido y estado de entrega…',
    showCosto: false,
  },
  mantenimiento: {
    title: 'Registrar mantenimiento',
    subtitle:
      'Orden técnica preventiva o correctiva para instalaciones y equipos.',
    slaBadge: 'Meta de atención = 45 minutos',
    roomLabel: 'Habitaciones',
    roomPlaceholder: 'Selecciona una o más habitaciones…',
    tituloPlaceholder: 'Ej. Revisión de fuga en ducha o climatización',
    responsablePlaceholder: 'Ej. Técnico de mantenimiento',
    descripcionPlaceholder:
      'Describe la falla detectada, diagnóstico y materiales requeridos…',
    showCosto: true,
  },
  dano_habitaciones: {
    title: 'Registrar daño en habitaciones',
    subtitle:
      'Reporte de averías, roturas o reposición de mobiliario en habitación.',
    slaBadge: 'Meta de atención = 45 minutos',
    roomLabel: 'Habitaciones',
    roomPlaceholder: 'Selecciona una o más habitaciones afectadas…',
    tituloPlaceholder: 'Ej. Daño en luminaria, cerradura o televisor',
    responsablePlaceholder: 'Ej. Supervisor / Mantenimiento',
    descripcionPlaceholder:
      'Detalla el daño encontrado, inventario afectado y acciones inmediatas…',
    showCosto: true,
  },
  dano_lavanderia: {
    title: 'Registrar daño en lavandería',
    subtitle: 'Incidencia en maquinaria de lavado o deterioro de lencería.',
    slaBadge: 'Meta de atención = 45 minutos',
    roomLabel: 'Habitaciones',
    roomPlaceholder: 'Selecciona una o más habitaciones asociadas…',
    tituloPlaceholder: 'Ej. Daño en secadora o lencería de habitación',
    responsablePlaceholder: 'Ej. Encargado de lavandería / Técnico',
    descripcionPlaceholder:
      'Detalla el daño ocurrido, equipo o lote afectado y reposición…',
    showCosto: true,
  },
}

export const PRIORIDAD_PROCESO_OPTIONS: ReadonlyArray<{
  value: PrioridadProceso
  label: string
}> = [
  { value: 'baja', label: 'Baja' },
  { value: 'media', label: 'Media' },
  { value: 'alta', label: 'Alta' },
  { value: 'urgente', label: 'Urgente' },
] as const

export const ESTADO_PROCESO_OPTIONS: ReadonlyArray<{
  value: EstadoProceso
  label: string
}> = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'en_proceso', label: 'En proceso' },
  { value: 'completado', label: 'Completado' },
] as const

export const ELEMENTO_DANO_HABITACION_OPTIONS: ReadonlyArray<{
  value: ElementoDanoHabitacion
  label: string
}> = [
  { value: 'televisor', label: 'Televisor' },
  { value: 'aire_acondicionado', label: 'Aire acondicionado' },
  { value: 'cerradura', label: 'Cerradura' },
  { value: 'mobiliario', label: 'Mobiliario' },
  { value: 'bano', label: 'Baño' },
  { value: 'grifo', label: 'Grifo' },
  { value: 'otros', label: 'Otros' },
] as const

export const CAUSA_PROBABLE_DANO_OPTIONS: ReadonlyArray<{
  value: CausaProbableDano
  label: string
}> = [
  { value: 'desgaste', label: 'Desgaste' },
  { value: 'huesped', label: 'Huésped' },
  { value: 'desconocido', label: 'Desconocido' },
] as const

export const MODALIDAD_MANTENIMIENTO_OPTIONS: ReadonlyArray<{
  value: ModalidadMantenimiento
  label: string
}> = [
  { value: 'preventivo', label: 'Preventivo' },
  { value: 'correctivo', label: 'Correctivo' },
] as const

export const EQUIPO_AREA_LAVANDERIA_OPTIONS: ReadonlyArray<{
  value: EquipoAreaLavanderia
  label: string
}> = [
  { value: 'lavadora_1', label: 'Lavadora 1' },
  { value: 'lavadora_2', label: 'Lavadora 2' },
  { value: 'secadora_2', label: 'Secadora 2' },
  { value: 'plancha_industrial', label: 'Plancha industrial' },
  { value: 'area_clasificacion', label: 'Área de clasificación' },
] as const

export const CAUSA_DANO_LAVANDERIA_OPTIONS: ReadonlyArray<{
  value: CausaDanoLavanderia
  label: string
}> = [
  { value: 'mancha', label: 'Mancha' },
  { value: 'rotura', label: 'Rotura' },
  { value: 'decoloracion', label: 'Decoloración' },
  { value: 'perdida', label: 'Pérdida' },
  { value: 'otra', label: 'Otra' },
] as const

export const ETAPA_DANO_LAVANDERIA_OPTIONS: ReadonlyArray<{
  value: EtapaDanoLavanderia
  label: string
}> = [
  { value: 'lavado', label: 'Lavado' },
  { value: 'secado', label: 'Secado' },
  { value: 'planchado', label: 'Planchado' },
  { value: 'transporte', label: 'Transporte' },
  { value: 'otra', label: 'Otra' },
] as const

export const ETAPA_LAVANDERIA_OPTIONS: ReadonlyArray<{
  value: EtapaLavanderia
  label: string
}> = [
  { value: 'clasificacion', label: 'Clasificación' },
  { value: 'lavado', label: 'Lavado' },
  { value: 'secado', label: 'Secado' },
  { value: 'planchado', label: 'Planchado' },
  { value: 'entregado', label: 'Entregado' },
] as const

export const ORIGEN_LAVANDERIA_OPTIONS: ReadonlyArray<{
  value: OrigenLavanderia
  label: string
}> = [
  { value: 'habitacion', label: 'Habitación' },
  { value: 'servicio_habitaciones', label: 'Servicio de habitaciones' },
] as const

export const LIMPIEZA_VERIFICACIONES_OPTIONS: ReadonlyArray<{
  value: string
  label: string
}> = [
  { value: 'cama', label: 'Cama' },
  { value: 'ropa_de_cama', label: 'Ropa de cama' },
  { value: 'bano', label: 'Baño' },
  { value: 'pisos_y_superficies', label: 'Pisos y superficies' },
  { value: 'amenities_repuestos', label: 'Amenities repuestos' },
  { value: 'minibar_revisado', label: 'Minibar revisado' },
  { value: 'basura_retirada', label: 'Basura retirada' },
] as const

export const PRIORIDAD_DANO_LAVANDERIA_OPTIONS: ReadonlyArray<{
  value: Extract<PrioridadProceso, 'baja' | 'media' | 'alta'>
  label: string
}> = [
  { value: 'baja', label: 'Baja' },
  { value: 'media', label: 'Media' },
  { value: 'alta', label: 'Alta' },
] as const

export const PRIORIDAD_BASICA_OPTIONS = PRIORIDAD_DANO_LAVANDERIA_OPTIONS

export function getSubtipoLabel(tipo: TipoProceso, subtipo?: string): string | null {
  if (!subtipo || tipo === 'dano_lavanderia') return null
  const found = SUBTIPO_SECTION_CONFIG[tipo].options.find((opt) => opt.value === subtipo)
  return found?.label ?? subtipo
}
