import axios from 'axios'
import { api } from '../../../lib/api'
import { BoundedTtlCache } from '../../../shared/lib/bounded-ttl-cache'
import {
  validateStatusCode,
  type StatusCodeValidationResult,
} from '../../../shared/lib/status-code-validator'
import { executeBalancedRequest } from './api-load-balancer'

export interface SharedRoomDto {
  id: string
  number?: string
  floor?: number | string
  room_types_id?: string
  building_id?: string
  price_override?: number | null
  status?: string
  has_reception?: boolean
}

export interface SharedPersonDto {
  id: string
  document_type?: string
  document_number?: string
  first_name?: string
  last_name?: string
  name?: string
  phone_number?: string
  email?: string
}

export interface SharedRoomsResult {
  items: SharedRoomDto[]
  validation: StatusCodeValidationResult
  ok: boolean
}

export interface SharedPersonsResult {
  items: SharedPersonDto[]
  validation: StatusCodeValidationResult
  ok: boolean
}

const CACHE_TTL_MS = 2 * 60 * 1000
const roomsCache = new BoundedTtlCache<string, SharedRoomsResult>(2, CACHE_TTL_MS)
const personsCache = new BoundedTtlCache<string, SharedPersonsResult>(2, CACHE_TTL_MS)

let inFlightRooms: Promise<SharedRoomsResult> | null = null
let inFlightPersons: Promise<SharedPersonsResult> | null = null

function extractList<T>(payload: unknown, keys: string[]): T[] {
  if (Array.isArray(payload)) return payload as T[]
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>
    for (const key of keys) {
      if (Array.isArray(obj[key])) {
        return obj[key] as T[]
      }
    }
  }
  return []
}

export function invalidateSharedReservasCatalog(): void {
  roomsCache.clear()
  personsCache.clear()
}

export function invalidateSharedPersonsCatalog(): void {
  personsCache.clear()
}

/**
 * Obtiene el catálogo `/room` con caché TTL acotada y deduplicación en vuelo,
 * compartido entre la lista de reservas y el formulario de creación.
 */
export async function fetchSharedRooms(options?: {
  forceRefresh?: boolean
}): Promise<SharedRoomsResult> {
  const forceRefresh = Boolean(options?.forceRefresh)
  if (!forceRefresh) {
    const cached = roomsCache.get('rooms')
    if (cached) return cached
    if (inFlightRooms) return inFlightRooms
  }

  const runRooms = async (): Promise<SharedRoomsResult> => {
    try {
      const response = await executeBalancedRequest(() =>
        api.get<unknown>('/room', { validateStatus: () => true }),
      )
      const validation = validateStatusCode(response.status)

      if (validation.isValid) {
        const items = extractList<SharedRoomDto>(response.data, ['rooms', 'data', 'items'])
        const result: SharedRoomsResult = { items, validation, ok: true }
        roomsCache.set('rooms', result)
        return result
      }

      return { items: [], validation, ok: false }
    } catch (error) {
      const status = axios.isAxiosError(error) ? (error.response?.status ?? 0) : 0
      return {
        items: [],
        validation: validateStatusCode(status),
        ok: false,
      }
    }
  }

  const request = runRooms()
  inFlightRooms = request
  void request.finally(() => {
    if (inFlightRooms === request) {
      inFlightRooms = null
    }
  })
  return request
}

/**
 * Obtiene el catálogo `/persons` (con fallback a `/person` ante 404) con caché TTL
 * y deduplicación en vuelo, compartido entre la lista y el formulario de reservas.
 */
export async function fetchSharedPersons(options?: {
  forceRefresh?: boolean
}): Promise<SharedPersonsResult> {
  const forceRefresh = Boolean(options?.forceRefresh)
  if (!forceRefresh) {
    const cached = personsCache.get('persons')
    if (cached) return cached
    if (inFlightPersons) return inFlightPersons
  }

  const runPersons = async (): Promise<SharedPersonsResult> => {
    try {
      let response = await executeBalancedRequest(() =>
        api.get<unknown>('/persons', { validateStatus: () => true }),
      )

      if (response.status === 404) {
        try {
          const fallbackRes = await executeBalancedRequest(() =>
            api.get<unknown>('/person', { validateStatus: () => true }),
          )
          if (validateStatusCode(fallbackRes.status).isValid) {
            response = fallbackRes
          }
        } catch {
          // Mantener respuesta original de /persons
        }
      }

      const validation = validateStatusCode(response.status)

      if (validation.isValid) {
        const items = extractList<SharedPersonDto>(response.data, ['persons', 'data', 'items'])
        const result: SharedPersonsResult = { items, validation, ok: true }
        personsCache.set('persons', result)
        return result
      }

      return { items: [], validation, ok: false }
    } catch (error) {
      const status = axios.isAxiosError(error) ? (error.response?.status ?? 0) : 0
      return {
        items: [],
        validation: validateStatusCode(status),
        ok: false,
      }
    }
  }

  const request = runPersons()
  inFlightPersons = request
  void request.finally(() => {
    if (inFlightPersons === request) {
      inFlightPersons = null
    }
  })
  return request
}
