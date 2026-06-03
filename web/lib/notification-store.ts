import { create } from 'zustand';

export interface NotificationItem {
  id: string;
  action: string;
  message: string;
  href?: string;
  createdAt: number;
  read: boolean;
}

interface NotificationState {
  items: NotificationItem[];
  unread: number;
  add: (item: Omit<NotificationItem, 'id' | 'createdAt' | 'read'>) => void;
  markAllRead: () => void;
  clear: () => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  items: [],
  unread: 0,
  add: (item) =>
    set((state) => ({
      items: [
        {
          ...item,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          createdAt: Date.now(),
          read: false,
        },
        ...state.items,
      ].slice(0, 50),
      unread: state.unread + 1,
    })),
  markAllRead: () =>
    set((state) => ({
      items: state.items.map((i) => ({ ...i, read: true })),
      unread: 0,
    })),
  clear: () => set({ items: [], unread: 0 }),
}));
