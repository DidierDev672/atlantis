import { memo, useDeferredValue, useMemo, useState } from 'react'
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert'
import {
  validateStatusCode,
  type PlanetAlertProps,
} from '../../../../shared/lib/status-code-validator'
import { Input } from '../../../../shared/ui/Input'
import {
  RecursosDropdown,
  type DropdownOption,
} from '../../../recursos/ui/molecules/recursos-dropdown'
import {
  formatCOP,
  type InventoryItem,
  type KardexEntry,
  type LowStockAlert,
  type StockCount,
  type StorageLocation,
} from '../../domain/inventario'
import * as api from '../../infrastructure/inventario-api'
import {
  INVENTARIO_ALERT_CARD_CLASS,
  INVENTARIO_ALERT_CARD_STYLE,
  INVENTARIO_CARD_CLASS,
  INVENTARIO_CARD_STYLE,
  THEME_PRIMARY_BUTTON_CLASS,
  THEME_PRIMARY_BUTTON_STYLE,
} from '../lib/inventario-theme'

interface ConteoKardexAlertasProps {
  mode: 'conteo' | 'kardex' | 'alertas'
  locations: StorageLocation[]
  items: InventoryItem[]
  kardex: KardexEntry[]
  lowStock: LowStockAlert[]
  activeCount: StockCount | null
  setActiveCount: (c: StockCount | null) => void
  onLoadKardex: (itemId: string, locationId?: string) => Promise<void>
  onRun: (
    fn: () => Promise<void>,
    msg: string,
    options?: { silent?: boolean },
  ) => Promise<boolean>
}

function normalizeAlertSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

export const ConteoKardexAlertasPanel = memo(function ConteoKardexAlertasPanel({
  mode,
  locations,
  items,
  kardex,
  lowStock,
  activeCount,
  setActiveCount,
  onLoadKardex,
  onRun,
}: ConteoKardexAlertasProps) {
  const [countLocId, setCountLocId] = useState('')
  const [blind, setBlind] = useState(true)
  const [countedDraft, setCountedDraft] = useState<Record<string, string>>({})
  const [kardexItemId, setKardexItemId] = useState('')
  const [kardexLocId, setKardexLocId] = useState('')
  const [countAlert, setCountAlert] = useState<PlanetAlertProps | null>(null)
  const [alertSearch, setAlertSearch] = useState('')
  const deferredAlertSearch = useDeferredValue(alertSearch)

  const filteredAlerts = useMemo(() => {
    const query = normalizeAlertSearch(deferredAlertSearch)
    if (!query) return lowStock
    return lowStock.filter((a) =>
      normalizeAlertSearch(
        `${a.item_name} ${a.item_sku} ${a.location_name} ${a.unit_code}`,
      ).includes(query),
    )
  }, [deferredAlertSearch, lowStock])

  const countLocationOptions = useMemo<DropdownOption[]>(
    () => locations.map((l) => ({ value: l.id, label: l.name })),
    [locations],
  )
  const kardexLocationOptions = useMemo<DropdownOption[]>(
    () => [
      { value: '', label: 'Todas las ubicaciones' },
      ...locations.map((l) => ({ value: l.id, label: l.name })),
    ],
    [locations],
  )
  const kardexItemOptions = useMemo<DropdownOption[]>(
    () => items.map((it) => ({ value: it.id, label: `${it.sku} · ${it.name}` })),
    [items],
  )

  if (mode === 'alertas') {
    return (
      <div
        style={INVENTARIO_CARD_STYLE}
        className={`space-y-4 rounded-2xl border p-5 shadow-sm ${INVENTARIO_CARD_CLASS}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-ink text-base font-semibold">Alertas bajo punto de reorden</h2>
          <span className="text-ink-muted text-xs">
            Mostrando {filteredAlerts.length} de {lowStock.length}
          </span>
        </div>

        <div className="max-w-md">
          <Input
            type="search"
            value={alertSearch}
            onChange={(e) => setAlertSearch(e.target.value)}
            placeholder="Buscar artículo, SKU o ubicación…"
            icon={
              <FontAwesomeIcon
                icon={faMagnifyingGlass}
                className="size-3.5"
                aria-hidden="true"
              />
            }
          />
        </div>

        {lowStock.length === 0 ? (
          <p className="text-ink-muted py-8 text-center text-sm">Sin alertas de stock bajo.</p>
        ) : filteredAlerts.length === 0 ? (
          <p className="text-ink-muted py-8 text-center text-sm">
            Sin alertas que coincidan con "{alertSearch.trim()}".
          </p>
        ) : (
          <div className="space-y-2.5">
            {filteredAlerts.map((a) => (
              <div
                key={`${a.item_id}-${a.location_id}`}
                style={INVENTARIO_ALERT_CARD_STYLE}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm ${INVENTARIO_ALERT_CARD_CLASS}`}
              >
                <div>
                  <span className="text-ink font-semibold">{a.item_name}</span>
                  <span className="text-ink-muted ml-2 text-xs">{a.location_name}</span>
                </div>
                <div className="text-xs">
                  Saldo: <strong className="text-rose-600">{a.quantity} {a.unit_code}</strong> · Reorden: {a.reorder_point} · Déficit: <strong>{a.deficit}</strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (mode === 'kardex') {
    return (
      <div
        style={INVENTARIO_CARD_STYLE}
        className={`space-y-4 rounded-2xl border p-5 shadow-sm ${INVENTARIO_CARD_CLASS}`}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <RecursosDropdown
            label="Artículo"
            placeholder="Selecciona artículo para Kardex"
            options={kardexItemOptions}
            value={kardexItemId}
            onChange={(val) => {
              setKardexItemId(val)
              void onLoadKardex(val, kardexLocId)
            }}
          />
          <RecursosDropdown
            label="Ubicación"
            placeholder="Todas las ubicaciones"
            options={kardexLocationOptions}
            value={kardexLocId}
            onChange={(val) => {
              setKardexLocId(val)
              void onLoadKardex(kardexItemId, val)
            }}
            searchable={false}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-line text-ink-muted border-b text-xs uppercase">
              <tr>
                <th className="py-2 pr-3">Fecha</th>
                <th className="py-2 pr-3">Documento</th>
                <th className="py-2 pr-3">Motivo</th>
                <th className="py-2 pr-3">Dir.</th>
                <th className="py-2 pr-3 text-right">Cant.</th>
                <th className="py-2 pr-3 text-right">Costo U.</th>
                <th className="py-2 text-right">Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-line divide-y">
              {kardex.map((k) => (
                <tr key={k.movement_id}>
                  <td className="text-ink-muted py-2.5 pr-3 text-xs">{new Date(k.occurred_at).toLocaleString('es-CO')}</td>
                  <td className="text-ink py-2.5 pr-3 font-medium">{k.document_number}</td>
                  <td className="text-ink-muted py-2.5 pr-3">{k.reason_code}</td>
                  <td className="py-2.5 pr-3">
                    <span className={k.direction === 'in' ? 'text-emerald-600 font-semibold' : 'text-rose-600 font-semibold'}>
                      {k.direction === 'in' ? 'IN' : 'OUT'}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-right">{k.quantity}</td>
                  <td className="py-2.5 pr-3 text-right">{formatCOP(k.unit_cost)}</td>
                  <td className="py-2.5 text-right font-semibold">{k.balance_after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  const handleStartCount = async () => {
    setCountAlert(null)
    if (!countLocId) {
      setCountAlert({
        variant: 'warning',
        planet: 'jupiter',
        title: 'Ubicación requerida',
        message: 'Selecciona una ubicación para iniciar el conteo físico.',
      })
      return
    }

    let capturedError: unknown = null
    const ok = await onRun(
      async () => {
        try {
          const c = await api.createCount(countLocId, blind)
          setActiveCount(c)
        } catch (err) {
          capturedError = err
          throw err
        }
      },
      'Conteo físico abierto.',
      { silent: true },
    )

    if (ok) {
      setCountAlert({
        variant: 'success',
        planet: 'earth',
        title: 'Conteo físico iniciado',
        message: 'El conteo físico quedó abierto y listo para registrar existencias.',
      })
      return
    }

    const status =
      capturedError &&
      typeof capturedError === 'object' &&
      'response' in capturedError &&
      typeof (capturedError as { response?: { status?: unknown } }).response?.status === 'number'
        ? (capturedError as { response: { status: number } }).response.status
        : 0
    const validation = validateStatusCode(status)
    const detail = api.extractInventoryErrorMessage(capturedError)

    setCountAlert(
      validation.alertProps ?? {
        variant: 'danger',
        planet: 'mars',
        title: 'No pudimos iniciar el conteo',
        message: detail || 'Tus datos siguen seguros. Inténtalo de nuevo en unos segundos.',
      },
    )
  }

  return (
    <div
      style={INVENTARIO_CARD_STYLE}
      className={`space-y-4 rounded-2xl border p-5 shadow-sm ${INVENTARIO_CARD_CLASS}`}
    >
      {countAlert && (
        <PlanetAlert
          {...countAlert}
          dismissible
          onClose={() => setCountAlert(null)}
        />
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-60 flex-1 sm:flex-none">
          <RecursosDropdown
            label="Ubicación para conteo"
            placeholder="Ubicación para conteo"
            options={countLocationOptions}
            value={countLocId}
            onChange={(val) => {
              setCountLocId(val)
              setCountAlert(null)
            }}
          />
        </div>
        <label className="text-ink flex min-h-10 cursor-pointer items-center gap-2 text-xs">
          <input type="checkbox" checked={blind} onChange={(e) => setBlind(e.target.checked)} />
          Conteo ciego
        </label>
        <button
          type="button"
          onClick={() => void handleStartCount()}
          style={THEME_PRIMARY_BUTTON_STYLE}
          className={`min-h-10 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold shadow-sm transition hover:opacity-90 ${THEME_PRIMARY_BUTTON_CLASS}`}
        >
          Iniciar conteo
        </button>
      </div>

      {activeCount && (
        <div className="space-y-3">
          {activeCount.lines.map((l) => (
            <div key={l.item_id} className="border-line bg-canvas flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm">
              <span>{l.item_name ?? l.item_id}</span>
              <input
                type="text"
                value={countedDraft[l.item_id] ?? l.counted}
                onChange={(e) => setCountedDraft((prev) => ({ ...prev, [l.item_id]: e.target.value }))}
                className="bg-surface border-line text-ink w-28 rounded-lg border px-2.5 py-1 text-right text-sm"
              />
            </div>
          ))}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => void onRun(async () => {
                const payload = activeCount.lines.map((l) => ({
                  item_id: l.item_id,
                  counted: countedDraft[l.item_id] ?? l.counted,
                }))
                const updated = await api.setCountLines(activeCount.id, payload)
                const closed = await api.closeCount(updated.id)
                setActiveCount(closed)
              }, 'Conteo cerrado y ajuste generado.')}
              style={THEME_PRIMARY_BUTTON_STYLE}
              className={`min-h-10 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold shadow-sm transition hover:opacity-90 ${THEME_PRIMARY_BUTTON_CLASS}`}
            >
              Cerrar conteo
            </button>
          </div>
        </div>
      )}
    </div>
  )
})
