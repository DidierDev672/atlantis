import { toast } from 'sonner';
import { playNotificationBell } from './notification-sound';
import type { AppNotificationLevel } from './notifications-feed-store';
import { NotificationPlanetCard } from '../ui/NotificationPlanetCard';

export interface DispatchPlanetToastParams {
  id: string;
  level: AppNotificationLevel;
  title: string;
  description: string;
  timeLabel?: string;
  duration?: number;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Muestra una notificación Sonner renderizada con `PlanetAlert` (`NotificationPlanetCard`)
 * y reproduce `src/assets/bell_noti.mp3`.
 */
export function dispatchPlanetNotificationToast({
  id,
  level,
  title,
  description,
  timeLabel,
  duration = 6500,
  actionLabel,
  onAction,
}: DispatchPlanetToastParams): void {
  toast.custom(
    (toastId) => (
      <div className="w-[min(92vw,380px)]">
        <NotificationPlanetCard
          level={level}
          title={title}
          description={description}
          timeLabel={timeLabel}
          actionLabel={actionLabel}
          dismissible
          onClose={() => toast.dismiss(toastId)}
          onAction={
            onAction
              ? () => {
                  onAction();
                  toast.dismiss(toastId);
                }
              : undefined
          }
          className="shadow-xl"
        />
      </div>
    ),
    {
      id,
      duration,
    }
  );

  playNotificationBell();
}
