import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useMemo,
  type ComponentProps,
  type ComponentType,
} from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faVolumeHigh } from '@fortawesome/free-solid-svg-icons';
import { canAccessRoute } from '../../../../shared/auth-storage';
import { useNotificationsFeedStore } from '../../../../shared/lib/notifications-feed-store';
import { NotificationPlanetCard } from '../../../../shared/ui/NotificationPlanetCard';
import { BellIcon } from '../icons';
import type { NavId } from '../navigation';
import { MenuPopover } from './menu-popover';

type ReservaMonitorProps = ComponentProps<
  typeof import('../../../reservas')['ReservaNotificationsMonitor']
>;

const LazyReservaNotificationsMonitor = lazy<
  ComponentType<ReservaMonitorProps>
>(async () => {
  try {
    const mod = await import('../../../reservas');
    return { default: mod.ReservaNotificationsMonitor };
  } catch (error) {
    console.error('Error cargando monitor de notificaciones:', error);
    const Fallback: ComponentType<ReservaMonitorProps> = () => null;
    return { default: Fallback };
  }
});

export interface NotificationsMenuProps {
  onNavigate?: (id: NavId) => void;
}

export const NotificationsMenu = memo(function NotificationsMenu({
  onNavigate,
}: NotificationsMenuProps) {
  const items = useNotificationsFeedStore((s) => s.items);
  const markAsRead = useNotificationsFeedStore((s) => s.markAsRead);
  const markAllAsRead = useNotificationsFeedStore((s) => s.markAllAsRead);
  const setPendingReservaId = useNotificationsFeedStore(
    (s) => s.setPendingReservaId
  );

  const canMonitorReservas = canAccessRoute('reservas');

  const unreadCount = useMemo(
    () => items.reduce((acc, item) => acc + (item.read ? 0 : 1), 0),
    [items]
  );

  const handleOpenReserva = useCallback(
    (reservaId: string) => {
      setPendingReservaId(reservaId);
      onNavigate?.('reservas');
    },
    [onNavigate, setPendingReservaId]
  );

  const handleReplayAlerts = useCallback(() => {
    window.dispatchEvent(new Event('nexora:replay-reserva-alerts'));
  }, []);

  return (
    <>
      {canMonitorReservas && (
        <Suspense fallback={null}>
          <LazyReservaNotificationsMonitor onSelectReserva={handleOpenReserva} />
        </Suspense>
      )}

      <MenuPopover
        label="Notificaciones"
        align="right"
        renderTrigger={() => (
          <span className="relative">
            <BellIcon className="size-[18px]" />
            {unreadCount > 0 && (
              <span className="bg-danger text-cream absolute -top-1.5 -right-1.5 grid size-4 place-items-center rounded-full text-[10px] font-bold">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </span>
        )}
        panelClassName="w-[min(92vw,24rem)] sm:w-[27rem]"
      >
        {({ close }) => (
          <>
            <div className="flex items-center justify-between gap-2 px-3 pt-2.5 pb-2">
              <p className="text-ink text-sm font-bold">Notificaciones</p>
              <div className="flex items-center gap-2.5">
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={handleReplayAlerts}
                    className="text-ink-muted hover:text-primary inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium transition-colors"
                    title="Reproducir notificaciones activas con sonido"
                  >
                    <FontAwesomeIcon
                      icon={faVolumeHigh}
                      className="size-3"
                      aria-hidden="true"
                    />
                    <span>Sonar</span>
                  </button>
                )}
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    className="text-primary cursor-pointer text-xs font-medium hover:underline"
                  >
                    Marcar leídas
                  </button>
                ) : (
                  <span className="text-ink-muted text-xs">Al día</span>
                )}
              </div>
            </div>

            {items.length > 0 ? (
              <ul className="max-h-[min(70vh,28rem)] space-y-2.5 overflow-y-auto px-2 pb-2">
                {items.map((item) => (
                  <li key={item.id}>
                    <NotificationPlanetCard
                      level={item.level}
                      title={item.title}
                      description={item.description}
                      timeLabel={item.timeLabel}
                      read={item.read}
                      actionLabel={
                        item.navId
                          ? item.id.startsWith('reserva-auto-finalized-')
                            ? 'Revisar caso'
                            : 'Revisar'
                          : undefined
                      }
                      onAction={() => {
                        markAsRead(item.id);
                        if (item.entityId) {
                          setPendingReservaId(item.entityId);
                        }
                        if (item.navId) {
                          onNavigate?.(item.navId);
                        }
                        close();
                      }}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="px-2 pb-2">
                <NotificationPlanetCard
                  level="info"
                  title="Sin notificaciones pendientes"
                  description="Todas las reservas se encuentran dentro de su ventana operativa."
                  read
                />
              </div>
            )}

            {onNavigate && (
              <div className="border-line border-t px-3 py-2">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('reservas');
                    close();
                  }}
                  className="text-primary w-full cursor-pointer text-center text-xs font-medium hover:underline"
                >
                  Ir a reservas
                </button>
              </div>
            )}
          </>
        )}
      </MenuPopover>
    </>
  );
});
