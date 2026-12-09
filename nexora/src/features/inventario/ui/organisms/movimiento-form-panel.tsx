import { memo, useMemo, useState, type FormEvent } from 'react'
import { faBoxOpen, faLocationDot, faUser } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert'
import {
  validateStatusCode,
  type PlanetAlertProps,
} from '../../../../shared/lib/status-code-validator'
import { Input } from '../../../../shared/ui/Input'
import { Textarea } from '../../../../shared/ui/Textarea'
import {
  RecursosDropdown,
  type DropdownOption,
} from '../../../recursos/ui/molecules/recursos-dropdown'
import {
  formatCOP,
  ISSUE_REASON_CHIPS,
  type InventoryItem,
  type StorageLocation,
  type Supplier,
} from '../../domain/inventario'
import * as api from '../../infrastructure/inventario-api'
import {
  INVENTARIO_BADGE_CLASS,
  INVENTARIO_CARD_CLASS,
  INVENTARIO_CARD_STYLE,
  THEME_DANGER_BUTTON_CLASS,
  THEME_DANGER_BUTTON_STYLE,
  THEME_GRADIENT_BUTTON_CLASS,
  THEME_GRADIENT_BUTTON_STYLE,
  THEME_PRIMARY_BUTTON_CLASS,
  THEME_PRIMARY_BUTTON_STYLE,
  getInventarioBadgeStyle,
} from '../lib/inventario-theme'

interface MovimientoFormPanelProps {
  mode: 'ingreso' | 'egreso'
  locations: StorageLocation[]
  items: InventoryItem[]
  suppliers: Supplier[]
  submitting: boolean
  onRun: (
    fn: () => Promise<void>,
    successMessage: string,
    options?: { silent?: boolean },
  ) => Promise<boolean>
  onOpenCreateLocation?: () => void
  onOpenCreateSupplier?: () => void
  onOpenCreateItem?: () => void
}

interface LineDraft {
  item_id: string
  quantity: string
  unit_cost: string
}

export const MovimientoFormPanel = memo(function MovimientoFormPanel({
  mode,
  locations,
  items,
  suppliers,
  submitting,
  onRun,
  onOpenCreateLocation,
  onOpenCreateSupplier,
  onOpenCreateItem,
}: MovimientoFormPanelProps) {
  const activeLocs = useMemo(
    () => locations.filter((l) => l.status === 'active'),
    [locations],
  )
  const locationOptions = useMemo<DropdownOption[]>(
    () => activeLocs.map((l) => ({ value: l.id, label: l.name })),
    [activeLocs],
  )
  const supplierOptions = useMemo<DropdownOption[]>(
    () => [
      { value: '', label: 'Sin proveedor (donación / inicial)' },
      ...suppliers.map((s) => ({ value: s.id, label: s.name })),
    ],
    [suppliers],
  )
  const itemOptions = useMemo<DropdownOption[]>(
    () =>
      items
        .filter((it) => it.is_active)
        .map((it) => ({ value: it.id, label: `${it.sku} · ${it.name}` })),
    [items],
  )
  const [locationId, setLocationId] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [reasonCode, setReasonCode] = useState<string>('room_cleaning')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<LineDraft[]>([{ item_id: '', quantity: '1', unit_cost: '0' }])
  const [formAlert, setFormAlert] = useState<PlanetAlertProps | null>(null)

  const estimatedTotal = lines.reduce((sum, l) => {
    const q = Number(l.quantity.replace(',', '.')) || 0
    const c = Number(l.unit_cost) || 0
    return sum + Math.round(q * c)
  }, 0)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormAlert(null)

    if (!locationId) {
      setFormAlert({
        variant: 'warning',
        planet: 'jupiter',
        title: 'Ubicación requerida',
        message: 'Selecciona la bodega o área donde deseas registrar el movimiento.',
      })
      return
    }

    if (lines.some((l) => !l.item_id || Number(l.quantity.replace(',', '.')) <= 0)) {
      setFormAlert({
        variant: 'warning',
        planet: 'jupiter',
        title: 'Revisa las líneas del documento',
        message: 'Selecciona al menos un artículo e ingresa una cantidad mayor a cero.',
      })
      return
    }

    let capturedError: unknown = null
    const ok = await onRun(
      async () => {
        try {
          if (mode === 'ingreso') {
            await api.postReceipt({
              location_id: locationId,
              supplier_id: supplierId || null,
              reason_code: 'purchase',
              reference: invoiceNumber.trim()
                ? { type: 'supplier_invoice', number: invoiceNumber.trim() }
                : undefined,
              notes,
              lines: lines.map((l) => ({
                item_id: l.item_id,
                quantity: l.quantity.replace(',', '.'),
                unit_cost: Math.max(0, Math.round(Number(l.unit_cost) || 0)),
              })),
            })
          } else {
            await api.postIssue({
              location_id: locationId,
              reason_code: reasonCode,
              notes,
              lines: lines.map((l) => ({
                item_id: l.item_id,
                quantity: l.quantity.replace(',', '.'),
              })),
            })
          }
        } catch (err) {
          capturedError = err
          throw err
        }
      },
      mode === 'ingreso' ? 'Ingreso contabilizado correctamente.' : 'Egreso registrado correctamente.',
      { silent: true },
    )

    if (ok) {
      setFormAlert({
        variant: 'success',
        planet: 'earth',
        title: mode === 'ingreso' ? 'Ingreso contabilizado' : 'Egreso contabilizado',
        message:
          mode === 'ingreso'
            ? '¡Excelente! Las existencias quedaron registradas y el saldo fue actualizado.'
            : '¡Excelente! El egreso quedó registrado y el saldo fue actualizado.',
      })
      setNotes('')
      setInvoiceNumber('')
      setLines([{ item_id: '', quantity: '1', unit_cost: '0' }])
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

    setFormAlert(
      validation.alertProps ?? {
        variant: 'danger',
        planet: 'mars',
        title: mode === 'ingreso' ? 'No pudimos contabilizar el ingreso' : 'No pudimos registrar el egreso',
        message: detail || 'Tus datos siguen seguros. Verifica la información e inténtalo de nuevo.',
      },
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      style={INVENTARIO_CARD_STYLE}
      className={`space-y-5 rounded-2xl border p-6 shadow-sm ${INVENTARIO_CARD_CLASS}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-ink text-base font-semibold">
          {mode === 'ingreso' ? 'Registrar ingreso de existencias' : 'Registrar egreso de existencias'}
        </h2>
        {mode === 'ingreso' && (
          <span className="text-ink-muted text-sm">
            Total estimado: <strong className="text-ink">{formatCOP(estimatedTotal)}</strong>
          </span>
        )}
      </div>

      {formAlert && (
        <PlanetAlert
          {...formAlert}
          dismissible
          onClose={() => setFormAlert(null)}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <RecursosDropdown
              label="Ubicación"
              placeholder="Selecciona bodega o área"
              options={locationOptions}
              value={locationId}
              onChange={setLocationId}
              required
            />
          </div>
          {onOpenCreateLocation && (
            <button
              type="button"
              onClick={onOpenCreateLocation}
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
          )}
        </div>

        {mode === 'ingreso' ? (
          <>
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <RecursosDropdown
                  label="Proveedor"
                  placeholder="Sin proveedor (donación / inicial)"
                  options={supplierOptions}
                  value={supplierId}
                  onChange={setSupplierId}
                />
              </div>
              {onOpenCreateSupplier && (
                <button
                  type="button"
                  onClick={onOpenCreateSupplier}
                  aria-label="Registrar proveedor"
                  title="Registrar proveedor"
                  style={THEME_GRADIENT_BUTTON_STYLE}
                  className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl transition hover:opacity-90 ${THEME_GRADIENT_BUTTON_CLASS}`}
                >
                  <FontAwesomeIcon
                    icon={faUser}
                    className="size-4"
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
            <Input
              label="Factura o remisión"
              type="text"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="FV-2231"
            />
          </>
        ) : (
          <div className="space-y-1.5 sm:col-span-2">
            <span className="text-ink-muted block text-xs font-medium">Motivo del egreso *</span>
            <div className="flex flex-wrap gap-2">
              {ISSUE_REASON_CHIPS.map((chip, index) => {
                const active = reasonCode === chip.code
                return (
                  <button
                    key={chip.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setReasonCode(chip.code)}
                    style={getInventarioBadgeStyle(index, active)}
                    className={`min-h-8 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${INVENTARIO_BADGE_CLASS} ${
                      active ? 'shadow-sm ring-1 ring-current/30' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {chip.label}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-ink text-xs font-semibold uppercase tracking-wide">Líneas del documento</span>
          <button
            type="button"
            onClick={() => setLines((prev) => [...prev, { item_id: '', quantity: '1', unit_cost: '0' }])}
            style={THEME_GRADIENT_BUTTON_STYLE}
            className={`min-h-9 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold shadow-xs transition hover:opacity-90 ${THEME_GRADIENT_BUTTON_CLASS}`}
          >
            + Agregar línea
          </button>
        </div>
        {lines.map((line, idx) => (
          <div key={idx} className="grid items-end gap-2 sm:grid-cols-12">
            <div className="flex items-end gap-2 sm:col-span-6">
              <div className="min-w-0 flex-1">
                <RecursosDropdown
                  label={idx === 0 ? 'Artículo' : undefined}
                  placeholder="Selecciona artículo"
                  options={itemOptions}
                  value={line.item_id}
                  onChange={(val) =>
                    setLines((prev) => prev.map((r, i) => (i === idx ? { ...r, item_id: val } : r)))
                  }
                  required
                />
              </div>
              {idx === 0 && onOpenCreateItem && (
                <button
                  type="button"
                  onClick={onOpenCreateItem}
                  aria-label="Crear artículo"
                  title="Crear artículo"
                  style={THEME_GRADIENT_BUTTON_STYLE}
                  className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl transition hover:opacity-90 ${THEME_GRADIENT_BUTTON_CLASS}`}
                >
                  <FontAwesomeIcon
                    icon={faBoxOpen}
                    className="size-4"
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
            <div className="sm:col-span-2">
              <Input
                label={idx === 0 ? 'Cantidad' : undefined}
                type="numeric"
                allowDecimals
                required
                value={line.quantity}
                onValueChange={(raw) =>
                  setLines((prev) => prev.map((r, i) => (i === idx ? { ...r, quantity: raw } : r)))
                }
                placeholder="Cantidad"
              />
            </div>
            {mode === 'ingreso' && (
              <div className="sm:col-span-3">
                <Input
                  label={idx === 0 ? 'Costo COP' : undefined}
                  type="numeric"
                  thousandSeparator="."
                  value={line.unit_cost}
                  onValueChange={(raw) =>
                    setLines((prev) => prev.map((r, i) => (i === idx ? { ...r, unit_cost: raw } : r)))
                  }
                  placeholder="Costo COP"
                />
              </div>
            )}
            <button
              type="button"
              disabled={lines.length === 1}
              onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
              style={THEME_DANGER_BUTTON_STYLE}
              className={`min-h-10 cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 sm:col-span-1 ${THEME_DANGER_BUTTON_CLASS}`}
            >
              Quitar
            </button>
          </div>
        ))}
      </div>

      <Textarea
        label="Notas u observaciones"
        rows={3}
        maxLength={350}
        showCount
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Detalle operativo..."
      />

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          style={THEME_PRIMARY_BUTTON_STYLE}
          className={`min-h-10 cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${THEME_PRIMARY_BUTTON_CLASS}`}
        >
          {submitting
            ? 'Procesando...'
            : mode === 'ingreso'
              ? 'Contabilizar ingreso'
              : 'Contabilizar egreso'}
        </button>
      </div>
    </form>
  )
})
