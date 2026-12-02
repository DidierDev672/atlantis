import { readAuthTokenEmail } from '../../../shared/auth-storage'
import {
  validateStatusCode,
  type StatusCodeValidationResult,
} from '../../../shared/lib/status-code-validator'
import { RecepcionApiError } from './recepcion-error'
import {
  formatToIsoUtc,
  getDefaultCheckInDateTime,
  getDefaultCheckOutDateTime,
  normalizeMetodoPago,
  PAYMENT_METHOD_BACKEND_MAP,
  STATUS_BACKEND_MAP,
  type AssignedReservaReceptionContext,
  type CamaInfo,
  type EdificioInfo,
  type HabitacionInfo,
  type Recepcion,
  type RecepcionInput,
  type RecepcionPayload,
  type RecepcionUpdatePayload,
  type ReservaInfo,
} from './recepcion'

export interface RecepcionFormCatalogs {
  camas: CamaInfo[]
  habitaciones: HabitacionInfo[]
  edificios: EdificioInfo[]
  reservas: ReservaInfo[]
}

/**
 * Obtiene el email del usuario autenticado desde el almacén compartido de sesión.
 */
export function getCreatedByFromLocalStorage(): string {
  try {
    const email = readAuthTokenEmail()
    return email && email !== 'user_system' ? email : 'recepcion@nexora.com'
  } catch {
    return 'recepcion@nexora.com'
  }
}

export function createInitialRecepcionFormValues(
  initialReservaId = ''
): RecepcionInput {
  return {
    sedeId: '',
    edificioId: '',
    habitacionId: '',
    camaId: '',
    reservaId: initialReservaId,
    huespedId: '',
    huespedIds: [],
    checkIn: getDefaultCheckInDateTime(),
    checkOut: getDefaultCheckOutDateTime(),
    metodoPago: 'efectivo',
    depositoGarantia: '50000',
    estado: 'progreso',
    observaciones: '',
  }
}

import {
  mapCamaOptions,
  mapEdificioOptions,
  mapHabitacionOptions,
  mapHuespedOptions,
  mapReservaDropdownOptions,
  mapSedeOptions,
  buildReservaOptionDescriptor,
  filterActiveReservasForCheckIn,
  formatReservaDateShort,
} from './recepcion-option-mappers'

export {
  buildReservaOptionDescriptor,
  filterActiveReservasForCheckIn,
  formatReservaDateShort,
  mapCamaOptions,
  mapEdificioOptions,
  mapHabitacionOptions,
  mapHuespedOptions,
  mapReservaDropdownOptions,
  mapSedeOptions,
}

/**
 * Convierte una fecha ISO (UTC o local) al formato local `YYYY-MM-DDTHH:mm`
 * requerido por inputs `<input type="datetime-local" />`.
 */
export function formatIsoToLocalDateTimeInput(dateStr?: string): string {
  if (!dateStr) return ''
  try {
    const parsed = new Date(dateStr)
    if (isNaN(parsed.getTime())) {
      return dateStr.slice(0, 16)
    }
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
    return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(
      parsed.getDate()
    )}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`
  } catch {
    return dateStr.slice(0, 16)
  }
}

/**
 * Función pura de transición de estado para actualizar jerarquía y autocompletados
 * sin provocar efectos secundarios dentro del updater de React.
 */
export function applyRecepcionFieldUpdate(
  prev: RecepcionInput,
  field: keyof RecepcionInput,
  value: string | number | string[],
  catalogs: RecepcionFormCatalogs
): RecepcionInput {
  const next: RecepcionInput = { ...prev, [field]: value }

  if (field === 'huespedIds') {
    const arr = Array.isArray(value) ? (value as string[]) : []
    next.huespedIds = arr
    next.huespedId = arr[0] || ''
    return next
  }

  if (field === 'huespedId') {
    const strVal = String(value)
    next.huespedId = strVal
    if (strVal && (!next.huespedIds || next.huespedIds.length === 0)) {
      next.huespedIds = [strVal]
    }
    return next
  }

  if (field === 'metodoPago') {
    next.metodoPago = normalizeMetodoPago(String(value))
    return next
  }

  if (field === 'sedeId') {
    next.edificioId = ''
    next.habitacionId = ''
    next.camaId = ''
    return next
  }

  if (field === 'edificioId') {
    next.habitacionId = ''
    next.camaId = ''
    return next
  }

  if (field === 'habitacionId') {
    const roomIdStr = String(value)
    const matchingCamas = catalogs.camas.filter((c) => c.room_id === roomIdStr)
    next.camaId = matchingCamas.length > 0 ? matchingCamas[0].id : ''

    const selectedRoom = catalogs.habitaciones.find((h) => h.id === roomIdStr)
    if (selectedRoom?.building_id) {
      next.edificioId = selectedRoom.building_id
      const selectedBuilding = catalogs.edificios.find(
        (e) => e.id === selectedRoom.building_id
      )
      if (selectedBuilding?.headquarters_id) {
        next.sedeId = selectedBuilding.headquarters_id
      }
    }
    return next
  }

  if (field === 'reservaId') {
    const found = catalogs.reservas.find((r) => r.id === value)
    if (!found) return next

    const resolvedPersonIds =
      Array.isArray(found.personIds) && found.personIds.length > 0
        ? found.personIds
        : found.personId
          ? [found.personId]
          : []

    next.huespedIds = resolvedPersonIds
    next.huespedId = resolvedPersonIds[0] || found.personId || ''

    if (found.roomId) {
      next.habitacionId = found.roomId
      const matchingRoom = catalogs.habitaciones.find(
        (h) => h.id === found.roomId
      )
      if (matchingRoom?.building_id) {
        next.edificioId = matchingRoom.building_id
        const matchingBld = catalogs.edificios.find(
          (e) => e.id === matchingRoom.building_id
        )
        if (matchingBld?.headquarters_id) {
          next.sedeId = matchingBld.headquarters_id
        }
      }
      const matchingCamas = catalogs.camas.filter(
        (c) => c.room_id === found.roomId
      )
      if (matchingCamas.length > 0) {
        next.camaId = matchingCamas[0].id
      }
    }

    if (found.checkInDate) {
      next.checkIn = formatIsoToLocalDateTimeInput(found.checkInDate)
    }
    if (found.checkOutDate) {
      next.checkOut = formatIsoToLocalDateTimeInput(found.checkOutDate)
    }
  }

  return next
}

export function buildRecepcionPayload(values: RecepcionInput): RecepcionPayload {
  const cleanDeposit = Number(
    values.depositoGarantia.toString().replace(',', '.').trim()
  )
  const backendPayment = PAYMENT_METHOD_BACKEND_MAP[values.metodoPago] || 'cash'
  const backendStatus = STATUS_BACKEND_MAP[values.estado] || 'progress'
  const createdByEmail = getCreatedByFromLocalStorage()

  const personIds =
    Array.isArray(values.huespedIds) && values.huespedIds.length > 0
      ? values.huespedIds
      : values.huespedId
        ? [values.huespedId]
        : []

  return {
    room_id: values.habitacionId,
    reservation_id: values.reservaId,
    person_ids: personIds,
    check_in_date: formatToIsoUtc(values.checkIn),
    check_out_date: formatToIsoUtc(values.checkOut),
    payment_method: backendPayment,
    security_deposit: isNaN(cleanDeposit) ? 0 : cleanDeposit,
    remarks: values.observaciones?.trim() || '',
    status: backendStatus,
    created_by: createdByEmail,
  }
}

export function buildRecepcionUpdatePayload(
  values: RecepcionInput,
  ctx?: AssignedReservaReceptionContext
): RecepcionUpdatePayload {
  const checkInDate = formatToIsoUtc(values.checkIn)
  const checkOutDate = formatToIsoUtc(values.checkOut)
  const personId =
    values.huespedId ||
    values.huespedIds?.[0] ||
    ctx?.personId ||
    ctx?.personIds?.[0] ||
    ''
  const backendState =
    STATUS_BACKEND_MAP[values.estado] ||
    (values.estado?.toLowerCase() === 'finalizada' ? 'completed' : values.estado) ||
    'canceled'
  const numberOfGuests =
    ctx?.numberOfGuests ||
    (Array.isArray(values.huespedIds) && values.huespedIds.length > 0
      ? values.huespedIds.length
      : 1)
  const totalPrice = typeof ctx?.totalPrice === 'number' ? ctx.totalPrice : 0

  return {
    room_id: values.habitacionId || ctx?.roomId || '',
    person_id: personId,
    check_in_date: checkInDate,
    check_out_date: checkOutDate,
    number_of_guests: numberOfGuests,
    state: backendState,
    total_price: totalPrice,
  }
}

export function createInitialUpdateRecepcionFormValues(
  ctx: AssignedReservaReceptionContext
): RecepcionInput {
  const personIds =
    Array.isArray(ctx.personIds) && ctx.personIds.length > 0
      ? ctx.personIds
      : []

  return {
    sedeId: '',
    edificioId: '',
    habitacionId: ctx.roomId || '',
    camaId: '',
    reservaId: ctx.reservaId.startsWith('stay-') ? '' : ctx.reservaId,
    huespedId: personIds[0] || '',
    huespedIds: personIds,
    checkIn: ctx.checkInDate
      ? formatIsoToLocalDateTimeInput(ctx.checkInDate)
      : getDefaultCheckInDateTime(),
    checkOut: ctx.checkOutDate
      ? formatIsoToLocalDateTimeInput(ctx.checkOutDate)
      : getDefaultCheckOutDateTime(),
    metodoPago: normalizeMetodoPago(ctx.paymentMethod),
    depositoGarantia:
      typeof ctx.securityDeposit === 'number' && !Number.isNaN(ctx.securityDeposit)
        ? String(ctx.securityDeposit)
        : '50000',
    estado:
      ctx.isCheckInExpired5Days || ctx.initialEstado === 'cancelada'
        ? 'cancelada'
        : ctx.initialEstado || 'finalizada',
    observaciones:
      ctx.isCheckInExpired5Days
        ? ctx.remarks ||
          'Cancelada automáticamente: la fecha de entrada superó el límite de 5 días.'
        : ctx.remarks ?? '',
  }
}

export function mergeCatalogItemsById<T extends { id: string }>(
  incoming: T[],
  existing: T[]
): T[] {
  const byId = new Map(incoming.map((item) => [item.id, item]))
  for (const prev of existing) {
    if (!byId.has(prev.id)) {
      byId.set(prev.id, prev)
    }
  }
  return Array.from(byId.values())
}

export function mergeRoomsPreservingLocation(
  incoming: HabitacionInfo[],
  existing: HabitacionInfo[],
  overrideWithHqRooms?: HabitacionInfo[]
): HabitacionInfo[] {
  const byId = new Map(incoming.map((room) => [room.id, room]))
  for (const prev of existing) {
    if (prev.headquarters_id) {
      byId.set(prev.id, { ...byId.get(prev.id), ...prev })
    }
  }
  if (overrideWithHqRooms) {
    for (const hqRoom of overrideWithHqRooms) {
      byId.set(hqRoom.id, { ...byId.get(hqRoom.id), ...hqRoom })
    }
  }
  return Array.from(byId.values())
}

export function resolveReservaPrefill(
  prev: RecepcionInput,
  initialReservaId: string | undefined,
  catalogs: RecepcionFormCatalogs
): { nextValues: RecepcionInput; notice: string } | null {
  if (!initialReservaId) return null
  const matched = catalogs.reservas.find((r) => r.id === initialReservaId)
  if (!matched) return null
  return {
    nextValues: applyRecepcionFieldUpdate(prev, 'reservaId', matched.id, catalogs),
    notice: `Reserva vinculada: ${matched.guestName}. Ubicación y datos sincronizados automáticamente.`,
  }
}

export function resolveRecepcionSubmitError(err: unknown): {
  validation: StatusCodeValidationResult
  message: string
} {
  const statusCode = err instanceof RecepcionApiError ? err.statusCode : 0
  const validation = validateStatusCode(statusCode)
  const fallbackMessage =
    'No logramos completar el registro en este instante. La información ingresada sigue intacta; por favor verifica los datos e inténtalo nuevamente.'
  const message =
    err instanceof RecepcionApiError
      ? err.serverMessage || validation.message || err.message || fallbackMessage
      : validation.message || fallbackMessage

  return { validation, message }
}

const INACTIVE_STAY_STATUSES = new Set([
  'canceled',
  'cancelled',
  'cancelada',
  'completed',
  'completada',
  'finalizada',
])

export function findMatchedStayForContext(
  stays: Recepcion[],
  ctx: AssignedReservaReceptionContext
): Recepcion | undefined {
  if (ctx.stayId) {
    const byId = stays.find((s) => s.id === ctx.stayId)
    if (byId) return byId
  }
  const cleanResId =
    ctx.reservaId && !ctx.reservaId.startsWith('stay-') ? ctx.reservaId : ''
  if (cleanResId) {
    const byRes = stays.find(
      (s) =>
        s.reservaId === cleanResId &&
        !INACTIVE_STAY_STATUSES.has((s.estado || '').trim().toLowerCase())
    )
    if (byRes) return byRes
  }
  if (ctx.roomId) {
    return stays.find(
      (s) =>
        s.roomId === ctx.roomId &&
        !INACTIVE_STAY_STATUSES.has((s.estado || '').trim().toLowerCase())
    )
  }
  return undefined
}

export function mergeAssignedStayIntoForm(
  prev: RecepcionInput,
  ctx: AssignedReservaReceptionContext,
  matchedStay?: Recepcion
): RecepcionInput {
  const personIds =
    matchedStay?.person_ids && matchedStay.person_ids.length > 0
      ? matchedStay.person_ids
      : matchedStay?.guestId
        ? [matchedStay.guestId]
        : ctx.personIds && ctx.personIds.length > 0
          ? ctx.personIds
          : prev.huespedIds ?? []

  const rawReservaId = matchedStay
    ? (matchedStay.reservaId ?? '')
    : ctx.reservaId
  const cleanReservaId =
    rawReservaId && !rawReservaId.startsWith('stay-') ? rawReservaId : ''

  return {
    ...prev,
    habitacionId: matchedStay?.roomId || ctx.roomId || prev.habitacionId,
    reservaId: cleanReservaId,
    huespedId: personIds[0] || prev.huespedId || '',
    huespedIds: personIds,
    checkIn: matchedStay?.checkIn
      ? formatIsoToLocalDateTimeInput(matchedStay.checkIn)
      : prev.checkIn,
    checkOut: matchedStay?.checkOut
      ? formatIsoToLocalDateTimeInput(matchedStay.checkOut)
      : prev.checkOut,
    metodoPago: matchedStay?.metodoPago
      ? normalizeMetodoPago(matchedStay.metodoPago)
      : prev.metodoPago,
    depositoGarantia:
      typeof matchedStay?.depositoGarantia === 'number' &&
      !Number.isNaN(matchedStay.depositoGarantia)
        ? String(matchedStay.depositoGarantia)
        : prev.depositoGarantia,
    estado:
      ctx.isCheckInExpired5Days || ctx.initialEstado === 'cancelada'
        ? 'cancelada'
        : ctx.initialEstado || 'finalizada',
    observaciones:
      ctx.isCheckInExpired5Days
        ? ctx.remarks ||
          'Cancelada automáticamente: la fecha de entrada superó el límite de 5 días.'
        : prev.observaciones || matchedStay?.observaciones || ctx.remarks || '',
  }
}
