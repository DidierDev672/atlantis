export type TipoProceso =
  | 'limpieza'
  | 'lavanderia'
  | 'mantenimiento'
  | 'dano_habitaciones'
  | 'dano_lavanderia'
export type PrioridadProceso = 'baja' | 'media' | 'alta' | 'urgente'
export type EstadoProceso = 'pendiente' | 'en_proceso' | 'completado'

export type EquipoAreaLavanderia =
  | 'lavadora_1'
  | 'lavadora_2'
  | 'secadora_2'
  | 'plancha_industrial'
  | 'area_clasificacion'
export type CausaDanoLavanderia =
  | 'mancha'
  | 'rotura'
  | 'decoloracion'
  | 'perdida'
  | 'otra'
export type EtapaDanoLavanderia =
  | 'lavado'
  | 'secado'
  | 'planchado'
  | 'transporte'
  | 'otra'

export interface DanoLavanderiaDetalle {
  equipoArea?: EquipoAreaLavanderia
  articulosAfectados?: string
  cantidad?: number
  causa?: CausaDanoLavanderia
  etapa?: EtapaDanoLavanderia
  costoOperacion?: number
  costoReposicion?: number
}

export interface DanoLavanderiaInput {
  equipoArea: EquipoAreaLavanderia | ''
  articulosAfectados: string
  cantidad: string
  causa: CausaDanoLavanderia | ''
  etapa: EtapaDanoLavanderia | ''
  costoOperacion: string
}

export type ElementoDanoHabitacion =
  | 'televisor'
  | 'aire_acondicionado'
  | 'cerradura'
  | 'mobiliario'
  | 'bano'
  | 'grifo'
  | 'otros'
export type CausaProbableDano = 'desgaste' | 'huesped' | 'desconocido'

export interface DanoHabitacionesDetalle {
  elemento?: ElementoDanoHabitacion
  causaProbable?: CausaProbableDano
  crearOrdenMantenimiento?: boolean
}

export interface DanoHabitacionesInput {
  elemento: ElementoDanoHabitacion | ''
  causaProbable: CausaProbableDano | ''
  crearOrdenMantenimiento: boolean | null
}

export type ModalidadMantenimiento = 'preventivo' | 'correctivo'

export type EtapaLavanderia =
  | 'clasificacion'
  | 'lavado'
  | 'secado'
  | 'planchado'
  | 'entregado'
export type OrigenLavanderia = 'habitacion' | 'servicio_habitaciones'

export interface LavanderiaDetalle {
  cantidad?: number
  etapa?: EtapaLavanderia
  origen?: OrigenLavanderia
}

export interface LavanderiaInput {
  cantidad: string
  etapa: EtapaLavanderia | ''
  origen: OrigenLavanderia | ''
}

export interface LimpiezaDetalle {
  verificaciones: string[]
  tiempoEmpleado?: string
}

export interface LimpiezaInput {
  verificaciones: string[]
  tiempoEmpleado: string
}

export interface EvidenciaFoto {
  id: string
  name: string
  /** Referencia ligera de tamaño aproximado en bytes */
  sizeBytes?: number
  /** URL pública permanente en Supabase Storage */
  publicUrl?: string
  /** Ruta interna en el bucket de Supabase para limpieza */
  storagePath?: string
  /** Data URL opcional (en persistencia local se omiten cadenas Base64 pesadas) */
  dataUrl?: string
}

export interface ProcesoOperativo {
  id: string
  tipo: TipoProceso
  subtipo?: string
  modalidadMantenimiento?: ModalidadMantenimiento
  danoHabitacionesDetalle?: DanoHabitacionesDetalle
  danoLavanderia?: DanoLavanderiaDetalle
  lavanderiaDetalle?: LavanderiaDetalle
  limpiezaDetalle?: LimpiezaDetalle
  titulo: string
  descripcion: string
  observaciones?: string
  evidencias?: EvidenciaFoto[]
  habitacionId?: string
  habitacionLabel?: string
  habitacionIds?: string[]
  habitacionLabels?: string[]
  prioridad: PrioridadProceso
  responsableId?: string
  responsable?: string
  costoEstimado?: number
  requiereBloqueoHabitacion: boolean
  estado: EstadoProceso
  creadoPor: string
  creadoEn: string
}

export interface ProcesoOperativoInput {
  tipo: TipoProceso
  subtipo?: string
  modalidadMantenimiento?: ModalidadMantenimiento
  danoHabitacionesDetalle?: DanoHabitacionesInput
  danoLavanderia?: DanoLavanderiaInput
  lavanderiaDetalle?: LavanderiaInput
  limpiezaDetalle?: LimpiezaInput
  titulo: string
  descripcion: string
  observaciones?: string
  evidencias?: EvidenciaFoto[]
  habitacionId?: string
  habitacionLabel?: string
  habitacionIds?: string[]
  habitacionLabels?: string[]
  prioridad: PrioridadProceso
  responsableId?: string
  responsable?: string
  costoEstimado?: string
  requiereBloqueoHabitacion: boolean
}

export interface ProcesoValidationErrors {
  tipo?: string
  habitacionId?: string
  titulo?: string
  descripcion?: string
  costoEstimado?: string
  cantidad?: string
  cantidadLavanderia?: string
  costoReposicion?: string
  tiempoEmpleado?: string
}

export interface IProcesoRepository {
  list(): ProcesoOperativo[]
  create(input: ProcesoOperativoInput, creadoPor: string): ProcesoOperativo
  updateStatus(id: string, estado: EstadoProceso): ProcesoOperativo | null
  remove(id: string): void
}

export interface SubtipoOption {
  value: string
  label: string
}

export const SUBTIPO_SECTION_CONFIG: Record<
  Exclude<TipoProceso, 'dano_lavanderia'>,
  { label: string; options: ReadonlyArray<SubtipoOption> }
> = {
  limpieza: {
    label: 'Tipo de limpieza',
    options: [
      { value: 'de_salida', label: 'De salida' },
      { value: 'de_estadia', label: 'De estadía' },
      { value: 'profunda', label: 'Profunda' },
    ],
  },
  lavanderia: {
    label: 'Tipo de lavandería',
    options: [
      { value: 'sabanas', label: 'Sábanas' },
      { value: 'lavado', label: 'Lavado' },
      { value: 'secado', label: 'Secado' },
      { value: 'planchado', label: 'Planchado' },
      { value: 'entregado', label: 'Entregado' },
    ],
  },
  mantenimiento: {
    label: 'Especialidad de mantenimiento',
    options: [
      { value: 'electrico', label: 'Eléctrico' },
      { value: 'plomeria', label: 'Plomería' },
      { value: 'aire_acondicionado', label: 'Aire acondicionado' },
      { value: 'mobiliario', label: 'Mobiliario' },
      { value: 'otros', label: 'Otros' },
    ],
  },
  dano_habitaciones: {
    label: 'Gravedad',
    options: [
      { value: 'leve', label: 'Leve' },
      { value: 'moderado', label: 'Moderado' },
      { value: 'grave', label: 'Grave' },
    ],
  },
}

export function validateProcesoInput(
  input: ProcesoOperativoInput,
): ProcesoValidationErrors {
  const errors: ProcesoValidationErrors = {}

  if (!input.tipo) {
    errors.tipo = 'Selecciona el tipo de proceso.'
  }

  const requiresRoom =
    input.tipo === 'limpieza' ||
    input.tipo === 'mantenimiento' ||
    input.tipo === 'dano_habitaciones'
  const roomId = (input.habitacionId || input.habitacionIds?.[0] || '').trim()
  if (requiresRoom && !roomId) {
    errors.habitacionId = 'Selecciona una habitación válida para registrar este proceso.'
  }

  const titulo = input.titulo.trim()
  if (!titulo) {
    errors.titulo = 'El título del proceso es obligatorio.'
  } else if (titulo.length < 4) {
    errors.titulo = 'El título debe tener al menos 4 caracteres.'
  } else if (titulo.length > 90) {
    errors.titulo = 'El título no puede superar los 90 caracteres.'
  }

  const descripcion = input.descripcion.trim()
  if (!descripcion) {
    errors.descripcion = 'Describe las acciones o hallazgos del proceso.'
  } else if (descripcion.length < 8) {
    errors.descripcion = 'La descripción debe tener al menos 8 caracteres.'
  } else if (descripcion.length > 400) {
    errors.descripcion = 'La descripción no puede superar los 400 caracteres.'
  }

  if (input.costoEstimado && input.costoEstimado.trim() !== '') {
    const parsed = Number(input.costoEstimado)
    if (!Number.isFinite(parsed) || parsed < 0) {
      errors.costoEstimado = 'Ingresa un costo estimado válido (0 o mayor).'
    }
  }

  if (input.tipo === 'dano_lavanderia' && input.danoLavanderia) {
    const rawQty = input.danoLavanderia.cantidad.trim()
    if (rawQty !== '') {
      const qty = Number(rawQty)
      if (!Number.isFinite(qty) || qty < 1 || !Number.isInteger(qty)) {
        errors.cantidad = 'Ingresa una cantidad entera mayor a 0.'
      }
    }
    const rawOp = input.danoLavanderia.costoOperacion.trim()
    if (rawOp !== '') {
      const op = Number(rawOp)
      if (!Number.isFinite(op) || op < 0) {
        errors.costoReposicion = 'Ingresa un costo de operación válido (0 o mayor).'
      }
    }
  }

  if (input.tipo === 'limpieza' && input.limpiezaDetalle) {
    const rawTiempo = input.limpiezaDetalle.tiempoEmpleado.trim()
    if (rawTiempo !== '') {
      const mins = Number(rawTiempo)
      if (!Number.isFinite(mins) || mins < 1) {
        errors.tiempoEmpleado =
          'Ingresa un tiempo empleado válido en minutos (mayor a 0).'
      }
    }
  }

  if (input.tipo === 'lavanderia' && input.lavanderiaDetalle) {
    const rawQty = input.lavanderiaDetalle.cantidad.trim()
    if (rawQty !== '') {
      const qty = Number(rawQty)
      if (!Number.isFinite(qty) || qty < 1 || !Number.isInteger(qty)) {
        errors.cantidadLavanderia = 'Ingresa una cantidad entera mayor a 0.'
      }
    }
  }

  return errors
}

export * from './proceso-operativo-schemas'
