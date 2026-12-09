import { api } from '../../../lib/api'
import {
  validateStatusCode,
  type PlanetAlertProps,
  type StatusCodeValidationResult,
} from '../../../shared/lib/status-code-validator'
import { executeBalancedRequest } from '../../reservas/infrastructure/api-load-balancer'
import type { Supplier } from '../domain/inventario'

export interface CreateSupplierPayload {
  name: string
  tax_id: string
  phone: string
  email: string
  status: 'active' | 'inactive'
}

export interface CreateSupplierResult {
  ok: boolean
  supplier?: Supplier
  validation: StatusCodeValidationResult
  alertProps: PlanetAlertProps
}

function buildSupplierAlertProps(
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
      title: 'Proveedor registrado',
      message: '¡Excelente! El proveedor quedó guardado y disponible para tus movimientos.',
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

export async function createSupplierBalanced(
  payload: CreateSupplierPayload,
): Promise<CreateSupplierResult> {
  try {
    const response = await executeBalancedRequest(() =>
      api.post<unknown>('/api/v1/suppliers', payload, {
        headers: { 'Content-Type': 'application/json' },
        validateStatus: () => true,
      }),
    )

    const validation = validateStatusCode(response.status)
    return {
      ok: validation.isValid,
      supplier: validation.isValid ? (response.data as Supplier) : undefined,
      validation,
      alertProps: buildSupplierAlertProps(validation, response.data),
    }
  } catch {
    const validation = validateStatusCode(0)
    return {
      ok: false,
      validation,
      alertProps: buildSupplierAlertProps(validation),
    }
  }
}
