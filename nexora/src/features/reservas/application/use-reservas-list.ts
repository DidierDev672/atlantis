import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useDeviceResourceProfile } from '../../../shared/lib/use-device-resource-profile'
import type { StatusCodeValidationResult } from '../../../shared/lib/status-code-validator'
import {
  evaluateReservaTimelineState,
  type ReservaNotificationLevel,
  type ReservaTimelineStage,
} from '../domain/reserva-timeline'
import type { ReservaViewItem, ReservaViewMode } from '../domain/reserva-list-types'
import {
  isReservaCanceled,
  isReservaFinalizada,
} from '../domain/reserva-state-evaluator'
import { fetchReservasFromApi } from '../infrastructure/api-reserva-list-repository'
import { autoFinalizeExpiredReservas } from './auto-finalize-expired-reservas'

const DEFAULT_PAGE_SIZE = 6
const TIMELINE_REFRESH_MS = 60 * 1000

export interface ReservaTimelineNotification {
  reservaId: string
  guestName: string
  roomDisplayName: string
  stage: ReservaTimelineStage
  level: Exclude<ReservaNotificationLevel, 'none'>
  stageLabel: string
  remainingLabel: string
  summary: string
  remainingMs: number
}

const NOTIFICATION_RANK: Record<ReservaNotificationLevel, number> = {
  urgent: 0,
  warning: 1,
  info: 2,
  none: 3,
}

function normalizeSearch(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

export function useReservasList() {
  const {
    policy: { personsPageLimit },
  } = useDeviceResourceProfile()
  const pageSize = Math.max(DEFAULT_PAGE_SIZE, Math.min(12, personsPageLimit || DEFAULT_PAGE_SIZE))

  const [viewMode, setViewMode] = useState<ReservaViewMode>('cards')
  const [items, setItems] = useState<ReservaViewItem[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [searchQuery, setSearchQuery] = useState<string>('')
  const deferredSearchQuery = useDeferredValue(searchQuery)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [visibleCount, setVisibleCount] = useState<number>(pageSize)
  const [feedback, setFeedback] = useState<StatusCodeValidationResult | null>(null)
  const [nowTimestamp, setNowTimestamp] = useState<number>(() => Date.now())
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  // Actualiza el reloj de evaluación temporal cada minuto con limpieza al desmontar
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTimestamp(Date.now())
    }, TIMELINE_REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [])

  const applyFetchResult = useCallback(
    (result: Awaited<ReturnType<typeof fetchReservasFromApi>>) => {
      if (!mountedRef.current) return
      setItems(result.items)
      setFeedback(result.validation.message ? result.validation : null)
      setVisibleCount(pageSize)
      setNowTimestamp(Date.now())

      void autoFinalizeExpiredReservas(result.items).then((finalized) => {
        if (finalized.length > 0 && mountedRef.current) {
          const finalizedIds = new Set(finalized.map((f) => f.reservaId))
          setItems((prev) =>
            prev.map((item) =>
              finalizedIds.has(item.id)
                ? { ...item, state: 'completed', stateLabel: 'Finalizada' }
                : item
            )
          )
        }
      })
    },
    [pageSize]
  )

  useEffect(() => {
    let active = true
    void fetchReservasFromApi({ forceRefresh: false })
      .then((result) => {
        if (active) applyFetchResult(result)
      })
      .finally(() => {
        if (active && mountedRef.current) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [applyFetchResult])

  const refetch = useCallback(async () => {
    setRefreshing(true)
    try {
      const result = await fetchReservasFromApi({ forceRefresh: true })
      applyFetchResult(result)
    } catch {
      // Manejo controlado
    } finally {
      if (mountedRef.current) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [applyFetchResult])

  // Enriquecimiento temporal + orden prioritario ("Lo urgente primero") e índice textual
  const indexedItems = useMemo(() => {
    const nowDate = new Date(nowTimestamp)

    const enriched = items.map((rawItem) => {
      const timeline = evaluateReservaTimelineState({
        checkInDate: rawItem.checkInDate,
        checkOutDate: rawItem.checkOutDate,
        rawState: rawItem.state,
        now: nowDate,
      })

      const item: ReservaViewItem = {
        ...rawItem,
        stateLabel: timeline.stageLabel,
        stateTone: timeline.tone,
        timeline,
      }

      return {
        item,
        searchText: normalizeSearch(
          `${item.personDisplayName} ${item.roomDisplayName} ${timeline.stageLabel} ${timeline.remainingLabel} ${item.receptionStatus?.statusLabel ?? ''}`
        ),
        normalizedState: rawItem.state.toLowerCase(),
        urgencyRank: NOTIFICATION_RANK[timeline.notificationLevel],
      }
    })

    enriched.sort((a, b) => {
      if (a.urgencyRank !== b.urgencyRank) return a.urgencyRank - b.urgencyRank
      if (!a.item.timeline?.isTerminal && !b.item.timeline?.isTerminal) {
        return (a.item.timeline?.remainingMs ?? 0) - (b.item.timeline?.remainingMs ?? 0)
      }
      return 0
    })

    return enriched
  }, [items, nowTimestamp])

  const filteredItems = useMemo(() => {
    const q = normalizeSearch(deferredSearchQuery)
    const filter = statusFilter.toLowerCase().trim()

    return indexedItems
      .filter(({ item, searchText, normalizedState }) => {
        if (q && !searchText.includes(q)) return false
        if (filter === 'all') return true

        const stage = item.timeline?.stage
        if (filter === 'recepcionadas') {
          return Boolean(item.receptionStatus?.isRecepcionadaConHabitacion)
        }
        if (filter === 'por_recepcionar') {
          return (
            !item.timeline?.isTerminal &&
            !item.receptionStatus?.isRecepcionadaConHabitacion
          )
        }
        if (filter === 'proxima_entrega') {
          return (
            stage === 'vencida' ||
            stage === 'entrega_hoy' ||
            stage === 'proxima_entrega'
          )
        }
        if (filter === 'completed') {
          return isReservaFinalizada(item)
        }
        if (filter === 'canceled') {
          return isReservaCanceled(item)
        }
        if (normalizedState === filter) return true
        if (
          (filter === 'in progress' || filter === 'progress') &&
          (normalizedState === 'in progress' ||
            normalizedState === 'progress' ||
            stage === 'en_curso' ||
            stage === 'proxima_entrega' ||
            stage === 'entrega_hoy')
        ) {
          return true
        }
        if (filter === 'confirmed' && stage === 'programada') return true
        return false
      })
      .map(({ item }) => item)
  }, [deferredSearchQuery, indexedItems, statusFilter])

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount]
  )

  const hasMore = visibleCount < filteredItems.length

  const loadMore = useCallback(() => {
    if (!hasMore) return
    setVisibleCount((prev) => Math.min(prev + pageSize, filteredItems.length))
  }, [filteredItems.length, hasMore, pageSize])

  const clearFeedback = useCallback(() => {
    setFeedback(null)
  }, [])

  const {
    countsByStatus,
    notifications,
    approachingCount,
    recepcionadasCount,
    finalizadasCount,
    canceladasCount,
  } = useMemo(() => {
    const counts: Record<string, number> = { all: indexedItems.length }
    const activeNotifications: ReservaTimelineNotification[] = []
    let approaching = 0
    let recepcionadas = 0
    let finalizadas = 0
    let canceladas = 0

    for (const { item, normalizedState } of indexedItems) {
      counts[normalizedState] = (counts[normalizedState] || 0) + 1
      if (isReservaCanceled(item)) {
        canceladas += 1
      } else if (isReservaFinalizada(item)) {
        finalizadas += 1
      }
      if (item.receptionStatus?.isRecepcionadaConHabitacion) {
        recepcionadas += 1
      }
      const timeline = item.timeline
      if (!timeline) continue

      if (
        timeline.stage === 'vencida' ||
        timeline.stage === 'entrega_hoy' ||
        timeline.stage === 'proxima_entrega'
      ) {
        approaching += 1
      }

      if (timeline.notificationLevel !== 'none') {
        activeNotifications.push({
          reservaId: item.id,
          guestName: item.personDisplayName,
          roomDisplayName: item.roomDisplayName,
          stage: timeline.stage,
          level: timeline.notificationLevel,
          stageLabel: timeline.stageLabel,
          remainingLabel: timeline.remainingLabel,
          summary: timeline.notificationSummary,
          remainingMs: timeline.remainingMs,
        })
      }
    }

    return {
      countsByStatus: counts,
      notifications: activeNotifications,
      approachingCount: approaching,
      recepcionadasCount: recepcionadas,
      finalizadasCount: finalizadas,
      canceladasCount: canceladas,
    }
  }, [indexedItems])

  return {
    viewMode,
    setViewMode,
    items,
    filteredItems,
    visibleItems,
    loading,
    isLoadingMore: false,
    refreshing,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    hasMore,
    loadMore,
    feedback,
    clearFeedback,
    refetch,
    countsByStatus,
    notifications,
    approachingCount,
    recepcionadasCount,
    totalCount: items.length,
    filteredCount: filteredItems.length,
  }
}
