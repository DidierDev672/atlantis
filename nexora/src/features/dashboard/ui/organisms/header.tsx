import { memo, useMemo } from 'react';
import { motion } from 'motion/react';
import { slideIn } from '../../../../design-tokens/motion';
import { useDeviceResourceProfile } from '../../../../shared/lib/use-device-resource-profile';
import {
  RecursosDropdown,
  type DropdownOption,
} from '../../../recursos/ui/molecules/recursos-dropdown';
import { useActiveHeadquarter } from '../../application/use-active-headquarter';
import { MenuIcon } from '../icons';
import { ThemeToggle } from '../atoms/theme-toggle';
import { HeaderQuickSearch } from '../molecules/header-quick-search';
import { NotificationsMenu } from '../molecules/notifications-menu';
import { UserMenu } from '../molecules/user-menu';
import type { NavId } from '../navigation';

export interface HeaderProps {
  title: string;
  subtitle: string;
  onOpenSidebar: () => void;
  onNavigate?: (id: NavId) => void;
  onLogout?: () => void;
  canGoBack?: boolean;
  onBack?: () => void;
}

export const Header = memo(function Header({
  title,
  subtitle,
  onOpenSidebar,
  onNavigate,
  onLogout,
  canGoBack,
  onBack,
}: HeaderProps) {
  const { policy } = useDeviceResourceProfile();
  const { headquarters, activeHqId, handleHeadquarterSwitch } =
    useActiveHeadquarter();

  const headquarterOptions = useMemo<DropdownOption[]>(
    () =>
      headquarters.map((hq) => ({
        value: hq.id,
        label: hq.name,
        id: hq.id,
        rawName: hq.name,
      })),
    [headquarters]
  );

  return (
    <header
      className={`sticky top-0 z-40 border-b border-line bg-canvas/95 ${
        policy.enableBackdropBlur ? 'backdrop-blur-xs' : ''
      }`}
    >
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <motion.button
          type="button"
          whileTap={policy.enableAnimations ? { scale: 0.95 } : undefined}
          onClick={onOpenSidebar}
          aria-label="Abrir menú de navegación"
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-line bg-panel text-ink-muted outline-none transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-primary/40 lg:hidden"
        >
          <MenuIcon className="size-5" />
        </motion.button>

        {canGoBack && onBack && (
          <motion.button
            type="button"
            whileHover={policy.enableAnimations ? { x: -2 } : undefined}
            whileTap={policy.enableAnimations ? { scale: 0.95 } : undefined}
            onClick={onBack}
            aria-label="Volver atrás a Configuración"
            title="Volver atrás a Configuración"
            className="group flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-line bg-panel px-3 py-1.5 text-xs font-bold text-primary shadow-2xs transition-all hover:border-primary/50 hover:bg-primary/5"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-3.5 text-primary transition-transform group-hover:-translate-x-0.5"
              aria-hidden="true"
            >
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            <span className="hidden sm:inline">Volver atrás</span>
          </motion.button>
        )}

        <motion.div
          key={title}
          variants={policy.enableAnimations ? slideIn : undefined}
          initial={policy.enableAnimations ? 'hidden' : false}
          animate={policy.enableAnimations ? 'visible' : undefined}
          className="min-w-0 flex-1"
        >
          <h1 className="truncate text-lg font-bold text-ink">{title}</h1>
          <p className="truncate text-xs text-ink-muted">{subtitle}</p>
        </motion.div>

        <div className="flex min-w-0 shrink-0 items-center justify-end gap-2 sm:gap-3">
          <div
            className={`flex min-w-0 items-center justify-end gap-2 ${
              headquarters.length > 0
                ? 'md:w-[380px] lg:w-[480px] xl:w-[540px]'
                : 'md:w-64 lg:w-72'
            }`}
          >
            {headquarters.length > 1 ? (
              <div className="w-[135px] min-w-0 sm:w-[180px] md:w-auto md:flex-[3_1_0%]">
                <RecursosDropdown
                  id="header-headquarter-selector"
                  label="Cambiar sede activa"
                  hideLabel
                  compact
                  searchable={headquarters.length > 5}
                  searchPlaceholder="Buscar sede..."
                  placeholder="Elegir sede..."
                  options={headquarterOptions}
                  value={activeHqId}
                  onChange={handleHeadquarterSwitch}
                  leadingIcon={
                    <span
                      className="size-2 shrink-0 rounded-full bg-emerald-500"
                      aria-hidden="true"
                    />
                  }
                  className="w-full"
                />
              </div>
            ) : headquarters.length === 1 ? (
              <div className="flex h-9 max-w-[140px] min-w-0 items-center gap-1.5 rounded-xl border border-line bg-panel px-2.5 py-1.5 text-xs sm:max-w-[180px] md:max-w-none md:flex-[3_1_0%]">
                <span
                  className="size-2 shrink-0 rounded-full bg-emerald-500"
                  aria-hidden="true"
                />
                <span className="truncate font-semibold text-ink">
                  {headquarters[0]?.name}
                </span>
              </div>
            ) : null}

            <HeaderQuickSearch
              onNavigate={onNavigate}
              className="md:flex-[2_1_0%]"
            />
          </div>

          <ThemeToggle />
          <NotificationsMenu onNavigate={onNavigate} />
          <UserMenu onNavigate={onNavigate} onLogout={onLogout} />
        </div>
      </div>
    </header>
  );
});
