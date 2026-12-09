import { api } from '../../../lib/api'
import {
  validateStatusCode,
  type PlanetAlertProps,
  type StatusCodeValidationResult,
} from '../../../shared/lib/status-code-validator'
import { executeBalancedRequest } from '../../reservas/infrastructure/api-load-balancer'
import {
  LIMPIEZA_VERIFICACIONES_OPTIONS,
  type ProcesoOperativoInput,
  type TipoProceso,
} from '../domain/proceso-operativo'

const OPERATIONAL_PROCESSES_ENDPOINT = '/api/v1/operational-processes'

export type ApiProcessType =
  | 'cleaning'
  | 'laundry'
  | 'maintenance'
  | 'room_damage'
  | 'laundry_damage'

export interface OperationalProcessPayload {
  process_type: ApiProcessType
  room_id?: string
  responsible_id?: string
  priority: 'low' | 'medium' | 'high'
  status: 'completed'
  time_spent_minutes?: number
  description: string
  steps?: string[]
  observations?: string
  evidence_photo_url?: string
  details: Record<string, unknown>
}

export interface SubmitOperationalProcessResult {
  ok: boolean
  validation: StatusCodeValidationResult
  alertProps: PlanetAlertProps
  data?: unknown
}

const PROCESS_TYPE_MAP: Record<TipoProceso, ApiProcessType> = {
  limpieza: 'cleaning',
  lavanderia: 'laundry',
  mantenimiento: 'maintenance',
  dano_habitaciones: 'room_damage',
  dano_lavanderia: 'laundry_damage',
}

const PRIORITY_MAP: Record<ProcesoOperativoInput['prioridad'], 'low' | 'medium' | 'high'> = {
  baja: 'low',
  media: 'medium',
  alta: 'high',
  urgente: 'high',
}

const CLEANING_TYPE_MAP: Record<string, string> = {
  de_salida: 'checkout',
  de_estadia: 'stay',
  profunda: 'deep',
}

const CHECKLIST_ITEM_MAP: Record<string, string> = {
  cama: 'bed',
  ropa_de_cama: 'bed_linen',
  bano: 'bathroom',
  pisos_y_superficies: 'floors_and_surfaces',
  amenities_repuestos: 'amenities_restocked',
  minibar_revisado: 'minibar_checked',
  basura_retirada: 'trash_removed',
}

const LAUNDRY_TYPE_MAP: Record<string, string> = {
  sabanas: 'sheets',
  lavado: 'washing',
  secado: 'drying',
  planchado: 'ironing',
  entregado: 'delivered',
}

const MAINTENANCE_CATEGORY_MAP: Record<string, string> = {
  electrico: 'electrical',
  plomeria: 'plumbing',
  aire_acondicionado: 'air_conditioning',
  mobiliario: 'furniture',
  otros: 'other',
}

const AFFECTED_ELEMENT_MAP: Record<string, string> = {
  televisor: 'television',
  aire_acondicionado: 'air_conditioning',
  cerradura: 'lock',
  mobiliario: 'furniture',
  bano: 'bathroom',
  grifo: 'faucet',
  otros: 'other',
}

const SEVERITY_MAP: Record<string, string> = {
  leve: 'minor',
  moderado: 'moderate',
  grave: 'severe',
}

const EQUIPMENT_AREA_MAP: Record<string, string> = {
  lavadora_1: 'washer_1',
  lavadora_2: 'washer_2',
  secadora_2: 'dryer_2',
  plancha_industrial: 'industrial_iron',
  area_clasificacion: 'sorting_area',
}

const LAUNDRY_CAUSE_MAP: Record<string, string> = {
  mancha: 'stain',
  rotura: 'tear',
  decoloracion: 'discoloration',
  perdida: 'loss',
  otra: 'other',
}

const LAUNDRY_STAGE_MAP: Record<string, string> = {
  lavado: 'washing',
  secado: 'drying',
  planchado: 'ironing',
  transporte: 'transport',
  otra: 'other',
}

function parseOptionalNumber(raw?: string): number | undefined {
  if (!raw || raw.trim() === '') return undefined
  const num = Number(raw.trim())
  return Number.isFinite(num) ? num : undefined
}

function extractSteps(description: string): string[] | undefined {
  const lines = description
    .split(/\r?\n|;/)
    .map((part) => part.trim())
    .filter(Boolean)
  return lines.length > 0 ? lines : undefined
}

function buildProcessDetails(
  processType: ApiProcessType,
  input: ProcesoOperativoInput,
): Record<string, unknown> {
  switch (processType) {
    case 'cleaning': {
      const checked = new Set(input.limpiezaDetalle?.verificaciones ?? [])
      return {
        cleaning_type: CLEANING_TYPE_MAP[input.subtipo ?? ''] ?? 'checkout',
        checklist: LIMPIEZA_VERIFICACIONES_OPTIONS.map((opt) => ({
          item: CHECKLIST_ITEM_MAP[opt.value] ?? opt.value,
          checked: checked.has(opt.value),
        })),
      }
    }
    case 'laundry': {
      const details: Record<string, unknown> = {
        laundry_type: LAUNDRY_TYPE_MAP[input.subtipo ?? ''] ?? 'sheets',
      }
      if (input.habitacionId) {
        details.origin_room_id = input.habitacionId
      }
      return details
    }
    case 'maintenance': {
      const cost = parseOptionalNumber(input.costoEstimado)
      return {
        category: MAINTENANCE_CATEGORY_MAP[input.subtipo ?? ''] ?? 'other',
        maintenance_type:
          input.modalidadMantenimiento === 'correctivo'
            ? 'corrective'
            : 'preventive',
        block_room: Boolean(input.requiereBloqueoHabitacion),
        ...(cost !== undefined ? { estimated_cost_cop: cost } : {}),
      }
    }
    case 'room_damage': {
      const cost = parseOptionalNumber(input.costoEstimado)
      const elemento = input.danoHabitacionesDetalle?.elemento ?? ''
      return {
        affected_element: AFFECTED_ELEMENT_MAP[elemento] ?? 'other',
        severity: SEVERITY_MAP[input.subtipo ?? ''] ?? 'moderate',
        create_maintenance_order: Boolean(
          input.danoHabitacionesDetalle?.crearOrdenMantenimiento,
        ),
        ...(cost !== undefined ? { estimated_cost_cop: cost } : {}),
      }
    }
    case 'laundry_damage': {
      const d = input.danoLavanderia
      const quantity = parseOptionalNumber(d?.cantidad)
      const operatingCost = parseOptionalNumber(d?.costoOperacion)
      return {
        equipment_or_area:
          EQUIPMENT_AREA_MAP[d?.equipoArea ?? ''] ?? 'area_clasificacion',
        affected_items: d?.articulosAfectados?.trim() ?? '',
        ...(quantity !== undefined ? { quantity } : {}),
        cause: LAUNDRY_CAUSE_MAP[d?.causa ?? ''] ?? 'other',
        stage_where_occurred: LAUNDRY_STAGE_MAP[d?.etapa ?? ''] ?? 'other',
        ...(operatingCost !== undefined
          ? { operating_cost_cop: operatingCost }
          : {}),
      }
    }
  }
}

export function buildOperationalProcessPayload(
  input: ProcesoOperativoInput,
): OperationalProcessPayload {
  const processType = PROCESS_TYPE_MAP[input.tipo]
  const includeTopLevelRoom =
    processType === 'cleaning' ||
    processType === 'maintenance' ||
    processType === 'room_damage'
  const roomId = (input.habitacionId || input.habitacionIds?.[0] || '').trim()
  const timeSpent = parseOptionalNumber(input.limpiezaDetalle?.tiempoEmpleado)
  const observations = input.observaciones?.trim()
  const firstEvidence = input.evidencias?.[0]
  const evidenceUrl = firstEvidence?.publicUrl || firstEvidence?.dataUrl
  const description = input.descripcion.trim()

  return {
    process_type: processType,
    ...(includeTopLevelRoom && roomId ? { room_id: roomId } : {}),
    ...(input.responsableId ? { responsible_id: input.responsableId } : {}),
    priority: PRIORITY_MAP[input.prioridad],
    status: 'completed',
    ...(timeSpent !== undefined ? { time_spent_minutes: timeSpent } : {}),
    description,
    ...(extractSteps(description) ? { steps: extractSteps(description) } : {}),
    ...(observations ? { observations } : {}),
    ...(evidenceUrl ? { evidence_photo_url: evidenceUrl } : {}),
    details: buildProcessDetails(processType, input),
  }
}

function toFriendlyAlertProps(
  validation: StatusCodeValidationResult,
  responseData?: unknown,
): PlanetAlertProps {
  if (validation.alertProps) {
    return validation.alertProps
  }

  if (validation.isValid) {
    return {
      variant: 'success',
      planet: 'earth',
      title: 'Proceso operativo registrado',
      message:
        '¡Excelente! Tu proceso operativo quedó registrado con éxito y el equipo ya puede consultarlo.',
    }
  }

  const serverDetail =
    responseData &&
    typeof responseData === 'object' &&
    'message' in responseData &&
    typeof (responseData as { message?: unknown }).message === 'string'
      ? (responseData as { message: string }).message
      : null

  return {
    variant: validation.variant,
    planet: validation.planet,
    title: validation.title ?? 'Aviso del servidor',
    message:
      serverDetail ??
      validation.message ??
      'Tus datos siguen seguros. Inténtalo de nuevo en unos segundos.',
  }
}

export async function submitOperationalProcess(
  input: ProcesoOperativoInput,
): Promise<SubmitOperationalProcessResult> {
  const payload = buildOperationalProcessPayload(input)

  try {
    const response = await executeBalancedRequest(() =>
      api.post<unknown>(OPERATIONAL_PROCESSES_ENDPOINT, payload, {
        validateStatus: () => true,
      }),
    )

    const validation = validateStatusCode(response.status)
    return {
      ok: validation.isValid,
      validation,
      alertProps: toFriendlyAlertProps(validation, response.data),
      data: response.data,
    }
  } catch (error) {
    console.error('[operational-process-api] Error al enviar proceso:', error)
    const validation = validateStatusCode(0)
    return {
      ok: false,
      validation,
      alertProps: toFriendlyAlertProps(validation),
    }
  }
}
