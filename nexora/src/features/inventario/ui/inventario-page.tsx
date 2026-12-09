import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useMemo,
  useState,
  type ComponentType,
} from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faArrowDown,
  faArrowUp,
  faBoxesStacked,
  faClipboardList,
  faClockRotateLeft,
  faFolderOpen,
  faLocationDot,
  faMagnifyingGlass,
  faRightLeft,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons'
import { Input } from '../../../shared/ui/Input'
import {
  RecursosDropdown,
  type DropdownOption,
} from '../../recursos/ui/molecules/recursos-dropdown'
import { useInventario, type InventarioTab } from '../application/use-inventario'
import {
  INVENTARIO_BADGE_CLASS,
  INVENTARIO_CARD_CLASS,
  INVENTARIO_CARD_STYLE,
  THEME_GRADIENT_BUTTON_CLASS,
  THEME_GRADIENT_BUTTON_STYLE,
  getInventarioBadgeStyle,
} from './lib/inventario-theme'
import { ExistenciasPanel } from './organisms/existencias-panel'
import { MovimientoFormPanel } from './organisms/movimiento-form-panel'
import { TransferenciasPanel } from './organisms/transferencias-panel'
import { ConteoKardexAlertasPanel } from './organisms/conteo-kardex-alertas-panel'
import { CatalogosPanel } from './organisms/catalogos-panel'
import type { CrearArticuloModalProps } from './molecules/crear-articulo-modal'
import type { CrearProveedorModalProps } from './molecules/crear-proveedor-modal'
import type { CrearUbicacionModalProps } from './molecules/crear-ubicacion-modal'

const LazyCrearUbicacionModal = lazy<ComponentType<CrearUbicacionModalProps>>(
  async () => {
    try {
      const mod = await import('./molecules/crear-ubicacion-modal')
      return { default: mod.CrearUbicacionModal }
    } catch (err) {
      console.error('Error cargando CrearUbicacionModal:', err)
      const Fallback: ComponentType<CrearUbicacionModalProps> = () => null
      return { default: Fallback }
    }
  },
)

const LazyCrearProveedorModal = lazy<ComponentType<CrearProveedorModalProps>>(
  async () => {
    try {
      const mod = await import('./molecules/crear-proveedor-modal')
      return { default: mod.CrearProveedorModal }
    } catch (err) {
      console.error('Error cargando CrearProveedorModal:', err)
      const Fallback: ComponentType<CrearProveedorModalProps> = () => null
      return { default: Fallback }
    }
  },
)

const LazyCrearArticuloModal = lazy<ComponentType<CrearArticuloModalProps>>(
  async () => {
    try {
      const mod = await import('./molecules/crear-articulo-modal')
      return { default: mod.CrearArticuloModal }
    } catch (err) {
      console.error('Error cargando CrearArticuloModal:', err)
      const Fallback: ComponentType<CrearArticuloModalProps> = () => null
      return { default: Fallback }
    }
  },
)

const TABS: Array<{ id: InventarioTab; label: string; icon: typeof faBoxesStacked }> = [
  { id: 'existencias', label: 'Existencias', icon: faBoxesStacked },
  { id: 'ingreso', label: 'Registrar ingreso', icon: faArrowDown },
  { id: 'egreso', label: 'Registrar egreso', icon: faArrowUp },
  { id: 'transferencias', label: 'Transferencias', icon: faRightLeft },
  { id: 'conteo', label: 'Conteo físico', icon: faClipboardList },
  { id: 'kardex', label: 'Kardex', icon: faClockRotateLeft },
  { id: 'alertas', label: 'Alertas', icon: faTriangleExclamation },
  { id: 'catalogos', label: 'Catálogos', icon: faFolderOpen },
]

export const InventarioPage = memo(function InventarioPage() {
  const state = useInventario()
  const [isCreateLocationOpen, setIsCreateLocationOpen] = useState(false)
  const [isCreateSupplierOpen, setIsCreateSupplierOpen] = useState(false)
  const [isCreateItemOpen, setIsCreateItemOpen] = useState(false)

  const { refreshAll } = state
  const openCreateLocation = useCallback(() => setIsCreateLocationOpen(true), [])
  const closeCreateLocation = useCallback(() => setIsCreateLocationOpen(false), [])
  const openCreateSupplier = useCallback(() => setIsCreateSupplierOpen(true), [])
  const closeCreateSupplier = useCallback(() => setIsCreateSupplierOpen(false), [])
  const openCreateItem = useCallback(() => setIsCreateItemOpen(true), [])
  const closeCreateItem = useCallback(() => setIsCreateItemOpen(false), [])
  const handleCatalogCreated = useCallback(() => {
    void refreshAll()
  }, [refreshAll])

  const locationOptions = useMemo<DropdownOption[]>(
    () => [
      { value: '', label: 'Todas las ubicaciones' },
      ...state.locations.map((l) => ({ value: l.id, label: l.name })),
    ],
    [state.locations],
  )

  return (
    <section aria-label="Inventario del hotel" className="space-y-6 pb-10">
      <div
        style={INVENTARIO_CARD_STYLE}
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-sm ${INVENTARIO_CARD_CLASS}`}
      >
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t, index) => {
            const active = state.activeTab === t.id
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => state.setActiveTab(t.id)}
                style={getInventarioBadgeStyle(index, active)}
                className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${INVENTARIO_BADGE_CLASS} ${
                  active ? 'shadow-sm ring-1 ring-current/30' : 'opacity-85 hover:opacity-100'
                }`}
              >
                <FontAwesomeIcon icon={t.icon} className="size-3.5" aria-hidden="true" />
                {t.label}
                {t.id === 'alertas' && state.lowStock.length > 0 && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">
                    {state.lowStock.length}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <div className="flex w-full flex-wrap items-center gap-2">
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="min-w-0 flex-1 sm:w-56">
              <RecursosDropdown
                placeholder="Todas las ubicaciones"
                options={locationOptions}
                value={state.selectedLocation}
                onChange={state.setSelectedLocation}
                searchable={false}
              />
            </div>
            <button
              type="button"
              onClick={openCreateLocation}
              aria-label="Crear ubicación"
              title="Crear ubicación"
              style={THEME_GRADIENT_BUTTON_STYLE}
              className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl transition hover:opacity-90 ${THEME_GRADIENT_BUTTON_CLASS}`}
            >
              <FontAwesomeIcon
                icon={faLocationDot}
                className="size-4"
                aria-hidden="true"
              />
            </button>
          </div>
          <button
            type="button"
            aria-pressed={state.lowOnly}
            onClick={() => state.setLowOnly((v) => !v)}
            style={getInventarioBadgeStyle(6, state.lowOnly)}
            className={`min-h-10 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${INVENTARIO_BADGE_CLASS} ${
              state.lowOnly ? 'shadow-sm ring-1 ring-current/30' : 'opacity-85 hover:opacity-100'
            }`}
          >
            Bajo stock
          </button>
          <div className="w-full md:w-1/2">
            <Input
              type="search"
              value={state.searchQuery}
              onChange={(e) => state.setSearchQuery(e.target.value)}
              placeholder="Buscar SKU o nombre..."
              icon={
                <FontAwesomeIcon
                  icon={faMagnifyingGlass}
                  className="size-3.5"
                  aria-hidden="true"
                />
              }
            />
          </div>
        </div>
      </div>

      {state.loading ? (
        <div className="text-ink-muted py-12 text-center text-sm">Cargando inventario...</div>
      ) : state.activeTab === 'existencias' ? (
        <ExistenciasPanel
          balances={state.balances}
          onSelectKardex={(itemId, locId) => {
            void state.loadKardex(itemId, locId)
            state.setActiveTab('kardex')
          }}
          onQuickAction={(tab) => state.setActiveTab(tab)}
        />
      ) : state.activeTab === 'ingreso' || state.activeTab === 'egreso' ? (
        <MovimientoFormPanel
          mode={state.activeTab}
          locations={state.locations}
          items={state.items}
          suppliers={state.suppliers}
          submitting={state.submitting}
          onRun={state.runAction}
          onOpenCreateLocation={openCreateLocation}
          onOpenCreateSupplier={openCreateSupplier}
          onOpenCreateItem={openCreateItem}
        />
      ) : state.activeTab === 'transferencias' ? (
        <TransferenciasPanel
          locations={state.locations}
          items={state.items}
          documents={state.documents}
          submitting={state.submitting}
          onRun={state.runAction}
        />
      ) : state.activeTab === 'catalogos' ? (
        <CatalogosPanel
          categories={state.categories}
          units={state.units}
          suppliers={state.suppliers}
          submitting={state.submitting}
          onRun={state.runAction}
        />
      ) : (
        <ConteoKardexAlertasPanel
          mode={state.activeTab}
          locations={state.locations}
          items={state.items}
          kardex={state.kardex}
          lowStock={state.lowStock}
          activeCount={state.activeCount}
          setActiveCount={state.setActiveCount}
          onLoadKardex={state.loadKardex}
          onRun={state.runAction}
        />
      )}
      {isCreateLocationOpen && (
        <Suspense fallback={null}>
          <LazyCrearUbicacionModal
            isOpen
            onClose={closeCreateLocation}
            onCreated={handleCatalogCreated}
          />
        </Suspense>
      )}

      {isCreateSupplierOpen && (
        <Suspense fallback={null}>
          <LazyCrearProveedorModal
            isOpen
            onClose={closeCreateSupplier}
            onCreated={handleCatalogCreated}
          />
        </Suspense>
      )}

      {isCreateItemOpen && (
        <Suspense fallback={null}>
          <LazyCrearArticuloModal
            isOpen
            onClose={closeCreateItem}
            onCreated={handleCatalogCreated}
          />
        </Suspense>
      )}
    </section>
  )
})
