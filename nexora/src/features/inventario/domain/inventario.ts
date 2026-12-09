export type LocationKind =
  | 'central'
  | 'kitchen'
  | 'housekeeping'
  | 'laundry'
  | 'maintenance'
  | 'minibar'
  | 'other'

export type ItemKind = 'consumable' | 'linen' | 'spare_part' | 'durable'
export type StockStatus = 'normal' | 'low' | 'out_of_stock'

export interface StorageLocation {
  id: string
  headquarters_id: string
  sub_headquarters_id?: string | null
  building_id?: string | null
  name: string
  kind: LocationKind
  status: 'active' | 'inactive'
}

export interface ItemCategory {
  id: string
  name: string
  parent_id?: string | null
}

export interface UnitOfMeasure {
  id: string
  code: string
  name: string
  allows_decimals: boolean
}

export interface InventoryItem {
  id: string
  sku: string
  name: string
  category_id: string
  unit_id: string
  kind: ItemKind
  tracking: 'none' | 'lot' | 'serial'
  min_stock: string
  reorder_point: string
  is_active: boolean
}

export interface Supplier {
  id: string
  name: string
  tax_id: string
  phone: string
  email: string
  status: 'active' | 'inactive'
}

export interface StockBalance {
  item_id: string
  item_sku: string
  item_name: string
  unit_code: string
  category_id: string
  location_id: string
  location_name: string
  quantity: string
  reserved: string
  min_stock: string
  reorder_point: string
  avg_cost: number
  total_value: number
  stock_status: StockStatus
  updated_at: string
}

export interface InventoryDocumentLine {
  id: string
  line_no: number
  item_id: string
  quantity: string
  received_quantity?: string | null
  discrepancy: string
  unit_cost: number
  total_cost: number
  notes?: string
}

export interface InventoryDocument {
  id: string
  number: string
  type: 'receipt' | 'issue' | 'transfer' | 'adjustment' | 'count' | 'return'
  status: 'draft' | 'posted' | 'in_transit' | 'received' | 'voided' | 'canceled'
  supplier_id?: string | null
  from_location_id?: string | null
  to_location_id?: string | null
  reason_code: string
  notes?: string
  requires_approval: boolean
  created_by: string
  posted_at?: string | null
  lines: InventoryDocumentLine[]
  created_at: string
}

export interface KardexEntry {
  movement_id: string
  document_id: string
  document_number: string
  document_type: string
  reason_code: string
  item_id: string
  location_id: string
  direction: 'in' | 'out'
  quantity: string
  unit_cost: number
  total_cost: number
  balance_after: string
  occurred_at: string
  created_by: string
}

export interface LowStockAlert {
  item_id: string
  item_sku: string
  item_name: string
  unit_code: string
  location_id: string
  location_name: string
  quantity: string
  min_stock: string
  reorder_point: string
  deficit: string
  avg_cost: number
}

export interface StockCount {
  id: string
  location_id: string
  status: 'open' | 'closed' | 'approved'
  blind: boolean
  counted_by: string
  adjustment_document_id?: string | null
  lines: Array<{
    count_id: string
    item_id: string
    item_sku?: string
    item_name?: string
    expected: string
    counted: string
    difference: string
  }>
}

export const ISSUE_REASON_CHIPS = [
  { code: 'room_cleaning', label: 'Limpieza' },
  { code: 'room_service', label: 'Servicio de habitación' },
  { code: 'minibar_consumption', label: 'Minibar' },
  { code: 'maintenance_part', label: 'Mantenimiento' },
  { code: 'guest_amenities', label: 'Amenities' },
  { code: 'damage', label: 'Baja por daño' },
  { code: 'loss', label: 'Pérdida' },
  { code: 'expired', label: 'Vencido' },
] as const

export const LOCATION_KIND_LABELS: Record<LocationKind, string> = {
  central: 'Bodega central',
  kitchen: 'Cocina',
  housekeeping: 'Lencería / Camarería',
  laundry: 'Lavandería',
  maintenance: 'Mantenimiento',
  minibar: 'Minibar',
  other: 'Otra',
}

export function formatCOP(amount: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(amount)
}
