import { api } from '../../../lib/api'
import {
  validateStatusCode,
  type PlanetAlertProps,
  type StatusCodeValidationResult,
} from '../../../shared/lib/status-code-validator'
import { executeBalancedRequest } from '../../reservas/infrastructure/api-load-balancer'
import type { StorageLocation } from '../domain/inventario'

export interface LocationHierarchyOption {
  id: string
  name: string
  headquartersId?: string
  subHeadquartersId?: string
}

export interface CreateStorageLocationPayload {
  headquarters_id: string
  sub_headquarters_id: string | null
  building_id: string | null
  name: string
  kind: string
  status: 'active' | 'inactive'
}

export interface CreateStorageLocationResult {
  ok: boolean
  location?: StorageLocation
  validation: StatusCodeValidationResult
  alertProps: PlanetAlertProps
}

function unwrapArray(data: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(data)) {
    return data.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
  }
  if (data && typeof data === 'object' && Array.isArray((data as { data?: unknown[] }).data)) {
    return (data as { data: unknown[] }).data.filter(
      (x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'),
    )
  }
  return []
}

export async function fetchHeadquartersForInventory(): Promise<LocationHierarchyOption[]> {
  try {
    const response = await executeBalancedRequest(() =>
      api.get<unknown>('/headquarters', { validateStatus: () => true }),
    )
    const validation = validateStatusCode(response.status)
    if (!validation.isValid) return []
    return unwrapArray(response.data)
      .filter((r) => r.id != null)
      .map((r) => ({
        id: String(r.id).trim(),
        name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : String(r.id),
      }))
  } catch {
    return []
  }
}

export async function fetchSubHeadquartersForInventory(
  headquarterId: string,
): Promise<LocationHierarchyOption[]> {
  const cleanId = headquarterId.trim()
  if (!cleanId) return []
  try {
    const response = await executeBalancedRequest(() =>
      api.get<unknown>(`/sub-headquarters/by-headquarter/${encodeURIComponent(cleanId)}`, {
        validateStatus: () => true,
      }),
    )
    const validation = validateStatusCode(response.status)
    if (!validation.isValid) return []
    return unwrapArray(response.data)
      .filter((r) => r.id != null)
      .map((r) => ({
        id: String(r.id).trim(),
        name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : String(r.id),
        headquartersId: cleanId,
      }))
  } catch {
    return []
  }
}

export async function fetchBuildingsForInventory(): Promise<LocationHierarchyOption[]> {
  try {
    const response = await executeBalancedRequest(() =>
      api.get<unknown>('/building', { validateStatus: () => true }),
    )
    const validation = validateStatusCode(response.status)
    if (!validation.isValid) return []
    return unwrapArray(response.data)
      .filter((r) => r.id != null)
      .map((r) => ({
        id: String(r.id).trim(),
        name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : 'Edificio',
        headquartersId:
          typeof r.headquarters_id === 'string' ? r.headquarters_id : undefined,
        subHeadquartersId:
          typeof r.sub_headquarters_id === 'string' ? r.sub_headquarters_id : undefined,
      }))
  } catch {
    return []
  }
}

function buildLocationAlertProps(
  validation: StatusCodeValidationResult,
  responseData?: unknown,
): PlanetAlertProps {
  if (validation.alertProps) {
    return validation.alertProps
  }

  if (validation.isValid) {
    return {
      variant: 'success',
      planet: 'earth',
      title: 'Ubicación creada',
      message: '¡Excelente! La ubicación de almacenamiento quedó registrada y disponible.',
    }
  }

  const detail =
    responseData &&
    typeof responseData === 'object' &&
    'detail' in responseData &&
    typeof (responseData as { detail?: unknown }).detail === 'string'
      ? (responseData as { detail: string }).detail
      : null

  return {
    variant: validation.variant,
    planet: validation.planet,
    title: validation.title ?? 'Aviso del servidor',
    message:
      detail ??
      validation.message ??
      'Tus datos siguen seguros. Verifica los campos e inténtalo nuevamente.',
  }
}

export async function createStorageLocationBalanced(
  payload: CreateStorageLocationPayload,
): Promise<CreateStorageLocationResult> {
  try {
    const response = await executeBalancedRequest(() =>
      api.post<unknown>('/api/v1/storage-locations', payload, {
        headers: { 'Content-Type': 'application/json' },
        validateStatus: () => true,
      }),
    )

    const validation = validateStatusCode(response.status)
    return {
      ok: validation.isValid,
      location: validation.isValid ? (response.data as StorageLocation) : undefined,
      validation,
      alertProps: buildLocationAlertProps(validation, response.data),
    }
  } catch {
    const validation = validateStatusCode(0)
    return {
      ok: false,
      validation,
      alertProps: buildLocationAlertProps(validation),
    }
  }
}
