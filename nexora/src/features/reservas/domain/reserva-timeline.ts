import type { ReservaTone } from './reserva-list-types'

export type ReservaTimelineStage =
  | 'programada'
  | 'en_curso'
  | 'proxima_entrega'
  | 'entrega_hoy'
  | 'vencida'
  | 'finalizada'
  | 'cancelada'
  | 'no_show'

export type ReservaNotificationLevel = 'none' | 'info' | 'warning' | 'urgent'

export type ReservaStartDateSource = 'check_in' | 'current_date'

export interface ReservaTimelineStatus {
  isTerminal: boolean
  startDateSource: ReservaStartDateSource
  startReferenceLabel: string
  limitLabel: string
  progressPercent: number
  remainingMs: number
  remainingHours: number
  remainingLabel: string
  stage: ReservaTimelineStage
  stageLabel: string
  tone: ReservaTone
  notificationLevel: ReservaNotificationLevel
  notificationSummary: string
}

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

function parseValidDate(raw?: string | null): Date | null {
  if (!raw) return null
  const parsed = new Date(raw)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function formatShortDateTime(date: Date): string {
  return date.toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatRemainingText(remainingMs: number): string {
  if (remainingMs <= 0) {
    const overdueHours = Math.max(1, Math.round(Math.abs(remainingMs) / HOUR_MS))
    if (overdueHours < 24) {
      return `Límite excedido por ${overdueHours} h`
    }
    const overdueDays = Math.max(1, Math.round(overdueHours / 24))
    return `Límite excedido por ${overdueDays} ${overdueDays === 1 ? 'día' : 'días'}`
  }

  const totalMinutes = Math.ceil(remainingMs / (60 * 1000))
  if (totalMinutes < 60) {
    return `Faltan ${Math.max(1, totalMinutes)} min para entrega`
  }

  const hours = Math.ceil(remainingMs / HOUR_MS)
  if (hours <= 24) {
    return `Faltan ${hours} h para entrega`
  }

  const days = Math.ceil(remainingMs / DAY_MS)
  return `Faltan ${days} ${days === 1 ? 'día' : 'días'} para entrega`
}

/**
 * Evalúa el estado temporal de una reserva a partir de su fecha de entrada,
 * fecha de salida (límite final) y la fecha actual:
 * - Si la fecha de entrada coincide con el día actual, el inicio es la entrada.
 * - Si la fecha de entrada es diferente a la actual, la fecha actual inicia el estado.
 * - A medida que el inicio/fecha actual se acerca a la fecha de salida, escala el estado
 *   y el nivel de notificación para el recepcionista.
 */
export function evaluateReservaTimelineState(params: {
  checkInDate?: string
  checkOutDate?: string
  rawState?: string
  now?: Date
}): ReservaTimelineStatus {
  const now = params.now ?? new Date()
  const normState = (params.rawState || '').trim().toLowerCase()

  if (
    normState === 'canceled' ||
    normState === 'cancelada' ||
    normState === 'cancelled'
  ) {
    return {
      isTerminal: true,
      startDateSource: 'current_date',
      startReferenceLabel: 'Reserva cancelada',
      limitLabel: 'Sin vigencia',
      progressPercent: 0,
      remainingMs: 0,
      remainingHours: 0,
      remainingLabel: 'Cancelada',
      stage: 'cancelada',
      stageLabel: 'Cancelada',
      tone: 'red',
      notificationLevel: 'none',
      notificationSummary: '',
    }
  }

  if (
    normState === 'completed' ||
    normState === 'completada' ||
    normState === 'finalizada'
  ) {
    return {
      isTerminal: true,
      startDateSource: 'current_date',
      startReferenceLabel: 'Estadía cerrada',
      limitLabel: 'Entregada',
      progressPercent: 100,
      remainingMs: 0,
      remainingHours: 0,
      remainingLabel: 'Entrega finalizada',
      stage: 'finalizada',
      stageLabel: 'Finalizada',
      tone: 'purple',
      notificationLevel: 'none',
      notificationSummary: '',
    }
  }

  if (normState === 'no show' || normState === 'no se presento') {
    return {
      isTerminal: true,
      startDateSource: 'current_date',
      startReferenceLabel: 'Sin ingreso',
      limitLabel: 'Cerrada',
      progressPercent: 0,
      remainingMs: 0,
      remainingHours: 0,
      remainingLabel: 'No se presentó',
      stage: 'no_show',
      stageLabel: 'No se presentó',
      tone: 'stone',
      notificationLevel: 'none',
      notificationSummary: '',
    }
  }

  const checkIn = parseValidDate(params.checkInDate) ?? now
  const rawCheckOut = parseValidDate(params.checkOutDate)
  const checkOut =
    rawCheckOut && rawCheckOut.getTime() > checkIn.getTime()
      ? rawCheckOut
      : new Date(checkIn.getTime() + DAY_MS)

  const sameAsEntryDay = isSameCalendarDay(checkIn, now)
  const startDateSource: ReservaStartDateSource = sameAsEntryDay
    ? 'check_in'
    : 'current_date'
  const effectiveStart = sameAsEntryDay ? checkIn : now

  const remainingMs = checkOut.getTime() - effectiveStart.getTime()
  const remainingHours = remainingMs / HOUR_MS
  const stayDurationMs = Math.max(HOUR_MS, checkOut.getTime() - checkIn.getTime())

  // Progreso hacia el límite final: combina proximidad de la ventana actual y avance de la estadía
  const progressPercent =
    remainingMs <= 0
      ? 100
      : now.getTime() >= checkIn.getTime()
        ? Math.min(
            99,
            Math.max(12, Math.round(((now.getTime() - checkIn.getTime()) / stayDurationMs) * 100)),
          )
        : Math.min(
            85,
            Math.max(
              8,
              Math.round((1 - Math.min(1, remainingMs / (7 * DAY_MS))) * 100),
            ),
          )

  const startReferenceLabel = sameAsEntryDay
    ? 'Inicio: Entrada (hoy)'
    : 'Inicio: Fecha actual'
  const limitLabel = `Límite: ${formatShortDateTime(checkOut)}`
  const remainingLabel = formatRemainingText(remainingMs)
  const checkOutToday = isSameCalendarDay(checkOut, now)

  if (remainingMs <= 0) {
    return {
      isTerminal: false,
      startDateSource,
      startReferenceLabel,
      limitLabel,
      progressPercent: 100,
      remainingMs,
      remainingHours,
      remainingLabel,
      stage: 'vencida',
      stageLabel: 'Límite vencido',
      tone: 'red',
      notificationLevel: 'urgent',
      notificationSummary: `Superó la fecha límite de salida (${formatShortDateTime(checkOut)}).`,
    }
  }

  if (checkOutToday || remainingHours <= 6) {
    return {
      isTerminal: false,
      startDateSource,
      startReferenceLabel,
      limitLabel,
      progressPercent: Math.max(progressPercent, 88),
      remainingMs,
      remainingHours,
      remainingLabel,
      stage: 'entrega_hoy',
      stageLabel: 'Entrega hoy',
      tone: 'red',
      notificationLevel: 'urgent',
      notificationSummary: `${remainingLabel} (${formatShortDateTime(checkOut)}).`,
    }
  }

  if (remainingHours <= 24 || progressPercent >= 75) {
    return {
      isTerminal: false,
      startDateSource,
      startReferenceLabel,
      limitLabel,
      progressPercent: Math.max(progressPercent, 75),
      remainingMs,
      remainingHours,
      remainingLabel,
      stage: 'proxima_entrega',
      stageLabel: 'Próxima a entrega',
      tone: 'amber',
      notificationLevel: 'warning',
      notificationSummary: `${remainingLabel} (${formatShortDateTime(checkOut)}).`,
    }
  }

  if (now.getTime() >= checkIn.getTime() || sameAsEntryDay) {
    const nearCheckOutInfo = remainingHours <= 48
    return {
      isTerminal: false,
      startDateSource,
      startReferenceLabel,
      limitLabel,
      progressPercent,
      remainingMs,
      remainingHours,
      remainingLabel,
      stage: 'en_curso',
      stageLabel: 'En curso',
      tone: 'blue',
      notificationLevel: nearCheckOutInfo ? 'info' : 'none',
      notificationSummary: nearCheckOutInfo
        ? `${remainingLabel} (${formatShortDateTime(checkOut)}).`
        : '',
    }
  }

  const hoursUntilEntry = (checkIn.getTime() - now.getTime()) / HOUR_MS
  const nearUpcoming = hoursUntilEntry <= 24 || remainingHours <= 48

  return {
    isTerminal: false,
    startDateSource,
    startReferenceLabel,
    limitLabel,
    progressPercent,
    remainingMs,
    remainingHours,
    remainingLabel,
    stage: 'programada',
    stageLabel:
      normState === 'confirmed' || normState === 'confirmada'
        ? 'Confirmada'
        : 'Programada',
    tone: 'emerald',
    notificationLevel: nearUpcoming ? 'info' : 'none',
    notificationSummary: nearUpcoming
      ? `Ingreso próximo · ${remainingLabel}.`
      : '',
  }
}
