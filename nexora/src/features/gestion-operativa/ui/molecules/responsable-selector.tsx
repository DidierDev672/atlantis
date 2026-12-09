import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPencil } from '@fortawesome/free-solid-svg-icons'
import { readAuthUser } from '../../../../shared/auth-storage'
import { Loading } from '../../../../shared/loading'
import { RecursosDropdown } from '../../../recursos/ui/molecules/recursos-dropdown'
import type { ResponsableDropdownItem } from '../../infrastructure/gestion-api-service'
import { fetchRoleNameById } from '../../infrastructure/role-name-resolver'

export type ResponsableGroupFilter = 'todos' | 'personas' | 'huespedes'

export interface ResponsableSelectorProps {
  items: ReadonlyArray<ResponsableDropdownItem>
  isLoading?: boolean
  isDisabled?: boolean
  value: string
  allowedRoles?: ReadonlyArray<string>
  onSelect: (id: string, name: string) => void
}

function normalizeRoleToken(role: string): string {
  return role
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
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
  isDisabled = false,
  value,
  allowedRoles,
  onSelect,
}: ResponsableSelectorProps) {
  const [groupFilter, setGroupFilter] = useState<ResponsableGroupFilter>('todos')
  const [isLocked, setIsLocked] = useState(isDisabled)
  const [detectingRole, setDetectingRole] = useState(false)
  const [detectedRoleName, setDetectedRoleName] = useState<string | null>(null)
  const autoSelectedRef = useRef(false)

  useEffect(() => {
    const authUser = readAuthUser()
    const rawRolId = authUser?.rol_id ?? authUser?.role_id
    const rolId = typeof rawRolId === 'string' ? rawRolId.trim() : ''
    if (!rolId) return

    let cancelled = false
    setDetectingRole(true)

    void fetchRoleNameById(rolId)
      .then((res) => {
        if (cancelled) return
        if (res.ok && res.roleName) {
          setDetectedRoleName(res.roleName)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setDetectingRole(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  const roleFilteredItems = useMemo(() => {
    if (!allowedRoles || allowedRoles.length === 0) return items
    const allowedSet = new Set(allowedRoles.map(normalizeRoleToken))
    return items.filter((item) =>
      item.roles.some((role) => allowedSet.has(normalizeRoleToken(role))),
    )
  }, [items, allowedRoles])

  useEffect(() => {
    if (autoSelectedRef.current || value || !detectedRoleName) return
    if (roleFilteredItems.length === 0) return

    const targetRole = normalizeRoleToken(detectedRoleName)
    const authUser = readAuthUser()
    const sessionUserId =
      typeof authUser?.id === 'string'
        ? authUser.id.trim()
        : typeof authUser?.person_id === 'string'
          ? authUser.person_id.trim()
          : ''
    const sessionName =
      typeof authUser?.name_full === 'string'
        ? authUser.name_full.trim().toLowerCase()
        : typeof authUser?.name === 'string'
          ? authUser.name.trim().toLowerCase()
          : ''

    const matchingByRole = roleFilteredItems.filter((item) =>
      item.roles.some((role) => normalizeRoleToken(role) === targetRole),
    )

    const exactMatch =
      matchingByRole.find(
        (item) =>
          (sessionUserId && item.option.value === sessionUserId) ||
          (sessionName &&
            (item.option.rawName ?? '').trim().toLowerCase() === sessionName),
      ) ?? matchingByRole[0]

    if (exactMatch) {
      autoSelectedRef.current = true
      onSelect(
        exactMatch.option.value,
        exactMatch.option.rawName ?? exactMatch.option.label,
      )
    }
  }, [detectedRoleName, onSelect, roleFilteredItems, value])

  const counts = useMemo(() => {
    let personas = 0
    let huespedes = 0
    for (const item of roleFilteredItems) {
      if (item.group === 'personas') personas++
      else huespedes++
    }
    return { todos: roleFilteredItems.length, personas, huespedes }
  }, [roleFilteredItems])

  const filteredOptions = useMemo(() => {
    const matching =
      groupFilter === 'todos'
        ? roleFilteredItems
        : roleFilteredItems.filter((item) => item.group === groupFilter)
    return matching.map((item) => item.option)
  }, [roleFilteredItems, groupFilter])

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

      {detectingRole && (
        <Loading
          visible
          variant="block"
          size="sm"
          label="Detectando responsable según rol de sesión…"
          delay={0}
          minDuration={200}
        />
      )}

      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <RecursosDropdown
            label="Responsable"
            placeholder="Selecciona una persona o huésped…"
            options={filteredOptions}
            isLoading={isLoading || detectingRole}
            isDisabled={isLocked}
            value={value}
            onChange={(val) => {
              const found = roleFilteredItems.find((i) => i.option.value === val)
              onSelect(val, found?.option.rawName ?? found?.option.label ?? val)
            }}
            onSelectOption={(opt) => {
              onSelect(opt.id || opt.value, opt.rawName ?? opt.label)
            }}
          />
        </div>

        <button
          type="button"
          onClick={() => setIsLocked((prev) => !prev)}
          aria-pressed={!isLocked}
          aria-label={
            isLocked
              ? 'Habilitar selección de responsable'
              : 'Bloquear selección de responsable'
          }
          title={isLocked ? 'Editar responsable' : 'Bloquear responsable'}
          className={`focus-visible:ring-primary/40 grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border transition focus-visible:ring-2 focus-visible:outline-none ${
            isLocked
              ? 'border-line bg-panel text-ink-muted hover:border-primary/45 hover:text-ink'
              : 'border-primary bg-primary/12 text-primary'
          }`}
        >
          <FontAwesomeIcon
            icon={faPencil}
            className="size-3.5"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  )
})
