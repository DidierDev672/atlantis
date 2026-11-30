import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useEffect,
  useState,
  type ComponentProps,
  type ComponentType,
} from 'react';
import { cn } from '../lib/cn';
import {
  ChevronDownIcon,
  LogOutIcon,
  SettingsIcon,
  UserIcon,
} from '../icons';
import { MenuItem, MenuPopover } from './menu-popover';
import { useNavbarUser } from '../../application/use-navbar-user';
import { canAccessRoute, clearAuthSession } from '../../../../shared/auth-storage';
import type { NavId } from '../navigation';

type LogoutGoodbyeModalProps = ComponentProps<
  typeof import('./logout-goodbye-modal')['LogoutGoodbyeModal']
>;

const LazyLogoutGoodbyeModal = lazy<ComponentType<LogoutGoodbyeModalProps>>(
  async () => {
    try {
      const mod = await import('./logout-goodbye-modal');
      return { default: mod.LogoutGoodbyeModal };
    } catch (error) {
      console.error('Error cargando LogoutGoodbyeModal:', error);
      const Fallback: ComponentType<LogoutGoodbyeModalProps> = ({
        onComplete,
      }) => {
        useEffect(() => {
          onComplete();
        }, [onComplete]);
        return null;
      };
      return { default: Fallback };
    }
  }
);

export interface UserMenuProps {
  onNavigate?: (id: NavId) => void;
  onLogout?: () => void;
}

export const UserMenu = memo(function UserMenu({
  onNavigate,
  onLogout,
}: UserMenuProps = {}) {
  const { name, initials, email } = useNavbarUser();
  const [showGoodbye, setShowGoodbye] = useState(false);
  const [farewellName, setFarewellName] = useState('');
  const showConfiguracion = canAccessRoute('configuracion');

  const handleLogoutClick = useCallback(() => {
    // 1. Guardar nombre antes de limpiar sesión
    setFarewellName(name);
    // 2. Borrar auth_user y tokens de acceso inmediatamente
    clearAuthSession();
    // 3. Mostrar experiencia de despedida bajo demanda
    setShowGoodbye(true);
  }, [name]);

  const handleCompleteLogout = useCallback(() => {
    setShowGoodbye(false);
    onLogout?.();
    window.dispatchEvent(new Event('nexora:auth-logout'));
  }, [onLogout]);

  const handleOpenProfile = useCallback(() => {
    onNavigate?.('perfil');
  }, [onNavigate]);

  const handleOpenConfig = useCallback(() => {
    onNavigate?.('configuracion');
  }, [onNavigate]);

  return (
    <>
      <MenuPopover
        label="Menú de perfil"
        align="right"
        triggerClassName="h-10 rounded-full border-transparent bg-transparent px-1 hover:bg-primary/5 cursor-pointer"
        renderTrigger={(open) => (
          <span className="flex items-center gap-1.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-cream">
              {initials}
            </span>
            <ChevronDownIcon
              className={cn(
                'hidden size-4 text-ink-muted transition-transform min-[420px]:block',
                open && 'rotate-180'
              )}
            />
          </span>
        )}
      >
        <div className="flex items-center gap-3 border-b border-line px-3 py-3">
          <span className="grid size-10 place-items-center rounded-full bg-primary text-sm font-bold text-cream">
            {initials}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-ink">
              {name}
            </span>
            <span className="block text-xs text-ink-muted">{email}</span>
          </span>
        </div>
        <div className="p-1.5">
          <MenuItem
            icon={<UserIcon className="size-4" />}
            label="Ver mi perfil"
            onClick={handleOpenProfile}
          />
          {showConfiguracion && (
            <MenuItem
              icon={<SettingsIcon className="size-4" />}
              label="Configuración"
              onClick={handleOpenConfig}
            />
          )}
          <MenuItem
            icon={<LogOutIcon className="size-4" />}
            label="Cerrar sesión"
            danger
            onClick={handleLogoutClick}
          />
        </div>
      </MenuPopover>

      {showGoodbye && (
        <Suspense fallback={null}>
          <LazyLogoutGoodbyeModal
            userName={farewellName}
            onComplete={handleCompleteLogout}
          />
        </Suspense>
      )}
    </>
  );
});
