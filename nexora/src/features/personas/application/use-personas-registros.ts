import { useCallback, useDeferredValue, useMemo, useState } from 'react'
import { useSalidasRecepciones } from '../../recepciones/application/use-salidas-recepciones'
import { performGuestCheckout } from '../../recepciones/infrastructure/salidas-api'
import type { CuentaCheckoutDetails } from '../../recepciones/application/use-cuenta-huesped-checkout'
import {
  loadAllDatosEmpresaFacturacion,
  removeDatosEmpresaFacturacion,
  saveDatosEmpresaFacturacion,
  type DatosEmpresaFacturacion,
} from '../domain/facturacion-empresa-storage'
import {
  isRegistroCheckedOut,
  type RegistroHuespedItem,
} from '../domain/registro-huesped'

export type RegistrosFilterMode = 'todos' | 'hoy' | 'salen_hoy' | 'con_deuda'

export interface PersonasKpisSummary {
  totalGuests: number
  activeTodayCount: number
  departingTodayCount: number
  withDebtCount: number
  totalLodgingDebt: number
  totalStoreDebt: number
  grandTotalDebt: number
}

export interface PreparedRegistroRow {
  guest: RegistroHuespedItem
  isCheckedOut: boolean
  lodgingDebt: number
  storeDebt: number
  grandTotal: number
  companyData?: DatosEmpresaFacturacion
  hasTodayActivity: boolean
  departingToday: boolean
  searchText: string
}

function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

/**
 * Hook de aplicación para la gestión de registros en `PersonasPage`.
 * Centraliza comunicación con `recepciones`, KPIs precalculados, búsqueda pre-indexada
 * con `useDeferredValue`, estado de check-out y datos locales de facturación electrónica.
 */
export function usePersonasRegistros() {
  const {
    guests,
    loading,
    loadingServiceRequests,
    validationResult,
    serviceRequestValidation,
    searchQuery,
    setSearchQuery,
    reload,
  } = useSalidasRecepciones()

  const deferredSearchQuery = useDeferredValue(searchQuery)
  const [filterMode, setFilterMode] = useState<RegistrosFilterMode>('todos')
  const [selectedAccountGuestKey, setSelectedAccountGuestKey] = useState<
    string | null
  >(null)
  const [invoiceModalGuest, setInvoiceModalGuest] =
    useState<RegistroHuespedItem | null>(null)
  const [companiesByPerson, setCompaniesByPerson] = useState<
    Record<string, DatosEmpresaFacturacion>
  >(() => loadAllDatosEmpresaFacturacion())
  const [checkedOutKeys, setCheckedOutKeys] = useState<Set<string>>(
    () => new Set()
  )
  const [feedbackBanner, setFeedbackBanner] = useState<{
    tone: 'success' | 'error'
    text: string
  } | null>(null)

  const selectedAccountGuest = useMemo(
    () => guests.find((g) => g.internalKey === selectedAccountGuestKey) ?? null,
    [guests, selectedAccountGuestKey]
  )

  // Precalcula deudas, banderas de estado e índice textual de búsqueda una sola vez
  const preparedRows = useMemo<PreparedRegistroRow[]>(() => {
    return guests.map((guest) => {
      const isCheckedOut = isRegistroCheckedOut(guest, checkedOutKeys)
      const lodgingDebt = isCheckedOut
        ? 0
        : guest.receptionsTotal + guest.reservesTotal
      const storeDebt = isCheckedOut ? 0 : guest.serviceRequestsTotal
      const grandTotal = lodgingDebt + storeDebt
      const companyData = companiesByPerson[guest.internalKey]
      const hasTodayActivity =
        Boolean(guest.isTodayActivity) ||
        Boolean(guest.roomNumber) ||
        guest.sourceKind !== 'registrado'
      const departingToday = guest.departureWindow === 'hoy' && !isCheckedOut

      const searchText = normalizeSearchText(
        [
          guest.name,
          guest.documentNumber,
          guest.phoneNumber,
          guest.roomNumber ?? '',
          companyData?.razonSocial ?? '',
          companyData?.nit ?? '',
        ].join(' ')
      )

      return {
        guest,
        isCheckedOut,
        lodgingDebt,
        storeDebt,
        grandTotal,
        companyData,
        hasTodayActivity,
        departingToday,
        searchText,
      }
    })
  }, [checkedOutKeys, companiesByPerson, guests])

  const kpis: PersonasKpisSummary = useMemo(() => {
    let activeTodayCount = 0
    let departingTodayCount = 0
    let totalLodgingDebt = 0
    let totalStoreDebt = 0
    let withDebtCount = 0

    for (const row of preparedRows) {
      if (row.hasTodayActivity) activeTodayCount += 1
      if (row.departingToday) departingTodayCount += 1
      if (row.grandTotal > 0) withDebtCount += 1
      totalLodgingDebt += row.lodgingDebt
      totalStoreDebt += row.storeDebt
    }

    return {
      totalGuests: preparedRows.length,
      activeTodayCount,
      departingTodayCount,
      withDebtCount,
      totalLodgingDebt,
      totalStoreDebt,
      grandTotalDebt: totalLodgingDebt + totalStoreDebt,
    }
  }, [preparedRows])

  const visibleEntries = useMemo(() => {
    const q = normalizeSearchText(deferredSearchQuery)

    return preparedRows.filter((row) => {
      if (filterMode === 'hoy' && !row.hasTodayActivity) return false
      if (filterMode === 'salen_hoy' && !row.departingToday) return false
      if (filterMode === 'con_deuda' && row.grandTotal <= 0) return false
      if (!q) return true
      return row.searchText.includes(q)
    })
  }, [deferredSearchQuery, filterMode, preparedRows])

  const visibleRows = useMemo(
    () => visibleEntries.map((entry) => entry.guest),
    [visibleEntries]
  )

  const handleOpenInvoiceModal = useCallback((guest: RegistroHuespedItem) => {
    setInvoiceModalGuest(guest)
  }, [])

  const handleCloseInvoiceModal = useCallback(() => {
    setInvoiceModalGuest(null)
  }, [])

  const handleSelectAccountGuest = useCallback((internalKey: string) => {
    setSelectedAccountGuestKey(internalKey)
  }, [])

  const handleCloseAccountDrawer = useCallback(() => {
    setSelectedAccountGuestKey(null)
  }, [])

  const handleSaveCompany = useCallback(
    (personKey: string, data: DatosEmpresaFacturacion) => {
      const updated = saveDatosEmpresaFacturacion(personKey, data)
      setCompaniesByPerson(updated)
      setFeedbackBanner({
        tone: 'success',
        text: `Datos de facturación electrónica guardados para ${data.razonSocial} (NIT ${data.nit}).`,
      })
    },
    []
  )

  const handleRemoveCompany = useCallback((personKey: string) => {
    const updated = removeDatosEmpresaFacturacion(personKey)
    setCompaniesByPerson(updated)
    setFeedbackBanner({
      tone: 'success',
      text: 'Se desvincularon los datos de empresa para facturación electrónica.',
    })
  }, [])

  const handleExecuteCheckout = useCallback(
    async (guest: RegistroHuespedItem, _details?: CuentaCheckoutDetails) => {
      try {
        void _details
        const res = await performGuestCheckout(guest)
        if (!res.ok) {
          setFeedbackBanner({
            tone: 'error',
            text: res.message,
          })
          return
        }

        setCheckedOutKeys((prev) => {
          const next = new Set(prev)
          next.add(guest.internalKey)
          return next
        })
        setSelectedAccountGuestKey(null)
        setFeedbackBanner({
          tone: 'success',
          text: res.message,
        })
        await reload()
      } catch (error) {
        console.error('[usePersonasRegistros] Error en check-out:', error)
        setFeedbackBanner({
          tone: 'error',
          text: 'No pudimos sincronizar la actualización de la habitación tras el pago. Los datos siguen seguros; intenta recargar la vista.',
        })
      }
    },
    [reload]
  )

  const handleDismissFeedback = useCallback(() => {
    setFeedbackBanner(null)
  }, [])

  const handleResetFilters = useCallback(() => {
    setFilterMode('todos')
    setSearchQuery('')
  }, [setSearchQuery])

  return {
    guests,
    visibleEntries,
    visibleRows,
    kpis,
    loading,
    loadingServiceRequests,
    validationResult,
    serviceRequestValidation,
    searchQuery,
    setSearchQuery,
    filterMode,
    setFilterMode,
    selectedAccountGuest,
    invoiceModalGuest,
    companiesByPerson,
    checkedOutKeys,
    feedbackBanner,
    reload,
    handleOpenInvoiceModal,
    handleCloseInvoiceModal,
    handleSelectAccountGuest,
    handleCloseAccountDrawer,
    handleSaveCompany,
    handleRemoveCompany,
    handleExecuteCheckout,
    handleDismissFeedback,
    handleResetFilters,
  }
}
