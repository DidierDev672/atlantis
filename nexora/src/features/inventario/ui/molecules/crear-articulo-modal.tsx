import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type FormEvent,
} from 'react'
import { faBoxOpen, faRocket, faTags } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert'
import type { PlanetAlertProps } from '../../../../shared/lib/status-code-validator'
import { useDeviceResourceProfile } from '../../../../shared/lib/use-device-resource-profile'
import type { RocketProps } from '../../../../shared/rocket/types'
import { Input } from '../../../../shared/ui/Input'
import { Modal } from '../../../edificios/ui/atoms/modal'
import {
  RecursosDropdown,
  type DropdownOption,
} from '../../../recursos/ui/molecules/recursos-dropdown'
import type {
  ItemCategory,
  ItemKind,
  UnitOfMeasure,
} from '../../domain/inventario'
import {
  createItemBalanced,
  fetchItemCategoriesBalanced,
  fetchUnitsBalanced,
} from '../../infrastructure/item-api'
import {
  THEME_GRADIENT_BUTTON_CLASS,
  THEME_GRADIENT_BUTTON_STYLE,
} from '../lib/inventario-theme'
import type { CrearCategoriaModalProps } from './crear-categoria-modal'

const LazyCrearCategoriaModal = lazy<ComponentType<CrearCategoriaModalProps>>(
  async () => {
    try {
      const mod = await import('./crear-categoria-modal')
      return { default: mod.CrearCategoriaModal }
    } catch (err) {
      console.error('Error cargando CrearCategoriaModal:', err)
      const Fallback: ComponentType<CrearCategoriaModalProps> = () => null
      return { default: Fallback }
    }
  },
)

const LazyRocket = lazy<ComponentType<RocketProps>>(async () => {
  try {
    const mod = await import('../../../../shared/rocket/organisms/Rocket')
    return { default: mod.Rocket }
  } catch (err) {
    console.error('Error cargando Rocket:', err)
    const Fallback: ComponentType<RocketProps> = () => null
    return { default: Fallback }
  }
})

export interface CrearArticuloModalProps {
  isOpen: boolean
  onClose: () => void
  onCreated?: () => void
}

const ITEM_KIND_OPTIONS: DropdownOption[] = [
  { label: 'Consumible', value: 'consumable' },
  { label: 'Lencería', value: 'linen' },
  { label: 'Repuesto', value: 'spare_part' },
  { label: 'Durable', value: 'durable' },
]

const TRACKING_OPTIONS: DropdownOption[] = [
  { label: 'Sin rastreo', value: 'none' },
  { label: 'Por lote', value: 'lot' },
  { label: 'Por número serial', value: 'serial' },
]

/**
 * Molécula: Modal para registrar artículos de inventario (`POST /api/v1/items`)
 * consultando categorías y unidades vía `GET /api/v1/item-categories` y `GET /api/v1/units`.
 */
export const CrearArticuloModal = memo(function CrearArticuloModal({
  isOpen,
  onClose,
  onCreated,
}: CrearArticuloModalProps) {
  const { policy } = useDeviceResourceProfile()
  const useLightMode = !policy.enableAnimations || policy.tier === 'ultra-light'

  const [categories, setCategories] = useState<ItemCategory[]>([])
  const [units, setUnits] = useState<UnitOfMeasure[]>([])
  const [loadingCatalogs, setLoadingCatalogs] = useState(false)

  const [sku, setSku] = useState('')
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [unitId, setUnitId] = useState('')
  const [kind, setKind] = useState<ItemKind>('consumable')
  const [tracking, setTracking] = useState<'none' | 'lot' | 'serial'>('none')
  const [minStock, setMinStock] = useState('0')
  const [reorderPoint, setReorderPoint] = useState('10')

  const [submitting, setSubmitting] = useState(false)
  const [alertState, setAlertState] = useState<PlanetAlertProps | null>(null)
  const [isCreateCategoryOpen, setIsCreateCategoryOpen] = useState(false)

  const handleClose = useCallback(() => {
    setAlertState(null)
    onClose()
  }, [onClose])

  const openCreateCategory = useCallback(() => setIsCreateCategoryOpen(true), [])
  const closeCreateCategory = useCallback(() => setIsCreateCategoryOpen(false), [])

  const handleCategoryCreated = useCallback(
    (created?: ItemCategory) => {
      void fetchItemCategoriesBalanced().then((cats) => {
        setCategories(cats)
        if (created?.id) {
          setCategoryId(created.id)
        }
      })
    },
    [],
  )

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    setLoadingCatalogs(true)

    void Promise.all([fetchItemCategoriesBalanced(), fetchUnitsBalanced()])
      .then(([cats, uns]) => {
        if (cancelled) return
        setCategories(cats)
        setUnits(uns)
      })
      .finally(() => {
        if (!cancelled) setLoadingCatalogs(false)
      })

    return () => {
      cancelled = true
    }
  }, [isOpen])

  const categoryOptions = useMemo<DropdownOption[]>(
    () => categories.map((c) => ({ value: c.id, label: c.name })),
    [categories],
  )

  const unitOptions = useMemo<DropdownOption[]>(
    () => units.map((u) => ({ value: u.id, label: u.name })),
    [units],
  )

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setAlertState(null)

    if (!sku.trim() || !name.trim() || !categoryId || !unitId) {
      setAlertState({
        variant: 'warning',
        planet: 'jupiter',
        title: 'Campos obligatorios',
        message: 'Completa SKU, nombre del producto, categoría y unidad antes de continuar.',
      })
      return
    }

    setSubmitting(true)
    const result = await createItemBalanced({
      sku: sku.trim(),
      name: name.trim(),
      category_id: categoryId,
      unit_id: unitId,
      kind,
      tracking,
      min_stock: Math.max(0, Number(minStock) || 0),
      reorder_point: Math.max(0, Number(reorderPoint) || 0),
    })
    setSubmitting(false)

    setAlertState(result.alertProps)
    if (result.ok) {
      setSku('')
      setName('')
      setMinStock('0')
      setReorderPoint('10')
      onCreated?.()
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Crear artículo de inventario"
      icon={faBoxOpen}
      className="w-full max-w-none md:w-1/2"
    >
      {submitting ? (
        <div
          role="status"
          aria-live="polite"
          className="border-line bg-canvas/70 flex flex-col items-center gap-3 rounded-2xl border px-5 py-8 text-center"
        >
          {useLightMode ? (
            <span className="bg-primary/10 text-primary grid size-14 place-items-center rounded-2xl">
              <FontAwesomeIcon icon={faRocket} className="size-6" aria-hidden="true" />
            </span>
          ) : (
            <Suspense fallback={<div className="bg-line/40 size-28 rounded-2xl" />}>
              <LazyRocket
                loop
                size="md"
                interactive={false}
                className="border-line/60 bg-panel border shadow-inner"
              />
            </Suspense>
          )}
          <div className="space-y-1">
            <p className="text-ink text-sm font-bold">Creando artículo…</p>
            <p className="text-ink-muted text-xs">
              Registrando referencia SKU y parámetros de stock en inventario.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {alertState && (
            <PlanetAlert
              {...alertState}
              dismissible
              onClose={() => setAlertState(null)}
            />
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="SKU"
              type="text"
              required
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="Ej. SH-30ML"
            />

            <Input
              label="Nombre del producto"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Shampoo 30ml"
            />

            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <RecursosDropdown
                  label="Categoría"
                  placeholder="Selecciona categoría"
                  options={categoryOptions}
                  isLoading={loadingCatalogs}
                  value={categoryId}
                  onChange={setCategoryId}
                  required
                />
              </div>
              <button
                type="button"
                onClick={openCreateCategory}
                aria-label="Crear categoría"
                title="Crear categoría"
                style={THEME_GRADIENT_BUTTON_STYLE}
                className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl transition hover:opacity-90 ${THEME_GRADIENT_BUTTON_CLASS}`}
              >
                <FontAwesomeIcon
                  icon={faTags}
                  className="size-4"
                  aria-hidden="true"
                />
              </button>
            </div>

            <RecursosDropdown
              label="Unidad"
              placeholder="Selecciona unidad"
              options={unitOptions}
              isLoading={loadingCatalogs}
              value={unitId}
              onChange={setUnitId}
              required
            />

            <RecursosDropdown
              label="Tipo"
              placeholder="Selecciona tipo"
              options={ITEM_KIND_OPTIONS}
              value={kind}
              onChange={(val) => setKind(val as ItemKind)}
              searchable={false}
              required
            />

            <RecursosDropdown
              label="Seguimiento"
              placeholder="Selecciona seguimiento"
              options={TRACKING_OPTIONS}
              value={tracking}
              onChange={(val) =>
                setTracking(
                  val === 'lot' || val === 'serial' ? val : 'none',
                )
              }
              searchable={false}
              required
            />

            <Input
              label="Stock mínimo"
              type="numeric"
              value={minStock}
              onValueChange={setMinStock}
              placeholder="0"
            />

            <Input
              label="Puntos de reabastecimiento"
              type="numeric"
              value={reorderPoint}
              onValueChange={setReorderPoint}
              placeholder="10"
            />
          </div>

          <div className="border-line flex flex-wrap justify-end gap-2.5 border-t pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="border-line text-ink hover:bg-canvas min-h-10 cursor-pointer rounded-xl border px-4 py-2 text-xs font-semibold transition"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={submitting}
              style={THEME_GRADIENT_BUTTON_STYLE}
              className={`min-h-10 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${THEME_GRADIENT_BUTTON_CLASS}`}
            >
              Crear artículo
            </button>
          </div>
        </form>
      )}
      {isCreateCategoryOpen && (
        <Suspense fallback={null}>
          <LazyCrearCategoriaModal
            isOpen
            onClose={closeCreateCategory}
            onCreated={handleCategoryCreated}
          />
        </Suspense>
      )}
    </Modal>
  )
})
