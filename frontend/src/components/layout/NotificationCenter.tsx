import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useRealtimeNotifications } from '@/hooks/useRealtimeNotifications';
import { cn } from '@/lib/utils';

interface NotificationCenterProps {
  inverted?: boolean;
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  return `${Math.floor(diffSec / 3600)}h ago`;
}

export function NotificationCenter({ inverted = false }: NotificationCenterProps) {
  const { events, unreadCount, connected, markAllRead } = useRealtimeNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutsideClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Live notifications"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open && unreadCount > 0) markAllRead();
        }}
        className={cn(
          'relative h-9 w-9 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer',
          inverted
            ? 'text-white/85 hover:text-white hover:bg-white/12'
            : 'text-[#526071] hover:text-[#0B1F44] hover:bg-[#F3F5F8]',
        )}
      >
        <Icon name="ph:bell" size={18} />
        {unreadCount > 0 ? (
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#2563EB] ring-2 ring-white" />
        ) : connected ? (
          <span
            aria-hidden="true"
            title="Live stream active"
            className="absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#15803D]"
          />
        ) : null}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 mt-2 w-[320px] sm:w-[360px] rounded-[16px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.1)] shadow-[0_18px_48px_rgba(11,31,68,0.16)] overflow-hidden z-50 text-left"
          >
            <div className="px-4 py-3 border-b border-[rgba(11,31,68,0.08)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <p className="text-[13.5px] font-semibold text-[#0B1F44]">Live updates</p>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full',
                    connected
                      ? 'bg-[#F0FDF4] text-[#15803D]'
                      : 'bg-[#F4F5F7] text-[#737C8C]',
                  )}
                >
                  <span
                    className={cn(
                      'w-1.5 h-1.5 rounded-full',
                      connected ? 'bg-[#15803D]' : 'bg-[#94A3B8]',
                    )}
                  />
                  {connected ? 'Live' : 'Reconnecting'}
                </span>
              </div>
              {events.length > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-[12px] text-[#2563EB] hover:underline cursor-pointer"
                >
                  Mark read
                </button>
              )}
            </div>

            <div className="max-h-[300px] overflow-y-auto divide-y divide-[rgba(11,31,68,0.06)]">
              {events.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <Icon name="ph:bell" size={20} className="text-[#94A3B8] mx-auto mb-2" />
                  <p className="text-[13px] font-medium text-[#0B1F44]">All caught up</p>
                  <p className="text-[12px] text-[#737C8C] mt-0.5">
                    Appointment and prescription updates appear here in real time.
                  </p>
                </div>
              ) : (
                events.map((ev) => (
                  <div key={ev.id} className="px-4 py-3 hover:bg-[#F7F8FA] transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13px] font-medium text-[#0B1F44]">{ev.title}</p>
                      <span className="text-[11px] text-[#737C8C] whitespace-nowrap shrink-0">
                        {formatRelativeTime(ev.createdAt)}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[#526071] mt-0.5 leading-5">{ev.message}</p>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
