import { memo, useMemo, useState } from 'react'
import { RecursosDropdown } from '../../../recursos/ui/molecules/recursos-dropdown'
import type { ResponsableDropdownItem } from '../../infrastructure/gestion-api-service'

export type ResponsableGroupFilter = 'todos' | 'personas' | 'huespedes'

export interface ResponsableSelectorProps {
  items: ReadonlyArray<ResponsableDropdownItem>
  isLoading?: boolean
  value: string
  onSelect: (id: string, name: string) => void
}

const GROUP_FILTERS: ReadonlyArray<{
  id: ResponsableGroupFilter
  label: string
}> = [
  { id: 'todos', label: 'Todos' },
  { id: 'personas', label: 'Personas' },
  { id: 'huespedes', label: 'Huéspedes' },
] as const

/**
 * Molécula: Selector de responsable agrupado por Personas y Huéspedes
 * consumiendo el endpoint REST `/persons` vía `RecursosDropdown`.
 */
export const ResponsableSelector = memo(function ResponsableSelector({
  items,
  isLoading = false,
  value,
  onSelect,
}: ResponsableSelectorProps) {
  const [groupFilter, setGroupFilter] = useState<ResponsableGroupFilter>('todos')

  const counts = useMemo(() => {
    let personas = 0
    let huespedes = 0
    for (const item of items) {
      if (item.group === 'personas') personas++
      else huespedes++
    }
    return { todos: items.length, personas, huespedes }
  }, [items])

  const filteredOptions = useMemo(() => {
    const matching =
      groupFilter === 'todos'
        ? items
        : items.filter((item) => item.group === groupFilter)
    return matching.map((item) => item.option)
  }, [items, groupFilter])

  return (
    <div className="border-line/70 bg-canvas/40 flex flex-col gap-3 rounded-2xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-ink text-xs font-semibold">
          Grupo de responsables
        </span>
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filtrar responsables por grupo"
        >
          {GROUP_FILTERS.map((group) => {
            const active = groupFilter === group.id
            return (
              <button
                key={group.id}
                type="button"
                aria-pressed={active}
                onClick={() => setGroupFilter(group.id)}
                className={`min-h-8 cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'border-primary bg-primary text-cream'
                    : 'border-line bg-panel text-ink-muted hover:border-primary/40 hover:text-ink'
                }`}
              >
                {group.label} ({counts[group.id]})
              </button>
            )
          })}
        </div>
      </div>

      <RecursosDropdown
        label="Responsable"
        placeholder="Selecciona una persona o huésped…"
        options={filteredOptions}
        isLoading={isLoading}
        value={value}
        onChange={(val) => {
          const found = items.find((i) => i.option.value === val)
          onSelect(val, found?.option.rawName ?? found?.option.label ?? val)
        }}
        onSelectOption={(opt) => {
          onSelect(opt.id || opt.value, opt.rawName ?? opt.label)
        }}
      />
    </div>
  )
})
