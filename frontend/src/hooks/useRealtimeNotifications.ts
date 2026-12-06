import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/AuthContext';
import { getAccessToken } from '@/lib/api';

export interface ClinicalRealtimeEvent {
  id: string;
  type:
    | 'CONNECTED'
    | 'BOOKING_CREATED'
    | 'BOOKING_STATUS_UPDATED'
    | 'BOOKING_RESCHEDULED'
    | 'BOOKING_CANCELLED'
    | 'PRESCRIPTION_ISSUED'
    | 'RECORD_UPLOADED';
  title: string;
  message: string;
  createdAt: string;
  meta?: Record<string, string | number | boolean | null>;
  read?: boolean;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

/**
 * Authenticated Server-Sent Events (SSE) hook built on the Web Streams API
 * so Bearer tokens stay in headers (never URLs). Streams live clinical events
 * and invalidates matching TanStack Query caches automatically.
 */
export function useRealtimeNotifications() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [events, setEvents] = useState<ClinicalRealtimeEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const retryTimerRef = useRef<number | null>(null);

  const handleIncomingEvent = useCallback(
    (event: ClinicalRealtimeEvent) => {
      if (event.type === 'CONNECTED') {
        setConnected(true);
        return;
      }

      setEvents((prev) => [{ ...event, read: false }, ...prev].slice(0, 25));
      toast.info(event.title, { description: event.message });

      // Automatically sync relevant TanStack Query caches with zero manual refresh
      if (
        event.type === 'BOOKING_CREATED' ||
        event.type === 'BOOKING_STATUS_UPDATED' ||
        event.type === 'BOOKING_RESCHEDULED' ||
        event.type === 'BOOKING_CANCELLED'
      ) {
        void queryClient.invalidateQueries({ queryKey: ['patient-appointments'] });
        void queryClient.invalidateQueries({ queryKey: ['doctor-appointments'] });
        void queryClient.invalidateQueries({ queryKey: ['admin-appointments'] });
        void queryClient.invalidateQueries({ queryKey: ['doctor-dashboard'] });
        void queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
        void queryClient.invalidateQueries({ queryKey: ['home-triage-slots'] });
      }
      if (event.type === 'PRESCRIPTION_ISSUED') {
        void queryClient.invalidateQueries({ queryKey: ['patient-prescriptions'] });
        void queryClient.invalidateQueries({ queryKey: ['patient-appointments'] });
        void queryClient.invalidateQueries({ queryKey: ['doctor-prescriptions'] });
      }
    },
    [queryClient],
  );

  useEffect(() => {
    if (!user) {
      setConnected(false);
      setEvents([]);
      return;
    }

    let cancelled = false;
    let attempt = 0;
    let controller = new AbortController();

    const connect = async () => {
      const token = getAccessToken();
      if (!token || cancelled) return;

      controller = new AbortController();
      try {
        const res = await fetch(`${API_BASE_URL}/events/stream`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'text/event-stream',
          },
          credentials: 'include',
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(`SSE stream returned ${res.status}`);
        }

        attempt = 0;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            const dataLines = frame
              .split('\n')
              .filter((line) => line.startsWith('data:'))
              .map((line) => line.slice(5).trim());
            if (dataLines.length === 0) continue;

            try {
              const parsed = JSON.parse(dataLines.join('\n')) as ClinicalRealtimeEvent;
              handleIncomingEvent(parsed);
            } catch {
              // Ignore malformed heartbeat frames
            }
          }
        }
      } catch {
        // Reconnect gracefully unless unmounted/logged out
      }

      if (!cancelled) {
        setConnected(false);
        attempt = Math.min(attempt + 1, 5);
        const delayMs = Math.min(30_000, 1500 * 2 ** attempt);
        retryTimerRef.current = window.setTimeout(() => {
          void connect();
        }, delayMs);
      }
    };

    void connect();

    return () => {
      cancelled = true;
      controller.abort();
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
  }, [user, handleIncomingEvent]);

  const unreadCount = events.filter((e) => !e.read).length;

  const markAllRead = useCallback(() => {
    setEvents((prev) => prev.map((e) => ({ ...e, read: true })));
  }, []);

  return { events, unreadCount, connected, markAllRead };
}
