import axios from 'axios'
import { api } from '../../../lib/api'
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

interface ProblemJson {
  code?: string
  detail?: string
  available?: string
  requested?: string
}

export function extractInventoryErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as ProblemJson | undefined
    if (data?.code === 'insufficient_stock' && data.available && data.requested) {
      return `Quedan ${data.available} unidades, pediste ${data.requested}.`
    }
    if (data?.code === 'location_inactive') {
      return 'La ubicación seleccionada está inactiva y no acepta movimientos.'
    }
    if (data?.code === 'duplicate_request') {
      return 'Esta operación ya fue procesada anteriormente con la misma clave de idempotencia.'
    }
    if (data?.detail) {
      return data.detail
    }
  }
  return 'Ocurrió un error al procesar la solicitud de inventario.'
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `inv-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export async function fetchStockBalances(params: {
  location_id?: string
  low?: boolean
  q?: string
}): Promise<StockBalance[]> {
  const res = await api.get<StockBalance[]>('/api/v1/stock', { params })
  return Array.isArray(res.data) ? res.data : []
}

export async function fetchLocations(): Promise<StorageLocation[]> {
  const res = await api.get<StorageLocation[]>('/api/v1/storage-locations')
  return Array.isArray(res.data) ? res.data : []
}

export async function createLocation(payload: {
  headquarters_id: string
  name: string
  kind: string
}): Promise<StorageLocation> {
  const res = await api.post<StorageLocation>('/api/v1/storage-locations', payload)
  return res.data
}

export async function fetchItems(): Promise<InventoryItem[]> {
  const res = await api.get<InventoryItem[]>('/api/v1/items')
  return Array.isArray(res.data) ? res.data : []
}

export async function createItem(payload: {
  sku: string
  name: string
  category_id: string
  unit_id: string
  kind: string
  min_stock: string
  reorder_point: string
}): Promise<InventoryItem> {
  const res = await api.post<InventoryItem>('/api/v1/items', payload)
  return res.data
}

export async function fetchCategories(): Promise<ItemCategory[]> {
  const res = await api.get<ItemCategory[]>('/api/v1/item-categories')
  return Array.isArray(res.data) ? res.data : []
}

export async function createCategory(name: string): Promise<ItemCategory> {
  const res = await api.post<ItemCategory>('/api/v1/item-categories', { name })
  return res.data
}

export async function fetchUnits(): Promise<UnitOfMeasure[]> {
  const res = await api.get<UnitOfMeasure[]>('/api/v1/units')
  return Array.isArray(res.data) ? res.data : []
}

export async function fetchSuppliers(): Promise<Supplier[]> {
  const res = await api.get<Supplier[]>('/api/v1/suppliers')
  return Array.isArray(res.data) ? res.data : []
}

export async function createSupplier(payload: {
  name: string
  tax_id: string
  phone: string
  email: string
}): Promise<Supplier> {
  const res = await api.post<Supplier>('/api/v1/suppliers', payload)
  return res.data
}

export async function postReceipt(payload: {
  location_id: string
  supplier_id?: string | null
  reason_code?: string
  reference?: { type: string; number: string }
  notes?: string
  lines: Array<{ item_id: string; quantity: string; unit_cost: number }>
}): Promise<InventoryDocument> {
  const res = await api.post<InventoryDocument>('/api/v1/inventory/receipts', payload, {
    headers: { 'Idempotency-Key': newIdempotencyKey() },
  })
  return res.data
}

export async function postIssue(payload: {
  location_id: string
  reason_code: string
  reference?: { type: string; id: string }
  notes?: string
  lines: Array<{ item_id: string; quantity: string }>
}): Promise<InventoryDocument> {
  const res = await api.post<InventoryDocument>('/api/v1/inventory/issues', payload, {
    headers: { 'Idempotency-Key': newIdempotencyKey() },
  })
  return res.data
}

export async function fetchDocuments(type?: string): Promise<InventoryDocument[]> {
  const res = await api.get<InventoryDocument[]>('/api/v1/inventory/documents', {
    params: type ? { type } : undefined,
  })
  return Array.isArray(res.data) ? res.data : []
}

export async function createTransfer(payload: {
  from_location_id: string
  to_location_id: string
  reason_code: string
  notes?: string
  lines: Array<{ item_id: string; quantity: string }>
}): Promise<InventoryDocument> {
  const res = await api.post<InventoryDocument>('/api/v1/inventory/transfers', payload, {
    headers: { 'Idempotency-Key': newIdempotencyKey() },
  })
  return res.data
}

export async function dispatchTransfer(id: string): Promise<InventoryDocument> {
  const res = await api.post<InventoryDocument>(`/api/v1/inventory/transfers/${id}/dispatch`)
  return res.data
}

export async function receiveTransfer(
  id: string,
  lines?: Array<{ item_id: string; received_quantity: string }>,
): Promise<InventoryDocument> {
  const res = await api.post<InventoryDocument>(`/api/v1/inventory/transfers/${id}/receive`, {
    lines: lines ?? [],
  })
  return res.data
}

export async function approveDocument(id: string): Promise<InventoryDocument> {
  const res = await api.post<InventoryDocument>(`/api/v1/inventory/documents/${id}/approve`)
  return res.data
}

export async function voidDocument(id: string, reason: string): Promise<InventoryDocument> {
  const res = await api.post<InventoryDocument>(`/api/v1/inventory/documents/${id}/void`, { reason })
  return res.data
}

export async function createCount(location_id: string, blind: boolean): Promise<StockCount> {
  const res = await api.post<StockCount>('/api/v1/inventory/counts', { location_id, blind })
  return res.data
}

export async function setCountLines(
  countId: string,
  lines: Array<{ item_id: string; counted: string }>,
): Promise<StockCount> {
  const res = await api.put<StockCount>(`/api/v1/inventory/counts/${countId}/lines`, { lines })
  return res.data
}

export async function closeCount(countId: string): Promise<StockCount> {
  const res = await api.post<StockCount>(`/api/v1/inventory/counts/${countId}/close`)
  return res.data
}

export async function fetchKardex(item_id: string, location_id?: string): Promise<KardexEntry[]> {
  const res = await api.get<KardexEntry[]>('/api/v1/reports/kardex', {
    params: { item_id, location_id: location_id || undefined },
  })
  return Array.isArray(res.data) ? res.data : []
}

export async function fetchLowStock(location_id?: string): Promise<LowStockAlert[]> {
  const res = await api.get<LowStockAlert[]>('/api/v1/reports/low-stock', {
    params: { location_id: location_id || undefined },
  })
  return Array.isArray(res.data) ? res.data : []
}
