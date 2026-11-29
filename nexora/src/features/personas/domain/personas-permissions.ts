import {
  canAccessGestionOperativaPage,
  extractNormalizedUserRoles,
} from '../../../shared/auth-storage'

export { extractNormalizedUserRoles }

/**
 * Determina si el usuario actual puede visualizar y usar la pestaña
 * "Registrar nueva persona" en el módulo de personas/registros.
 *
 * Regla de acceso exclusivo:
 * - Super admin (`super_admin` / `superadmin` / `soporte`)
 * - Administrador (`administrador` / `admin`)
 * - Usuario con ambos roles incluidos (`administrador` + `recepcionista`)
 *
 * Un usuario con rol únicamente de recepcionista (sin administrador) no tiene acceso.
 */
export function canRegisterNewPerson(): boolean {
  return canAccessGestionOperativaPage()
}

/**
 * Suscribe un listener reactivo compatible con `useSyncExternalStore`
 * para recalcular permisos cuando cambia la sesión o el almacenamiento local.
 */
export function subscribeToAuthPermissionChanges(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener('nexora:auth-change', onStoreChange)
  window.addEventListener('storage', onStoreChange)
  return () => {
    window.removeEventListener('nexora:auth-change', onStoreChange)
    window.removeEventListener('storage', onStoreChange)
  }
}
