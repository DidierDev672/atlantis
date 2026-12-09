import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  type ComponentType,
} from 'react';
import { MotionConfig } from 'motion/react';
import { PAGE_META, BACK_TO_CONFIG_PAGES, type NavId } from './ui/navigation';
import { Sidebar } from './ui/organisms/sidebar';
import { Header } from './ui/organisms/header';
import { useDeviceResourceProfile } from '../../shared/lib/use-device-resource-profile';
import {
  canAccessGestionOperativaPage,
  canAccessRoute,
  canManageRolesAndPersonasInGestion,
  getDefaultRouteForCurrentUser,
} from '../../shared/auth-storage';
import { subscribeToAuthPermissionChanges } from '../../features/personas/domain/personas-permissions';
import { Loading } from '../../shared/loading';
import { WelcomePlanetBanner } from '../../shared/ui/WelcomePlanetBanner';
import { HomeOverview } from './ui/organisms/home-overview';
import { PaletteView } from './ui/organisms/palette-view';
import { SedesView } from './ui/organisms/sedes-view';
import { UsuariosPage } from '../../features/usuarios/ui/usuarios-page';
import { PersonasPage } from '../../features/personas/ui/personas-page';
import { RecursosPage } from '../../features/recursos/ui/recursos-page';
import { HabitacionesPage } from '../../features/habitaciones/ui/habitaciones-page';
import { ReservasPage } from '../../features/reservas/ui/reservas-page';
import { RecepcionesPage } from '../../features/recepciones/ui/recepciones-page';
import { SalidasRecepcionesPage } from '../../features/recepciones/ui/salidas-recepciones-page';
import { Cama3dPage } from '../../features/cama3d/ui/cama3d-page';
import { TarifasPage } from '../../features/tarifas/ui/tarifas-page';
import { ConfiguracionesPage } from '../../features/configuraciones/ui/configuraciones-page';
import { AuditoriaPage } from '../../features/auditoria/ui/auditoria-page';
import UserProfile from '../../features/usuarios/ui/UserProfile';
import { ServicioHabitacionesPage } from '../../features/servicio-habitaciones/ui/views/ServicioHabitacionesPage';
import { SectionSoon } from './ui/molecules/section-soon';

const LazyGestionOperativaPage = lazy<ComponentType<Record<string, never>>>(async () => {
  try {
    const mod = await import('../../features/gestion-operativa/ui/gestion-operativa-page');
    return { default: mod.GestionOperativaPage };
  } catch (error) {
    console.error('Error cargando GestionOperativaPage:', error);
    const Fallback: ComponentType<Record<string, never>> = () => (
      <div
        role="alert"
        className="border-danger/30 bg-danger/10 text-danger rounded-xl border p-4 text-sm"
      >
        No fue posible cargar el módulo de Gestión Operativa. Recarga la página e inténtalo de nuevo.
      </div>
    );
    return { default: Fallback };
  }
});

const LazyInventarioPage = lazy<ComponentType<Record<string, never>>>(async () => {
  const mod = await import('../../features/inventario/ui/inventario-page');
  return { default: mod.InventarioPage };
});

export interface DashboardPageProps {
  onLogout?: () => void;
  initialNavId?: NavId;
}

export const DashboardPage = memo(function DashboardPage({
  onLogout,
  initialNavId,
}: DashboardPageProps = {}) {
  const { policy } = useDeviceResourceProfile();
  const canAccessGestion = useSyncExternalStore(
    subscribeToAuthPermissionChanges,
    canAccessGestionOperativaPage,
    () => false,
  );
  const canManageTalent = useSyncExternalStore(
    subscribeToAuthPermissionChanges,
    canManageRolesAndPersonasInGestion,
    () => false,
  );
  const [userNavId, setUserNavId] = useState<NavId | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [hqRevision, setHqRevision] = useState(0);
  const [sidebarPinned, setSidebarPinned] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('nexora.sidebar.pinned') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const handleHeadquarterChange = () => {
      setHqRevision((prev) => prev + 1);
    };
    window.addEventListener('nexora:headquarter-change', handleHeadquarterChange);
    return () => {
      window.removeEventListener(
        'nexora:headquarter-change',
        handleHeadquarterChange,
      );
    };
  }, []);

  const handleToggleSidebarPin = useCallback(() => {
    setSidebarPinned((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('nexora.sidebar.pinned', String(next));
      } catch {
        // localStorage no disponible
      }
      return next;
    });
  }, []);

  // Si el usuario navegó explícitamente y tiene permiso sobre la ruta, se respeta su selección;
  // de lo contrario, se inicia directamente en 'home' para todos los roles autenticados
  const rawActiveId: NavId =
    userNavId ?? initialNavId ?? getDefaultRouteForCurrentUser();
  const activeId: NavId =
    rawActiveId === 'gestion' && !canAccessGestion
      ? getDefaultRouteForCurrentUser()
      : canAccessRoute(rawActiveId)
        ? rawActiveId
        : getDefaultRouteForCurrentUser();

  const rawMeta = PAGE_META[activeId];
  const meta =
    activeId === 'gestion' && !canManageTalent
      ? {
          ...rawMeta,
          title: 'Procesos Operativos',
          subtitle:
            'Crea y gestiona procesos de limpieza, lavandería, mantenimiento y daños.',
        }
      : rawMeta;

  const navigate = useCallback((id: NavId) => {
    const safeId: NavId = canAccessRoute(id) ? id : getDefaultRouteForCurrentUser();
    setUserNavId(safeId);
    setSidebarOpen(false);
  }, []);

  const handleOpenSidebar = useCallback(() => setSidebarOpen(true), []);
  const handleCloseSidebar = useCallback(() => setSidebarOpen(false), []);
  const handleNavigateHome = useCallback(() => navigate('home'), [navigate]);

  const isBackToConfigPage =
    canAccessRoute('configuracion') && BACK_TO_CONFIG_PAGES.includes(activeId);
  const handleBackToConfig = useCallback(() => navigate('configuracion'), [navigate]);

  return (
    <MotionConfig reducedMotion={policy.enableAnimations ? 'user' : 'always'}>
      <div className="bg-canvas text-ink relative min-h-screen">
        <Sidebar
          open={sidebarOpen}
          onClose={handleCloseSidebar}
          activeId={activeId}
          onNavigate={navigate}
          pinned={sidebarPinned}
          onTogglePin={handleToggleSidebarPin}
        />

        <div
          className={`relative z-10 transition-[padding] duration-200 ease-out ${
            sidebarPinned ? 'lg:pl-64' : 'lg:pl-20'
          }`}
        >
          <Header
            title={meta.title}
            subtitle={meta.subtitle}
            onOpenSidebar={handleOpenSidebar}
            onNavigate={navigate}
            onLogout={onLogout}
            canGoBack={isBackToConfigPage}
            onBack={handleBackToConfig}
          />

          <main
            key={hqRevision}
            className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8"
          >
            <WelcomePlanetBanner />
          {activeId === 'home' ? (
            <HomeOverview onNavigate={navigate} />
          ) : activeId === 'perfil' ? (
            <UserProfile />
          ) : activeId === 'sedes' ? (
            <SedesView />
          ) : activeId === 'usuarios' ? (
            <UsuariosPage />
          ) : activeId === 'personas' ? (
            <PersonasPage />
          ) : activeId === 'habitacion' ? (
            <HabitacionesPage />
          ) : activeId === 'tarifas' ? (
            <TarifasPage />
          ) : activeId === 'reservas' ? (
            <ReservasPage />
          ) : activeId === 'recepcion' ? (
            <RecepcionesPage />
          ) : activeId === 'salidas' ? (
            <SalidasRecepcionesPage />
          ) : activeId === 'auditoria' ? (
            <AuditoriaPage />
          ) : activeId === 'cama' ? (
            <Cama3dPage />
          ) : activeId === 'recursos' ? (
            <RecursosPage />
          ) : activeId === 'paletas' ? (
            <PaletteView />
          ) : activeId === 'servicios' ? (
            <ServicioHabitacionesPage />
          ) : activeId === 'inventario' ? (
            <Suspense fallback={<Loading variant="block" label="Cargando inventario…" />}>
              <LazyInventarioPage />
            </Suspense>
          ) : activeId === 'gestion' && canAccessGestion ? (
            <Suspense fallback={<Loading variant="block" label="Cargando gestión operativa…" />}>
              <LazyGestionOperativaPage />
            </Suspense>
          ) : activeId === 'configuracion' ? (
            <ConfiguracionesPage onNavigate={navigate} />
          ) : (
            <SectionSoon
              icon="bed"
              title={meta.title}
              message={meta.soonMessage}
              actionLabel="Volver al resumen"
              onAction={handleNavigateHome}
            />
          )}
        </main>
      </div>
      </div>
    </MotionConfig>
  );
});
