'use client';

import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '@/lib/auth-store';
import { API_BASE_URL } from '@/lib/api';
import { useNotificationStore } from '@/lib/notification-store';
import { describeNotification, NotificationEvent } from '@/lib/notifications';

interface Toast {
  id: string;
  message: string;
}

/**
 * Establishes the real-time notification socket after login, feeds incoming
 * events into the notification store, and shows transient toasts.
 * Mounted once at the app root.
 */
export default function NotificationCenter() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const add = useNotificationStore((s) => s.add);
  const socketRef = useRef<Socket | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    if (!accessToken) {
      // Logged out — tear down any existing connection.
      socketRef.current?.disconnect();
      socketRef.current = null;
      return;
    }

    const socket = io(`${API_BASE_URL}/notifications`, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('notification', (event: NotificationEvent) => {
      const { message, href } = describeNotification(event);
      add({ action: event.action, message, href });

      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [accessToken, add]);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-lg"
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
