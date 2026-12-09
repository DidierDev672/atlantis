import { memo } from 'react'
import { formatCOP, type StockBalance } from '../../domain/inventario'
import {
  BRAND_GRADIENT_BUTTON_CLASS,
  INVENTARIO_CARD_CLASS,
  INVENTARIO_CARD_STYLE,
  getBrandGradientButtonStyle,
} from '../lib/inventario-theme'

interface ExistenciasPanelProps {
  balances: StockBalance[]
  onSelectKardex: (itemId: string, locationId: string) => void
  onQuickAction: (tab: 'ingreso' | 'egreso') => void
}

const STATUS_BADGE: Record<StockBalance['stock_status'], string> = {
  normal: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  low: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  out_of_stock: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
}

const STATUS_LABEL: Record<StockBalance['stock_status'], string> = {
  normal: 'Normal',
  low: 'Bajo stock',
  out_of_stock: 'Agotado',
}

export const ExistenciasPanel = memo(function ExistenciasPanel({
  balances,
  onSelectKardex,
  onQuickAction,
}: ExistenciasPanelProps) {
  return (
    <div
      style={INVENTARIO_CARD_STYLE}
      className={`rounded-2xl border p-5 shadow-sm ${INVENTARIO_CARD_CLASS}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-ink text-base font-semibold">Existencias por ubicación</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onQuickAction('ingreso')}
            style={getBrandGradientButtonStyle('ingreso')}
            className={`min-h-10 cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm transition hover:opacity-90 ${BRAND_GRADIENT_BUTTON_CLASS}`}
          >
            + Registrar ingreso
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('egreso')}
            style={getBrandGradientButtonStyle('egreso')}
            className={`min-h-10 cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm transition hover:opacity-90 ${BRAND_GRADIENT_BUTTON_CLASS}`}
          >
            Registrar egreso
          </button>
        </div>
      </div>

      {balances.length === 0 ? (
        <p className="text-ink-muted py-10 text-center text-sm">
          Sin existencias registradas para los filtros actuales.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-line text-ink-muted border-b text-xs uppercase">
              <tr>
                <th className="py-2.5 pr-4">Artículo</th>
                <th className="py-2.5 pr-4">Ubicación</th>
                <th className="py-2.5 pr-4 text-right">Saldo</th>
                <th className="py-2.5 pr-4 text-right">Costo prom.</th>
                <th className="py-2.5 pr-4 text-right">Valor total</th>
                <th className="py-2.5 pr-4">Estado</th>
                <th className="py-2.5 text-right">Kardex</th>
              </tr>
            </thead>
            <tbody className="divide-line divide-y">
              {balances.map((b) => (
                <tr key={`${b.item_id}-${b.location_id}`} className="hover:bg-canvas/50">
                  <td className="py-3 pr-4">
                    <div className="text-ink font-medium">{b.item_name}</div>
                    <div className="text-ink-muted text-xs">{b.item_sku}</div>
                  </td>
                  <td className="text-ink-muted py-3 pr-4">{b.location_name}</td>
                  <td className="text-ink py-3 pr-4 text-right font-semibold">
                    {b.quantity} {b.unit_code}
                  </td>
                  <td className="text-ink-muted py-3 pr-4 text-right">{formatCOP(b.avg_cost)}</td>
                  <td className="text-ink py-3 pr-4 text-right font-medium">{formatCOP(b.total_value)}</td>
                  <td className="py-3 pr-4">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[b.stock_status]}`}>
                      {STATUS_LABEL[b.stock_status]}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onSelectKardex(b.item_id, b.location_id)}
                      className="text-brand text-xs font-medium hover:underline"
                    >
                      Ver kardex
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
})
