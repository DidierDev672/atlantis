import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useState,
  useSyncExternalStore,
  type ComponentType,
} from 'react'
import { MotionConfig, motion } from 'motion/react'
import {
  faBroom,
  faShieldHalved,
  faUserPlus,
} from '@fortawesome/free-solid-svg-icons'
import { staggerContainer } from '../../../design-tokens/motion'
import { PlanetAlert } from '../../../shared/alert/organisms/PlanetAlert'
import {
  canAccessGestionOperativaPage,
  canManageRolesAndPersonasInGestion,
} from '../../../shared/auth-storage'
import { useDeviceResourceProfile } from '../../../shared/lib/use-device-resource-profile'
import { Loading } from '../../../shared/loading'
import { subscribeToAuthPermissionChanges } from '../../personas/domain/personas-permissions'
import { useGestionOperativa } from '../application/use-gestion-operativa'
import type { TipoProceso, ProcesoOperativo } from '../domain/proceso-operativo'
import { GestionCard } from './molecules/gestion-card'
import type { ProcesoDetalleModalProps } from './molecules/proceso-detalle-modal'
import type { ProcesoOperativoDrawerProps } from './organisms/proceso-operativo-drawer'
import { ProcesosRecientesPanel } from './organisms/procesos-recientes-panel'
import type { RegistrarPersonaDrawerProps } from './organisms/registrar-persona-drawer'
import type { RegistrarRolDrawerProps } from './organisms/registrar-rol-drawer'

type ActiveDrawer = 'procesos' | 'roles' | 'personas' | null

function lazyWithFallback<P>(loader: () => Promise<ComponentType<P>>, label: string) {
  return lazy<ComponentType<P>>(async () => {
    try {
      const Component = await loader()
      return { default: Component }
    } catch (error) {
      console.error(`Error cargando ${label}:`, error)
      const Fallback: ComponentType<P> = () => (
        <div
          role="alert"
          className="border-danger/30 bg-danger/10 text-danger rounded-xl border p-4 text-sm"
        >
          No fue posible cargar {label}. Recarga la página e inténtalo de nuevo.
        </div>
      )
      return { default: Fallback }
    }
  })
}

const LazyProcesoOperativoDrawer = lazyWithFallback<ProcesoOperativoDrawerProps>(
  async () =>
    (await import('./organisms/proceso-operativo-drawer')).ProcesoOperativoDrawer,
  'ProcesoOperativoDrawer',
)

const LazyRegistrarRolDrawer = lazyWithFallback<RegistrarRolDrawerProps>(
  async () => (await import('./organisms/registrar-rol-drawer')).RegistrarRolDrawer,
  'RegistrarRolDrawer',
)

const LazyRegistrarPersonaDrawer = lazyWithFallback<RegistrarPersonaDrawerProps>(
  async () =>
    (await import('./organisms/registrar-persona-drawer')).RegistrarPersonaDrawer,
  'RegistrarPersonaDrawer',
)

const LazyProcesoDetalleModal = lazyWithFallback<ProcesoDetalleModalProps>(
  async () => (await import('./molecules/proceso-detalle-modal')).ProcesoDetalleModal,
  'ProcesoDetalleModal',
)

/**
 * Página de Gestión Operativa y Talento.
 * - Super admin, Administrador y rol combinado Administrador + Recepcionista:
 *   acceso completo (Procesos operativos, Gestión de roles y Registrar personas).
 * - Recepcionista: acceso exclusivamente a Procesos operativos.
 */
export const GestionOperativaPage = memo(function GestionOperativaPage() {
  const { policy } = useDeviceResourceProfile()
  const hasAccess = useSyncExternalStore(
    subscribeToAuthPermissionChanges,
    canAccessGestionOperativaPage,
    () => false,
  )
  const canManageTalent = useSyncExternalStore(
    subscribeToAuthPermissionChanges,
    canManageRolesAndPersonasInGestion,
    () => false,
  )

  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>(null)
  const [initialProcesoTipo, setInitialProcesoTipo] = useState<TipoProceso>('limpieza')
  const [selectedProceso, setSelectedProceso] = useState<ProcesoOperativo | null>(null)

  const {
    procesos,
    procesoStats,
    createProceso,
    updateProcesoStatus,
    deleteProceso,
    roles,
    nonGuestRoles,
    rolesLoaded,
    rolesLoading,
    registerRole,
    personas,
    personasLoaded,
    personasLoading,
    registerNonGuestPersona,
    habitacionOptions,
    habitacionesLoading,
    responsableItems,
    responsablesLoading,
    ensureDrawerCatalogs,
  } = useGestionOperativa(hasAccess, canManageTalent)

  const handleOpenProcesos = useCallback(
    (tipo: TipoProceso = 'limpieza') => {
      setInitialProcesoTipo(tipo)
      setActiveDrawer('procesos')
      ensureDrawerCatalogs('procesos')
    },
    [ensureDrawerCatalogs],
  )

  const handleOpenRoles = useCallback(() => {
    if (!canManageTalent) return
    setActiveDrawer('roles')
    ensureDrawerCatalogs('roles')
  }, [canManageTalent, ensureDrawerCatalogs])

  const handleOpenPersonas = useCallback(() => {
    if (!canManageTalent) return
    setActiveDrawer('personas')
    ensureDrawerCatalogs('personas')
  }, [canManageTalent, ensureDrawerCatalogs])

  const handleCloseDrawer = useCallback(() => setActiveDrawer(null), [])
  const handleCloseDetalle = useCallback(() => setSelectedProceso(null), [])

  const effectiveActiveDrawer: ActiveDrawer =
    !canManageTalent && (activeDrawer === 'roles' || activeDrawer === 'personas')
      ? null
      : activeDrawer

  if (!hasAccess) {
    return (
      <section aria-label="Acceso restringido" className="mx-auto max-w-2xl py-8">
        <PlanetAlert
          variant="warning"
          planet="jupiter"
          title="Acceso restringido"
          message="Esta vista está habilitada para Super admin, Administrador y Recepcionista."
        />
      </section>
    )
  }

  return (
    <MotionConfig reducedMotion={policy.enableAnimations ? 'user' : 'always'}>
      <div className="space-y-8 pb-10">
        {/* Grid principal: 3 cards para administración; solo Procesos operativos para recepcionista */}
        <motion.section
          aria-label="Acciones principales de gestión operativa"
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className={
            canManageTalent
              ? 'grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3'
              : 'grid grid-cols-1 gap-5'
          }
        >
          {/* Card 1: Procesos para limpieza, lavandería, mantenimiento y daños */}
          <GestionCard
            title="Procesos operativos"
            badgeText={`${procesoStats.pendientes} activos`}
            icon={faBroom}
            accentClass="bg-sky-500/12 text-sky-700 dark:text-sky-300"
            metrics={[
              { label: 'Limpieza', value: procesoStats.limpieza },
              { label: 'Lavandería', value: procesoStats.lavanderia },
              { label: 'Mant.', value: procesoStats.mantenimiento },
              { label: 'Daños', value: procesoStats.danos },
            ]}
            onAction={() => handleOpenProcesos('limpieza')}
          />

          {/* Card 2: Registrar roles (solo administración) */}
          {canManageTalent && (
            <GestionCard
              title="Registrar roles"
              badgeText={
                rolesLoading
                  ? 'Cargando…'
                  : rolesLoaded
                    ? `${roles.length} roles`
                    : 'Bajo demanda'
              }
              icon={faShieldHalved}
              accentClass="bg-amber-500/12 text-amber-800 dark:text-amber-300"
              metrics={[
                { label: 'Totales', value: rolesLoaded ? roles.length : '—' },
                { label: 'Equipo', value: rolesLoaded ? nonGuestRoles.length : '—' },
                { label: 'Estado', value: 'Activo' },
              ]}
              onAction={handleOpenRoles}
            />
          )}

          {/* Card 3: Registrar personas (solo administración) */}
          {canManageTalent && (
            <GestionCard
              title="Registrar personas"
              badgeText={
                personasLoading
                  ? 'Cargando…'
                  : personasLoaded
                    ? `${personas.length} registros`
                    : 'Bajo demanda'
              }
              icon={faUserPlus}
              accentClass="bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
              metrics={[
                { label: 'Equipo', value: personasLoaded ? personas.length : '—' },
                { label: 'Roles disp.', value: rolesLoaded ? nonGuestRoles.length : '—' },
              ]}
              onAction={handleOpenPersonas}
            />
          )}
        </motion.section>

        {/* Tablero de procesos creados */}
        <ProcesosRecientesPanel
          procesos={procesos}
          onUpdateStatus={updateProcesoStatus}
          onDeleteProceso={deleteProceso}
          onOpenCreate={handleOpenProcesos}
          onSelectProceso={setSelectedProceso}
        />

        {selectedProceso && (
          <Suspense fallback={null}>
            <LazyProcesoDetalleModal
              proceso={selectedProceso}
              onClose={handleCloseDetalle}
            />
          </Suspense>
        )}

        {/* Drawers lazy-loaded (solo montados cuando están activos) */}
        {effectiveActiveDrawer === 'procesos' && (
          <Suspense fallback={<Loading variant="block" label="Abriendo procesos…" />}>
            <LazyProcesoOperativoDrawer
              isOpen
              initialTipo={initialProcesoTipo}
              habitacionOptions={habitacionOptions}
              habitacionesLoading={habitacionesLoading}
              responsableItems={responsableItems}
              responsablesLoading={responsablesLoading}
              onClose={handleCloseDrawer}
              onCreateProceso={createProceso}
            />
          </Suspense>
        )}

        {canManageTalent && effectiveActiveDrawer === 'roles' && (
          <Suspense fallback={<Loading variant="block" label="Abriendo roles…" />}>
            <LazyRegistrarRolDrawer
              isOpen
              roles={roles}
              onClose={handleCloseDrawer}
              onRegisterRole={registerRole}
            />
          </Suspense>
        )}

        {canManageTalent && effectiveActiveDrawer === 'personas' && (
          <Suspense fallback={<Loading variant="block" label="Abriendo registro…" />}>
            <LazyRegistrarPersonaDrawer
              isOpen
              nonGuestRoles={nonGuestRoles}
              onClose={handleCloseDrawer}
              onRegisterPersona={registerNonGuestPersona}
            />
          </Suspense>
        )}
      </div>
    </MotionConfig>
  )
})
