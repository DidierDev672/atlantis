import { api } from '../../../lib/api'
import {
  validateStatusCode,
  type PlanetAlertProps,
  type StatusCodeValidationResult,
} from '../../../shared/lib/status-code-validator'
import { executeBalancedRequest } from '../../reservas/infrastructure/api-load-balancer'
import type {
  InventoryItem,
  ItemCategory,
  ItemKind,
  UnitOfMeasure,
} from '../domain/inventario'

export interface CreateItemBalancedPayload {
  sku: string
  name: string
  category_id: string
  unit_id: string
  kind: ItemKind
  tracking: 'none' | 'lot' | 'serial'
  min_stock: number
  reorder_point: number
}

export interface CreateItemBalancedResult {
  ok: boolean
  item?: InventoryItem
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

export async function fetchItemCategoriesBalanced(): Promise<ItemCategory[]> {
  try {
    const response = await executeBalancedRequest(() =>
      api.get<unknown>('/api/v1/item-categories', { validateStatus: () => true }),
    )
    const validation = validateStatusCode(response.status)
    if (!validation.isValid) return []
    return unwrapArray(response.data)
      .filter((r) => r.id != null)
      .map((r) => ({
        id: String(r.id).trim(),
        name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : String(r.id),
        parent_id: typeof r.parent_id === 'string' ? r.parent_id : null,
      }))
  } catch {
    return []
  }
}

export async function fetchUnitsBalanced(): Promise<UnitOfMeasure[]> {
  try {
    const response = await executeBalancedRequest(() =>
      api.get<unknown>('/api/v1/units', { validateStatus: () => true }),
    )
    const validation = validateStatusCode(response.status)
    if (!validation.isValid) return []
    return unwrapArray(response.data)
      .filter((r) => r.id != null)
      .map((r) => ({
        id: String(r.id).trim(),
        code: typeof r.code === 'string' ? r.code : '',
        name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : String(r.id),
        allows_decimals: Boolean(r.allows_decimals),
      }))
  } catch {
    return []
  }
}

function buildItemAlertProps(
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
      title: 'Artículo creado',
      message: '¡Excelente! El artículo quedó registrado y disponible en el catálogo.',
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
      'Tus datos siguen seguros. Verifica la información e inténtalo nuevamente.',
  }
}

export interface CreateCategoryBalancedResult {
  ok: boolean
  category?: ItemCategory
  validation: StatusCodeValidationResult
  alertProps: PlanetAlertProps
}

export async function createItemCategoryBalanced(payload: {
  name: string
  parent_id: string | null
}): Promise<CreateCategoryBalancedResult> {
  try {
    const response = await executeBalancedRequest(() =>
      api.post<unknown>('/api/v1/item-categories', payload, {
        headers: { 'Content-Type': 'application/json' },
        validateStatus: () => true,
      }),
    )

    const validation = validateStatusCode(response.status)
    const alertProps: PlanetAlertProps = validation.alertProps
      ? validation.alertProps
      : validation.isValid
        ? {
            variant: 'success',
            planet: 'earth',
            title: 'Categoría creada',
            message:
              '¡Excelente! La categoría quedó registrada y lista para asignarse a tus productos.',
          }
        : buildItemAlertProps(validation, response.data)

    return {
      ok: validation.isValid,
      category: validation.isValid ? (response.data as ItemCategory) : undefined,
      validation,
      alertProps,
    }
  } catch {
    const validation = validateStatusCode(0)
    return {
      ok: false,
      validation,
      alertProps: buildItemAlertProps(validation),
    }
  }
}

export async function createItemBalanced(
  payload: CreateItemBalancedPayload,
): Promise<CreateItemBalancedResult> {
  try {
    const response = await executeBalancedRequest(() =>
      api.post<unknown>('/api/v1/items', payload, {
        headers: { 'Content-Type': 'application/json' },
        validateStatus: () => true,
      }),
    )

    const validation = validateStatusCode(response.status)
    return {
      ok: validation.isValid,
      item: validation.isValid ? (response.data as InventoryItem) : undefined,
      validation,
      alertProps: buildItemAlertProps(validation, response.data),
    }
  } catch {
    const validation = validateStatusCode(0)
    return {
      ok: false,
      validation,
      alertProps: buildItemAlertProps(validation),
    }
  }
}
