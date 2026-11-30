import { create } from 'zustand';

export type AppNotificationLevel = 'info' | 'warning' | 'urgent' | 'success';

export interface AppNotificationItem {
  id: string;
  title: string;
  description: string;
  level: AppNotificationLevel;
  timeLabel: string;
  navId?: 'reservas' | 'habitacion' | 'personas' | 'recepcion' | 'salidas';
  entityId?: string;
  stageKey?: string;
  read: boolean;
  createdAt: number;
}

const MAX_NOTIFICATIONS = 25;

interface NotificationsFeedState {
  items: AppNotificationItem[];
  pendingReservaId: string | null;
  pushNotification: (
    item: Omit<AppNotificationItem, 'read' | 'createdAt'>
  ) => void;
  syncGroupNotifications: (
    prefix: string,
    incoming: Array<Omit<AppNotificationItem, 'read' | 'createdAt'>>
  ) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  setPendingReservaId: (id: string | null) => void;
  clearPendingReservaId: () => void;
}

export const useNotificationsFeedStore = create<NotificationsFeedState>(
  (set) => ({
    items: [],
    pendingReservaId: null,

    pushNotification: (incoming) =>
      set((state) => {
        const now = Date.now();
        const existing = state.items.find((i) => i.id === incoming.id);
        const nextItem: AppNotificationItem = {
          ...incoming,
          read: false,
          createdAt: now,
        };
        const rest = existing
          ? state.items.filter((i) => i.id !== incoming.id)
          : state.items;

        return {
          items: [nextItem, ...rest].slice(0, MAX_NOTIFICATIONS),
        };
      }),

    syncGroupNotifications: (prefix, incoming) =>
      set((state) => {
        const now = Date.now();
        const previousById = new Map(state.items.map((item) => [item.id, item]));
        const unrelated = state.items.filter(
          (item) => !item.id.startsWith(prefix)
        );

        const mapped = incoming.map((entry) => {
          const prev = previousById.get(entry.id);
          const changed =
            !prev ||
            prev.title !== entry.title ||
            prev.description !== entry.description ||
            prev.level !== entry.level ||
            prev.stageKey !== entry.stageKey;
          return {
            ...entry,
            read: changed ? false : prev.read,
            createdAt: prev ? prev.createdAt : now,
          };
        });

        return {
          items: [...mapped, ...unrelated].slice(0, MAX_NOTIFICATIONS),
        };
      }),

    markAsRead: (id) =>
      set((state) => ({
        items: state.items.map((item) =>
          item.id === id ? { ...item, read: true } : item
        ),
      })),

    markAllAsRead: () =>
      set((state) => ({
        items: state.items.map((item) =>
          item.read ? item : { ...item, read: true }
        ),
      })),

    setPendingReservaId: (id) => set({ pendingReservaId: id }),

    clearPendingReservaId: () => set({ pendingReservaId: null }),
  })
);
