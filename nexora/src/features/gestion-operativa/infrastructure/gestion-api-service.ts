import { api } from '../../../lib/api'
import type { RoomCatalogItem } from '../../../shared/catalog/domain/catalog-types'
import { FALLBACK_ROOMS } from '../../../shared/catalog/infrastructure/catalog-fallbacks'
import {
  validateStatusCode,
  type StatusCodeValidationResult,
} from '../../../shared/lib/status-code-validator'
import type { DropdownOption } from '../../recursos/domain/dropdown'
import { executeBalancedRequest } from '../../reservas/infrastructure/api-load-balancer'
import { fetchRoles, type FetchRolesResult } from '../../roles/infrastructure/api-roles'
import type { RoleInput } from '../../roles/domain/role'
import type { ApiRole } from '../../roles/domain/role-router'
import { ApiPersonaRepository } from '../../personas/infrastructure/api-persona-repository'
import type { PersonListItem } from '../../personas/domain/persona-list'
import { toPersonaPayload, type PersonaInput } from '../../personas/domain/persona'
import {
  invalidateRoleNameCache,
  resolvePersonsRoleNames,
} from './role-name-resolver'

const GUEST_ROLE_TOKENS = new Set(['huesped', 'huésped', 'guest', 'role-huesped'])

export function isGuestOnlyRoleToken(roleNameOrId: string): boolean {
  const normalized = roleNameOrId
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
  return GUEST_ROLE_TOKENS.has(normalized) || normalized === 'huesped'
}

export function isGuestOnlyPerson(person: PersonListItem): boolean {
  const roles = Array.isArray(person.roles) ? person.roles : []
  if (roles.length === 0) return false
  return roles.every((r) => isGuestOnlyRoleToken(String(r)))
}

export interface CreateRoleApiResult {
  ok: boolean
  role?: ApiRole
  validation: StatusCodeValidationResult
}

export interface CreatePersonApiResult {
  ok: boolean
  updated?: boolean
  person?: PersonListItem
  validation: StatusCodeValidationResult
}

export interface NonGuestPersonsResult {
  persons: PersonListItem[]
  validation: StatusCodeValidationResult
  fromFallback: boolean
}

type PersonsFetchResult = Awaited<ReturnType<ApiPersonaRepository['getPersons']>>

let personsCache: PersonsFetchResult | null = null
let personsInFlight: Promise<PersonsFetchResult> | null = null
let rolesCache: FetchRolesResult | null = null
let rolesInFlight: Promise<FetchRolesResult> | null = null
let roomsCache: DropdownOption[] | null = null
let roomsInFlight: Promise<DropdownOption[]> | null = null

export function invalidateGestionPersonsCache(): void {
  personsCache = null
}

export function invalidateGestionRolesCache(): void {
  rolesCache = null
  invalidateRoleNameCache()
}

async function fetchPersonsSnapshot(forceRefresh = false): Promise<PersonsFetchResult> {
  if (!forceRefresh && personsCache) return personsCache
  if (!forceRefresh && personsInFlight) return personsInFlight

  const request = new ApiPersonaRepository()
    .getPersons()
    .then((result) => {
      personsCache = result
      return result
    })
    .finally(() => {
      if (personsInFlight === request) {
        personsInFlight = null
      }
    })

  personsInFlight = request
  return request
}

export async function fetchGestionRoles(forceRefresh = false): Promise<FetchRolesResult> {
  if (!forceRefresh && rolesCache) return rolesCache
  if (!forceRefresh && rolesInFlight) return rolesInFlight

  const request = fetchRoles()
    .then((result) => {
      rolesCache = result
      return result
    })
    .finally(() => {
      if (rolesInFlight === request) {
        rolesInFlight = null
      }
    })

  rolesInFlight = request
  return request
}

export async function createGestionRole(input: RoleInput): Promise<CreateRoleApiResult> {
  try {
    const response = await executeBalancedRequest(() =>
      api.post<unknown>(
        '/roles',
        {
          name: input.name.trim(),
          description: input.description.trim(),
        },
        { validateStatus: () => true },
      ),
    )

    const validation = validateStatusCode(response.status)
    if (validation.isValid) {
      invalidateGestionRolesCache()
      const raw = response.data as Partial<ApiRole> | undefined
      return {
        ok: true,
        role: {
          id: raw?.id ?? `role-${Date.now().toString(36)}`,
          name: raw?.name ?? input.name.trim(),
          description: raw?.description ?? input.description.trim(),
        },
        validation,
      }
    }

    return { ok: false, validation }
  } catch {
    return {
      ok: false,
      validation: validateStatusCode(500),
    }
  }
}

export async function fetchNonGuestPersonas(): Promise<NonGuestPersonsResult> {
  const result = await fetchPersonsSnapshot()
  const nonGuest = result.data.filter((person) => !isGuestOnlyPerson(person))

  return {
    persons: nonGuest,
    validation: result.validation,
    fromFallback: result.fromFallback,
  }
}

function findMatchingPersonId(
  persons: ReadonlyArray<PersonListItem>,
  documentNumber: string,
  email: string,
): string | null {
  const normDoc = documentNumber.trim().toLowerCase()
  const normEmail = email.trim().toLowerCase()
  const match = persons.find((p) => {
    const pDoc = String(p.document_number ?? '').trim().toLowerCase()
    const pEmail = String(p.email ?? '').trim().toLowerCase()
    return (normDoc && pDoc === normDoc) || (normEmail && pEmail === normEmail)
  })
  return match?.id ?? null
}

function buildPersonRecord(
  id: string,
  payload: ReturnType<typeof toPersonaPayload>,
  createdAt?: string,
): PersonListItem {
  return {
    id,
    document_type: payload.document_type,
    document_number: payload.document_number,
    name: payload.name,
    phone_number: payload.phone_number,
    email: payload.email,
    date_of_birth: payload.date_of_birth ?? '',
    gender: payload.gender ?? '',
    nationality: payload.nationality,
    roles: payload.roles ?? [],
    created_at: createdAt ?? new Date().toISOString(),
  }
}

export async function createNonGuestPersona(input: PersonaInput): Promise<CreatePersonApiResult> {
  try {
    const payload = toPersonaPayload(input)
    const snapshot = await fetchPersonsSnapshot()
    let existingId = findMatchingPersonId(
      snapshot.data,
      payload.document_number,
      payload.email,
    )

    if (existingId) {
      const putRes = await executeBalancedRequest(() =>
        api.put<unknown>(`/persons/${existingId}`, payload, {
          headers: { 'Content-Type': 'application/json' },
          validateStatus: () => true,
        }),
      )
      const putValidation = validateStatusCode(putRes.status)
      if (putValidation.isValid) {
        invalidateGestionPersonsCache()
        const data = putRes.data as Partial<PersonListItem> | undefined
        return {
          ok: true,
          updated: true,
          person: buildPersonRecord(data?.id ?? existingId, payload, data?.created_at),
          validation: putValidation,
        }
      }
      return { ok: false, updated: true, validation: putValidation }
    }

    const response = await executeBalancedRequest(() =>
      api.post<unknown>('/persons', payload, {
        headers: { 'Content-Type': 'application/json' },
        validateStatus: () => true,
      }),
    )

    if (response.status === 409) {
      const refreshed = await fetchPersonsSnapshot(true)
      existingId = findMatchingPersonId(
        refreshed.data,
        payload.document_number,
        payload.email,
      )
      if (existingId) {
        const putRes = await executeBalancedRequest(() =>
          api.put<unknown>(`/persons/${existingId}`, payload, {
            headers: { 'Content-Type': 'application/json' },
            validateStatus: () => true,
          }),
        )
        const putValidation = validateStatusCode(putRes.status)
        if (putValidation.isValid) {
          invalidateGestionPersonsCache()
          const data = putRes.data as Partial<PersonListItem> | undefined
          return {
            ok: true,
            updated: true,
            person: buildPersonRecord(data?.id ?? existingId, payload, data?.created_at),
            validation: putValidation,
          }
        }
        return { ok: false, updated: true, validation: putValidation }
      }
    }

    const validation = validateStatusCode(response.status)
    if (validation.isValid) {
      invalidateGestionPersonsCache()
      const data = response.data as Partial<PersonListItem> | undefined
      return {
        ok: true,
        updated: false,
        person: buildPersonRecord(
          data?.id ?? `person-${Date.now().toString(36)}`,
          payload,
          data?.created_at,
        ),
        validation,
      }
    }

    return { ok: false, validation }
  } catch {
    return {
      ok: false,
      validation: validateStatusCode(500),
    }
  }
}

interface RawRoomLike {
  id?: string | number
  number?: string | number
  floor?: string | number
  status?: string
}

function mapRoomsToDropdownOptions(rooms: ReadonlyArray<RawRoomLike>): DropdownOption[] {
  return rooms
    .filter((room) => room.id != null && room.number != null)
    .map((room) => {
      const id = String(room.id)
      const num = String(room.number)
      const floorText = room.floor != null ? ` · Piso ${room.floor}` : ''
      return {
        value: id,
        label: `Habitación ${num}${floorText}`,
        id,
        rawName: num,
      }
    })
    .sort((a, b) => a.label.localeCompare(b.label, 'es', { numeric: true }))
}

export interface ResponsableDropdownItem {
  option: DropdownOption
  group: 'personas' | 'huespedes'
  roles: string[]
}

export interface PersonsCatalogBundle {
  nonGuestPersonas: PersonListItem[]
  responsableItems: ResponsableDropdownItem[]
}

export function toResponsableDropdownItem(
  person: PersonListItem,
): ResponsableDropdownItem {
  const isGuest = isGuestOnlyPerson(person)
  const group: 'personas' | 'huespedes' = isGuest ? 'huespedes' : 'personas'
  const roles = Array.isArray(person.roles)
    ? person.roles.map((r) => String(r))
    : []

  return {
    group,
    roles,
    option: {
      value: person.id,
      label: person.name,
      id: person.id,
      rawName: person.name,
    },
  }
}

function mapResponsablesFromPersons(
  persons: ReadonlyArray<PersonListItem>,
): ResponsableDropdownItem[] {
  const mapped: ResponsableDropdownItem[] = persons.map(toResponsableDropdownItem)

  return mapped.sort((a, b) => {
    if (a.group !== b.group) return a.group === 'personas' ? -1 : 1
    return a.option.label.localeCompare(b.option.label, 'es')
  })
}

/**
 * Obtiene en una única llamada GET /persons tanto el listado de personal no huésped
 * como las opciones agrupadas para el selector de responsables.
 */
export async function fetchPersonsCatalogBundle(
  forceRefresh = false,
): Promise<PersonsCatalogBundle> {
  const result = await fetchPersonsSnapshot(forceRefresh)
  const personsWithRoleNames = await resolvePersonsRoleNames(result.data)
  return {
    nonGuestPersonas: personsWithRoleNames.filter(
      (person) => !isGuestOnlyPerson(person),
    ),
    responsableItems: mapResponsablesFromPersons(personsWithRoleNames),
  }
}

export async function fetchResponsablesDropdownOptions(): Promise<
  ResponsableDropdownItem[]
> {
  const result = await fetchPersonsSnapshot()
  const personsWithRoleNames = await resolvePersonsRoleNames(result.data)
  return mapResponsablesFromPersons(personsWithRoleNames)
}

export async function fetchHabitacionDropdownOptions(
  forceRefresh = false,
): Promise<DropdownOption[]> {
  if (!forceRefresh && roomsCache) return roomsCache
  if (!forceRefresh && roomsInFlight) return roomsInFlight

  const request = (async () => {
    try {
      const response = await executeBalancedRequest(() =>
        api.get<unknown>('/room', { validateStatus: () => true }),
      )
      const validation = validateStatusCode(response.status)
      if (validation.isValid) {
        let rawList: RawRoomLike[] = []
        if (Array.isArray(response.data)) {
          rawList = response.data as RawRoomLike[]
        } else if (
          response.data &&
          typeof response.data === 'object' &&
          Array.isArray((response.data as { data?: unknown[] }).data)
        ) {
          rawList = (response.data as { data: RawRoomLike[] }).data
        }
        const mapped = mapRoomsToDropdownOptions(rawList)
        if (mapped.length > 0) {
          roomsCache = mapped
          return mapped
        }
      }
    } catch {
      // Respaldo transparente si el servidor no responde
    }

    const fallback = mapRoomsToDropdownOptions(
      Object.values(FALLBACK_ROOMS) as RoomCatalogItem[],
    )
    roomsCache = fallback
    return fallback
  })().finally(() => {
    if (roomsInFlight === request) {
      roomsInFlight = null
    }
  })

  roomsInFlight = request
  return request
}
