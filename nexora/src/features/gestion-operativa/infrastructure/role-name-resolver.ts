import { api } from '../../../lib/api'
import { BoundedTtlCache } from '../../../shared/lib/bounded-ttl-cache'
import {
  validateStatusCode,
  type StatusCodeValidationResult,
} from '../../../shared/lib/status-code-validator'
import type { PersonListItem } from '../../personas/domain/persona-list'
import { executeBalancedRequest } from '../../reservas/infrastructure/api-load-balancer'

interface RoleByIdPayload {
  id?: string
  name?: string
  description?: string
  data?: {
    id?: string
    name?: string
    description?: string
  }
}

const roleNameCache = new BoundedTtlCache<string>({
  maxEntries: 100,
  ttlMs: 5 * 60 * 1000,
})
const roleInFlight = new Map<string, Promise<string>>()

export function invalidateRoleNameCache(): void {
  roleNameCache.clear()
}

function extractRoleName(data: unknown, fallback: string): string {
  if (!data || typeof data !== 'object') return fallback
  const payload = data as RoleByIdPayload
  const direct = typeof payload.name === 'string' ? payload.name.trim() : ''
  if (direct) return direct
  const nested =
    payload.data && typeof payload.data.name === 'string'
      ? payload.data.name.trim()
      : ''
  return nested || fallback
}

export interface FetchRoleByIdResult {
  ok: boolean
  roleName: string | null
  validation: StatusCodeValidationResult
}

/**
 * Consulta directa `GET /roles/{id}` con balanceador de carga y validador de status code.
 */
export async function fetchRoleNameById(
  roleId: string,
): Promise<FetchRoleByIdResult> {
  const token = String(roleId ?? '').trim()
  if (!token) {
    return {
      ok: false,
      roleName: null,
      validation: validateStatusCode(400),
    }
  }

  try {
    const response = await executeBalancedRequest(() =>
      api.get<unknown>(`/roles/${encodeURIComponent(token)}`, {
        validateStatus: () => true,
      }),
    )
    const validation = validateStatusCode(response.status)
    if (validation.isValid) {
      const roleName = extractRoleName(response.data, '')
      if (roleName) {
        roleNameCache.set(token, roleName)
      }
      return {
        ok: true,
        roleName: roleName || null,
        validation,
      }
    }
    return { ok: false, roleName: null, validation }
  } catch {
    return {
      ok: false,
      roleName: null,
      validation: validateStatusCode(500),
    }
  }
}

/**
 * Consulta `GET /roles/{id}` para obtener el nombre legible del rol
 * usando caché acotada y deduplicación en vuelo.
 */
export async function resolveRoleNameById(roleToken: string): Promise<string> {
  const token = String(roleToken ?? '').trim()
  if (!token) return ''

  const cached = roleNameCache.get(token)
  if (cached) return cached

  const pending = roleInFlight.get(token)
  if (pending) return pending

  const request = (async () => {
    try {
      const response = await executeBalancedRequest(() =>
        api.get<unknown>(`/roles/${encodeURIComponent(token)}`, {
          validateStatus: () => true,
        }),
      )
      const validation = validateStatusCode(response.status)
      if (validation.isValid) {
        const resolved = extractRoleName(response.data, token)
        roleNameCache.set(token, resolved)
        return resolved
      }
    } catch {
      // Si el token ya es un nombre o el endpoint no responde, conserva el token
    }
    return token
  })().finally(() => {
    if (roleInFlight.get(token) === request) {
      roleInFlight.delete(token)
    }
  })

  roleInFlight.set(token, request)
  return request
}

/**
 * Resuelve en lote los IDs de roles de un listado de personas mediante `GET /roles/{id}`.
 */
export async function resolvePersonsRoleNames(
  persons: ReadonlyArray<PersonListItem>,
): Promise<PersonListItem[]> {
  const uniqueTokens = new Set<string>()
  for (const person of persons) {
    if (!Array.isArray(person.roles)) continue
    for (const raw of person.roles) {
      const token = String(raw ?? '').trim()
      if (token) uniqueTokens.add(token)
    }
  }

  if (uniqueTokens.size === 0) return [...persons]

  const entries = await Promise.all(
    Array.from(uniqueTokens).map(
      async (token) => [token, await resolveRoleNameById(token)] as const,
    ),
  )
  const roleMap = new Map<string, string>(entries)

  return persons.map((person) => {
    const roles = Array.isArray(person.roles)
      ? person.roles.map((r) => {
          const token = String(r ?? '').trim()
          return roleMap.get(token) ?? token
        })
      : []
    return { ...person, roles }
  })
}
