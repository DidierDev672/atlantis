import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { PlanetAlertProps } from '../../../shared/lib/status-code-validator'
import type { DropdownOption } from '../../recursos/domain/dropdown'
import { submitOperationalProcess } from '../infrastructure/operational-process-api'
import {
  PROCESO_FORM_SCHEMAS,
  SUBTIPO_SECTION_CONFIG,
  validateProcesoInput,
  type DanoHabitacionesInput,
  type DanoLavanderiaInput,
  type EvidenciaFoto,
  type LavanderiaInput,
  type LimpiezaInput,
  type ModalidadMantenimiento,
  type PrioridadProceso,
  type ProcesoOperativoInput,
  type ProcesoValidationErrors,
  type TipoProceso,
} from '../domain/proceso-operativo'

const INITIAL_DANO_LAVANDERIA: DanoLavanderiaInput = {
  equipoArea: '',
  articulosAfectados: '',
  cantidad: '',
  causa: 'mancha',
  etapa: 'lavado',
  costoOperacion: '',
}

const INITIAL_LIMPIEZA_DETALLE: LimpiezaInput = {
  verificaciones: [],
  tiempoEmpleado: '',
}

const INITIAL_LAVANDERIA_DETALLE: LavanderiaInput = {
  cantidad: '',
  etapa: 'clasificacion',
  origen: 'habitacion',
}

const INITIAL_DANO_HABITACIONES: DanoHabitacionesInput = {
  elemento: '',
  causaProbable: 'desconocido',
  crearOrdenMantenimiento: true,
}

function defaultSubtipoFor(tipo: TipoProceso): string {
  if (tipo === 'dano_lavanderia') return ''
  return SUBTIPO_SECTION_CONFIG[tipo].options[0]?.value ?? ''
}

export function useProcesoForm(params: {
  initialTipo: TipoProceso
  habitacionOptions: ReadonlyArray<DropdownOption>
  onCreateProceso: (input: ProcesoOperativoInput) => void
}) {
  const { initialTipo, habitacionOptions, onCreateProceso } = params
  const [tipo, setTipo] = useState<TipoProceso>(initialTipo)
  const [subtipo, setSubtipo] = useState<string>(() => defaultSubtipoFor(initialTipo))
  const [modalidadMantenimiento, setModalidadMantenimiento] =
    useState<ModalidadMantenimiento>('preventivo')
  const [danoHabitaciones, setDanoHabitaciones] = useState<DanoHabitacionesInput>(
    INITIAL_DANO_HABITACIONES,
  )
  const [danoLavanderia, setDanoLavanderia] = useState<DanoLavanderiaInput>(
    INITIAL_DANO_LAVANDERIA,
  )
  const [limpiezaDetalle, setLimpiezaDetalle] = useState<LimpiezaInput>(
    INITIAL_LIMPIEZA_DETALLE,
  )
  const [lavanderiaDetalle, setLavanderiaDetalle] = useState<LavanderiaInput>(
    INITIAL_LAVANDERIA_DETALLE,
  )
  const [prioridad, setPrioridad] = useState<PrioridadProceso>('media')
  const [titulo, setTitulo] = useState('')
  const [selectedHabitacionIds, setSelectedHabitacionIds] = useState<string[]>([])
  const [responsableId, setResponsableId] = useState('')
  const [responsable, setResponsable] = useState('')
  const [costoEstimado, setCostoEstimado] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [evidencias, setEvidencias] = useState<EvidenciaFoto[]>([])
  const [requiereBloqueo, setRequiereBloqueo] = useState(false)
  const [errors, setErrors] = useState<ProcesoValidationErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [apiAlert, setApiAlert] = useState<PlanetAlertProps | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const resetForm = (keepTipo = true) => {
    const nextTipo = keepTipo ? tipo : 'limpieza'
    if (!keepTipo) setTipo(nextTipo)
    setSubtipo(defaultSubtipoFor(nextTipo))
    setModalidadMantenimiento('preventivo')
    setDanoHabitaciones(INITIAL_DANO_HABITACIONES)
    setDanoLavanderia(INITIAL_DANO_LAVANDERIA)
    setLavanderiaDetalle(INITIAL_LAVANDERIA_DETALLE)
    setLimpiezaDetalle(INITIAL_LIMPIEZA_DETALLE)
    setPrioridad('media')
    setTitulo('')
    setSelectedHabitacionIds([])
    setResponsableId('')
    setResponsable('')
    setCostoEstimado('')
    setDescripcion('')
    setObservaciones('')
    setEvidencias([])
    setRequiereBloqueo(false)
    setErrors({})
  }

  const handleChangeTipo = (nextTipo: TipoProceso) => {
    setTipo(nextTipo)
    setSubtipo(defaultSubtipoFor(nextTipo))
    if (prioridad === 'urgente') setPrioridad('alta')
    setErrors((prev) => ({
      ...prev,
      tipo: undefined,
      cantidad: undefined,
      cantidadLavanderia: undefined,
      costoReposicion: undefined,
      tiempoEmpleado: undefined,
    }))
  }

  const clearError = (field: keyof ProcesoValidationErrors) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
  }

  const selectedHabitacionLabels = useMemo(() => {
    const labelMap = new Map(habitacionOptions.map((opt) => [opt.value, opt.label]))
    return selectedHabitacionIds.map((id) => labelMap.get(id) ?? id)
  }, [habitacionOptions, selectedHabitacionIds])

  const schema = PROCESO_FORM_SCHEMAS[tipo]
  const isLaundryDamage = tipo === 'dano_lavanderia'
  const isMaintenance = tipo === 'mantenimiento'
  const isRoomDamage = tipo === 'dano_habitaciones'

  const clearApiAlert = () => setApiAlert(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setApiAlert(null)

    const resolvedTitulo = titulo.trim() || schema.title

    const payload: ProcesoOperativoInput = {
      tipo,
      subtipo: isLaundryDamage ? undefined : subtipo,
      modalidadMantenimiento: isMaintenance ? modalidadMantenimiento : undefined,
      danoHabitacionesDetalle: isRoomDamage ? danoHabitaciones : undefined,
      danoLavanderia: isLaundryDamage ? danoLavanderia : undefined,
      lavanderiaDetalle: tipo === 'lavanderia' ? lavanderiaDetalle : undefined,
      limpiezaDetalle: tipo === 'limpieza' ? limpiezaDetalle : undefined,
      prioridad,
      titulo: resolvedTitulo,
      habitacionId: selectedHabitacionIds[0],
      habitacionLabel: selectedHabitacionLabels.join(', '),
      habitacionIds: selectedHabitacionIds,
      habitacionLabels: selectedHabitacionLabels,
      responsableId,
      responsable,
      costoEstimado: schema.showCosto && !isLaundryDamage ? costoEstimado : '',
      descripcion,
      observaciones,
      evidencias,
      requiereBloqueoHabitacion: requiereBloqueo,
    }

    const nextErrors = validateProcesoInput(payload)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      const result = await submitOperationalProcess(payload)
      if (!mountedRef.current) return
      setApiAlert(result.alertProps)
      if (result.ok) {
        onCreateProceso(payload)
        resetForm(true)
      }
    } finally {
      if (mountedRef.current) {
        setSubmitting(false)
      }
    }
  }

  return {
    tipo,
    subtipo,
    setSubtipo,
    modalidadMantenimiento,
    setModalidadMantenimiento,
    danoHabitaciones,
    setDanoHabitaciones,
    danoLavanderia,
    setDanoLavanderia,
    limpiezaDetalle,
    setLimpiezaDetalle,
    lavanderiaDetalle,
    setLavanderiaDetalle,
    prioridad,
    setPrioridad,
    titulo,
    setTitulo,
    selectedHabitacionIds,
    setSelectedHabitacionIds,
    responsableId,
    setResponsableId,
    setResponsable,
    costoEstimado,
    setCostoEstimado,
    descripcion,
    setDescripcion,
    observaciones,
    setObservaciones,
    evidencias,
    setEvidencias,
    requiereBloqueo,
    setRequiereBloqueo,
    errors,
    submitting,
    apiAlert,
    clearApiAlert,
    schema,
    isMaintenance,
    handleChangeTipo,
    clearError,
    handleSubmit,
  }
}
