import {
  Suspense,
  lazy,
  memo,
  type ComponentProps,
  type ComponentType,
} from 'react';
import type { AlertPlanet, AlertVariant } from '../alert/lib/types';
import type { AppNotificationLevel } from '../lib/notifications-feed-store';
import { useDeviceResourceProfile } from '../lib/use-device-resource-profile';

type PlanetAlertProps = ComponentProps<
  typeof import('../alert/organisms/PlanetAlert')['PlanetAlert']
>;

const LazyPlanetAlert = lazy<ComponentType<PlanetAlertProps>>(async () => {
  try {
    const mod = await import('../alert/organisms/PlanetAlert');
    return { default: mod.PlanetAlert };
  } catch (error) {
    console.error('Error cargando PlanetAlert:', error);
    const Fallback: ComponentType<PlanetAlertProps> = ({
      title,
      message,
      actions,
    }) => (
      <div
        role="status"
        className="border-line bg-panel text-ink rounded-2xl border p-3.5 text-xs shadow-sm"
      >
        {title && <p className="font-bold">{title}</p>}
        {message && <p className="text-ink-muted mt-0.5">{message}</p>}
        {actions && <div className="mt-2">{actions}</div>}
      </div>
    );
    return { default: Fallback };
  }
});

const LEVEL_TO_PLANET: Record<
  AppNotificationLevel,
  { variant: AlertVariant; planet: AlertPlanet }
> = {
  urgent: { variant: 'danger', planet: 'mars' },
  warning: { variant: 'warning', planet: 'jupiter' },
  success: { variant: 'success', planet: 'earth' },
  info: { variant: 'info', planet: 'neptune' },
};

export interface NotificationPlanetCardProps {
  level: AppNotificationLevel;
  title: string;
  description: string;
  timeLabel?: string;
  read?: boolean;
  actionLabel?: string;
  dismissible?: boolean;
  onAction?: () => void;
  onClose?: () => void;
  className?: string;
}

export const NotificationPlanetCard = memo(function NotificationPlanetCard({
  level,
  title,
  description,
  timeLabel,
  read = false,
  actionLabel,
  dismissible = false,
  onAction,
  onClose,
  className,
}: NotificationPlanetCardProps) {
  const { policy } = useDeviceResourceProfile();
  const { variant, planet } = LEVEL_TO_PLANET[level];
  const showPlanet = policy.enableAnimations && policy.tier !== 'ultra-light';

  return (
    <Suspense
      fallback={
        <div
          role="status"
          className="border-line bg-panel text-ink rounded-2xl border p-3 text-xs shadow-xs"
        >
          <p className="font-semibold">{title}</p>
          <p className="text-ink-muted mt-0.5 text-[11px]">{description}</p>
        </div>
      }
    >
      <LazyPlanetAlert
        variant={variant}
        planet={planet}
        role="status"
        showPlanet={showPlanet}
        planetSizePx={26}
        showBadge={false}
        showGlowLine
        dismissible={dismissible}
        onClose={onClose}
        className={`!p-3.5 ${read ? 'opacity-75' : ''} ${className ?? ''}`.trim()}
        title={
          <span className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span className="truncate">{title}</span>
            {!read && (
              <span className="bg-primary/15 text-primary rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide">
                Nuevo
              </span>
            )}
          </span>
        }
        message={<span className="text-[11px] leading-snug">{description}</span>}
        actions={
          timeLabel || (actionLabel && onAction) ? (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              {timeLabel && (
                <span className="text-ink-muted text-[10px] font-medium">
                  {timeLabel}
                </span>
              )}
              {actionLabel && onAction && (
                <button
                  type="button"
                  onClick={onAction}
                  className="bg-primary text-cream hover:opacity-90 inline-flex min-h-7 cursor-pointer items-center rounded-lg px-2.5 py-1 text-[11px] font-semibold transition"
                >
                  {actionLabel}
                </button>
              )}
            </div>
          ) : undefined
        }
      />
    </Suspense>
  );
});
