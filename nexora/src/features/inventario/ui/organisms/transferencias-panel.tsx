import { memo, useMemo, useState, type FormEvent } from 'react'
import { Input } from '../../../../shared/ui/Input'
import {
  RecursosDropdown,
  type DropdownOption,
} from '../../../recursos/ui/molecules/recursos-dropdown'
import type { InventoryDocument, InventoryItem, StorageLocation } from '../../domain/inventario'
import * as api from '../../infrastructure/inventario-api'
import {
  INVENTARIO_CARD_CLASS,
  INVENTARIO_CARD_STYLE,
} from '../lib/inventario-theme'

interface TransferenciasPanelProps {
  locations: StorageLocation[]
  items: InventoryItem[]
  documents: InventoryDocument[]
  submitting: boolean
  onRun: (fn: () => Promise<void>, successMessage: string) => Promise<boolean>
}

export const TransferenciasPanel = memo(function TransferenciasPanel({
  locations,
  items,
  documents,
  submitting,
  onRun,
}: TransferenciasPanelProps) {
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const [itemId, setItemId] = useState('')
  const [quantity, setQuantity] = useState('1')

  const locationOptions = useMemo<DropdownOption[]>(
    () => locations.map((l) => ({ value: l.id, label: l.name })),
    [locations],
  )
  const itemOptions = useMemo<DropdownOption[]>(
    () => items.map((it) => ({ value: it.id, label: `${it.sku} · ${it.name}` })),
    [items],
  )

  const transfers = documents.filter((d) => d.type === 'transfer')
  const pendingApproval = documents.filter((d) => d.status === 'draft' && d.requires_approval)

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!fromId || !toId || !itemId) return
    await onRun(async () => {
      await api.createTransfer({
        from_location_id: fromId,
        to_location_id: toId,
        reason_code: 'restock',
        lines: [{ item_id: itemId, quantity: quantity.replace(',', '.') }],
      })
    }, 'Transferencia creada en borrador.')
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        style={INVENTARIO_CARD_STYLE}
        className={`grid items-end gap-3 rounded-2xl border p-5 shadow-sm sm:grid-cols-5 ${INVENTARIO_CARD_CLASS}`}
      >
        <RecursosDropdown
          label="Origen"
          placeholder="Origen"
          options={locationOptions}
          value={fromId}
          onChange={setFromId}
          required
        />
        <RecursosDropdown
          label="Destino"
          placeholder="Destino"
          options={locationOptions}
          value={toId}
          onChange={setToId}
          required
        />
        <RecursosDropdown
          label="Artículo"
          placeholder="Artículo"
          options={itemOptions}
          value={itemId}
          onChange={setItemId}
          required
        />
        <Input
          label="Cantidad"
          type="numeric"
          allowDecimals
          required
          value={quantity}
          onValueChange={setQuantity}
          placeholder="Cantidad"
        />
        <button type="submit" disabled={submitting} className="bg-brand text-brand-ink min-h-10 cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold">
          Crear transferencia
        </button>
      </form>

      <div
        style={INVENTARIO_CARD_STYLE}
        className={`rounded-2xl border p-5 shadow-sm ${INVENTARIO_CARD_CLASS}`}
      >
        <h3 className="text-ink mb-3 text-sm font-semibold">Transferencias y aprobaciones</h3>
        <div className="space-y-2.5">
          {[...transfers, ...pendingApproval].map((doc) => (
            <div key={doc.id} className="border-line bg-canvas flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm">
              <div>
                <span className="text-ink font-semibold">{doc.number}</span>
                <span className="text-ink-muted ml-2 text-xs">
                  {doc.type} · {doc.status} · {doc.reason_code}
                </span>
              </div>
              <div className="flex gap-2">
                {doc.type === 'transfer' && doc.status === 'draft' && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void onRun(async () => { await api.dispatchTransfer(doc.id) }, 'Transferencia despachada.')}
                    className="bg-brand text-brand-ink rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    Despachar
                  </button>
                )}
                {doc.type === 'transfer' && doc.status === 'in_transit' && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void onRun(async () => { await api.receiveTransfer(doc.id) }, 'Transferencia recibida.')}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Recibir
                  </button>
                )}
                {doc.status === 'draft' && doc.requires_approval && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void onRun(async () => { await api.approveDocument(doc.id) }, 'Documento aprobado y contabilizado.')}
                    className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Aprobar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
})
