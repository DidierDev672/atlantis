import { memo, useMemo, useState, type FormEvent } from 'react'
import { Input } from '../../../../shared/ui/Input'
import {
  RecursosDropdown,
  type DropdownOption,
} from '../../../recursos/ui/molecules/recursos-dropdown'
import { LOCATION_KIND_LABELS, type ItemCategory, type Supplier, type UnitOfMeasure } from '../../domain/inventario'
import * as api from '../../infrastructure/inventario-api'
import {
  INVENTARIO_CARD_CLASS,
  INVENTARIO_CARD_STYLE,
  THEME_PRIMARY_BUTTON_CLASS,
  THEME_PRIMARY_BUTTON_STYLE,
} from '../lib/inventario-theme'

interface CatalogosPanelProps {
  categories: ItemCategory[]
  units: UnitOfMeasure[]
  submitting: boolean
  onRun: (fn: () => Promise<void>, msg: string) => Promise<boolean>
  suppliers: Supplier[]
}

const ITEM_KIND_OPTIONS: DropdownOption[] = [
  { value: 'consumable', label: 'Consumible' },
  { value: 'linen', label: 'Lencería' },
  { value: 'spare_part', label: 'Repuesto' },
  { value: 'durable', label: 'Durable' },
]

const LOCATION_KIND_OPTIONS: DropdownOption[] = Object.entries(
  LOCATION_KIND_LABELS,
).map(([value, label]) => ({ value, label }))

export const CatalogosPanel = memo(function CatalogosPanel({
  categories,
  units,
  submitting,
  onRun,
}: CatalogosPanelProps) {
  const [catName, setCatName] = useState('')
  const [locName, setLocName] = useState('')
  const [locKind, setLocKind] = useState('central')
  const [sku, setSku] = useState('')
  const [itemName, setItemName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [unitId, setUnitId] = useState('')
  const [itemKind, setItemKind] = useState('consumable')
  const [reorderPoint, setReorderPoint] = useState('10')
  const [supName, setSupName] = useState('')

  const categoryOptions = useMemo<DropdownOption[]>(
    () => categories.map((c) => ({ value: c.id, label: c.name })),
    [categories],
  )
  const unitOptions = useMemo<DropdownOption[]>(
    () => units.map((u) => ({ value: u.id, label: `${u.code} · ${u.name}` })),
    [units],
  )

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault()
    if (!catName.trim()) return
    const ok = await onRun(async () => { await api.createCategory(catName) }, 'Categoría creada.')
    if (ok) setCatName('')
  }

  const handleCreateLocation = async (e: FormEvent) => {
    e.preventDefault()
    if (!locName.trim()) return
    const ok = await onRun(async () => {
      await api.createLocation({ headquarters_id: '', name: locName, kind: locKind })
    }, 'Ubicación creada.')
    if (ok) setLocName('')
  }

  const handleCreateItem = async (e: FormEvent) => {
    e.preventDefault()
    if (!sku.trim() || !itemName.trim() || !categoryId || !unitId) return
    const ok = await onRun(async () => {
      await api.createItem({
        sku,
        name: itemName,
        category_id: categoryId,
        unit_id: unitId,
        kind: itemKind,
        min_stock: '0',
        reorder_point: reorderPoint,
      })
    }, 'Artículo registrado.')
    if (ok) {
      setSku('')
      setItemName('')
    }
  }

  const handleCreateSupplier = async (e: FormEvent) => {
    e.preventDefault()
    if (!supName.trim()) return
    const ok = await onRun(async () => {
      await api.createSupplier({ name: supName, tax_id: '', phone: '', email: '' })
    }, 'Proveedor creado.')
    if (ok) setSupName('')
  }

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <form
        onSubmit={handleCreateLocation}
        style={INVENTARIO_CARD_STYLE}
        className={`space-y-3 rounded-2xl border p-5 shadow-sm ${INVENTARIO_CARD_CLASS}`}
      >
        <h3 className="text-ink text-sm font-semibold">Nueva ubicación / bodega</h3>
        <Input
          type="text"
          required
          value={locName}
          onChange={(e) => setLocName(e.target.value)}
          placeholder="Ej. Bodega Central"
        />
        <RecursosDropdown
          options={LOCATION_KIND_OPTIONS}
          value={locKind}
          onChange={setLocKind}
          placeholder="Tipo de ubicación"
          searchable={false}
        />
        <button
          type="submit"
          disabled={submitting}
          style={THEME_PRIMARY_BUTTON_STYLE}
          className={`min-h-10 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${THEME_PRIMARY_BUTTON_CLASS}`}
        >
          Crear ubicación
        </button>
      </form>

      <form
        onSubmit={handleCreateCategory}
        style={INVENTARIO_CARD_STYLE}
        className={`space-y-3 rounded-2xl border p-5 shadow-sm ${INVENTARIO_CARD_CLASS}`}
      >
        <h3 className="text-ink text-sm font-semibold">Nueva categoría y proveedor</h3>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Input
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Categoría (ej. Amenities)"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            style={THEME_PRIMARY_BUTTON_STYLE}
            className={`min-h-10 shrink-0 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${THEME_PRIMARY_BUTTON_CLASS}`}
          >
            Crear
          </button>
        </div>
        <div className="flex items-start gap-2 pt-2">
          <div className="min-w-0 flex-1">
            <Input
              type="text"
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              placeholder="Proveedor (ej. Distribuidora Hotelera)"
            />
          </div>
          <button
            type="button"
            onClick={handleCreateSupplier}
            disabled={submitting}
            style={THEME_PRIMARY_BUTTON_STYLE}
            className={`min-h-10 shrink-0 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${THEME_PRIMARY_BUTTON_CLASS}`}
          >
            Guardar proveedor
          </button>
        </div>
      </form>

      <form
        onSubmit={handleCreateItem}
        style={INVENTARIO_CARD_STYLE}
        className={`space-y-3 rounded-2xl border p-5 shadow-sm md:col-span-2 ${INVENTARIO_CARD_CLASS}`}
      >
        <h3 className="text-ink text-sm font-semibold">Nuevo artículo de inventario</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            type="text"
            required
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="SKU (ej. SH-30ML)"
          />
          <div className="sm:col-span-2">
            <Input
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Nombre del artículo"
            />
          </div>
          <RecursosDropdown
            placeholder="Categoría"
            options={categoryOptions}
            value={categoryId}
            onChange={setCategoryId}
            required
          />
          <RecursosDropdown
            placeholder="Unidad"
            options={unitOptions}
            value={unitId}
            onChange={setUnitId}
            required
          />
          <RecursosDropdown
            placeholder="Tipo de artículo"
            options={ITEM_KIND_OPTIONS}
            value={itemKind}
            onChange={setItemKind}
            searchable={false}
          />
          <Input
            type="numeric"
            value={reorderPoint}
            onValueChange={setReorderPoint}
            placeholder="Punto de reorden"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          style={THEME_PRIMARY_BUTTON_STYLE}
          className={`min-h-10 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${THEME_PRIMARY_BUTTON_CLASS}`}
        >
          Crear artículo
        </button>
      </form>
    </div>
  )
})
