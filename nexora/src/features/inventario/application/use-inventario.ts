import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import type {
  InventoryDocument,
  InventoryItem,
  ItemCategory,
  KardexEntry,
  LowStockAlert,
  StockBalance,
  StockCount,
  StorageLocation,
  Supplier,
  UnitOfMeasure,
} from '../domain/inventario'
import * as api from '../infrastructure/inventario-api'

export type InventarioTab =
  | 'existencias'
  | 'ingreso'
  | 'egreso'
  | 'transferencias'
  | 'conteo'
  | 'kardex'
  | 'alertas'
  | 'catalogos'

export function useInventario() {
  const [activeTab, setActiveTab] = useState<InventarioTab>('existencias')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [locations, setLocations] = useState<StorageLocation[]>([])
  const [items, setItems] = useState<InventoryItem[]>([])
  const [categories, setCategories] = useState<ItemCategory[]>([])
  const [units, setUnits] = useState<UnitOfMeasure[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [balances, setBalances] = useState<StockBalance[]>([])
  const [documents, setDocuments] = useState<InventoryDocument[]>([])
  const [lowStock, setLowStock] = useState<LowStockAlert[]>([])
  const [kardex, setKardex] = useState<KardexEntry[]>([])
  const [activeCount, setActiveCount] = useState<StockCount | null>(null)

  const [selectedLocation, setSelectedLocation] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const refreshAll = useCallback(async () => {
    setLoading(true)
    try {
      const [locs, itms, cats, uns, sups, stock, docs, alerts] = await Promise.all([
        api.fetchLocations(),
        api.fetchItems(),
        api.fetchCategories(),
        api.fetchUnits(),
        api.fetchSuppliers(),
        api.fetchStockBalances({
          location_id: selectedLocation || undefined,
          low: lowOnly || undefined,
          q: searchQuery || undefined,
        }),
        api.fetchDocuments(),
        api.fetchLowStock(selectedLocation || undefined),
      ])
      setLocations(locs)
      setItems(itms)
      setCategories(cats)
      setUnits(uns)
      setSuppliers(sups)
      setBalances(stock)
      setDocuments(docs)
      setLowStock(alerts)
    } catch (err) {
      toast.error(api.extractInventoryErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [selectedLocation, lowOnly, searchQuery])

  useEffect(() => {
    void refreshAll()
  }, [refreshAll])

  const loadKardex = useCallback(async (itemId: string, locationId?: string) => {
    if (!itemId) {
      setKardex([])
      return
    }
    try {
      const rows = await api.fetchKardex(itemId, locationId)
      setKardex(rows)
    } catch (err) {
      toast.error(api.extractInventoryErrorMessage(err))
    }
  }, [])

  const runAction = useCallback(
    async (
      fn: () => Promise<void>,
      successMessage: string,
      options?: { silent?: boolean },
    ) => {
      setSubmitting(true)
      try {
        await fn()
        if (!options?.silent) {
          toast.success(successMessage)
        }
        await refreshAll()
        return true
      } catch (err) {
        if (!options?.silent) {
          toast.error(api.extractInventoryErrorMessage(err))
        }
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [refreshAll],
  )

  return {
    activeTab,
    setActiveTab,
    loading,
    submitting,
    locations,
    items,
    categories,
    units,
    suppliers,
    balances,
    documents,
    lowStock,
    kardex,
    activeCount,
    setActiveCount,
    selectedLocation,
    setSelectedLocation,
    lowOnly,
    setLowOnly,
    searchQuery,
    setSearchQuery,
    refreshAll,
    loadKardex,
    runAction,
  }
}
