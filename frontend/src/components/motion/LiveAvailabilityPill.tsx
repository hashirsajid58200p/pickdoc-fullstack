import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { cn, formatCurrency } from '@/lib/utils';
import type { Doctor } from '@/types/api';

/**
 * Cult UI (Dynamic Island) inspired morphing availability pill for the Hero.
 * Displays a real available physician from the database and smoothly expands
 * into a quick-book card on click without adding visual clutter.
 */
export function LiveAvailabilityPill({
  doctor,
  className,
}: {
  doctor: Doctor | null;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);

  if (!doctor) return null;

  return (
    <motion.div
      layout
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      className={cn(
        'bg-[#FFFFFF]/96 backdrop-blur-md border border-[rgba(11,31,68,0.12)] shadow-[0_14px_34px_rgba(11,31,68,0.14)] overflow-hidden',
        expanded ? 'rounded-[20px] w-full max-w-[340px]' : 'rounded-full w-fit max-w-full',
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {!expanded ? (
          <motion.button
            key="compact"
            type="button"
            onClick={() => setExpanded(true)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="flex items-center gap-3 px-3.5 py-2 text-left cursor-pointer hover:bg-[#F6F8FB] transition-colors w-full"
          >
            <span className="w-2 h-2 rounded-full bg-[#15803D] shrink-0" />
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[#0B1F44] truncate">
                Next open visit with {doctor.name}
              </p>
            </div>
            <Icon name="ph:caret-up" size={14} className="text-[#526071] shrink-0 ml-1" />
          </motion.button>
        ) : (
          <motion.div
            key="expanded"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="p-4 space-y-3.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <ImagePlaceholder
                  slotId={doctor.imageSlotId}
                  src={doctor.avatarUrl}
                  alt={doctor.name}
                  compact
                  className="w-11 h-12 rounded-[10px] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[#0B1F44] truncate">{doctor.name}</p>
                  <p className="text-[12px] text-[#526071] truncate">{doctor.speciality}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Collapse availability preview"
                onClick={() => setExpanded(false)}
                className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#526071] hover:bg-[#EEF3FA] hover:text-[#0B1F44] cursor-pointer shrink-0"
              >
                <Icon name="ph:x" size={14} />
              </button>
            </div>

            <div className="flex items-center justify-between text-[13px] pt-2.5 border-t border-[rgba(11,31,68,0.08)]">
              <div>
                <p className="text-[11px] text-[#64748B]">Consultation fee</p>
                <p className="font-semibold text-[#0B1F44] tabular-nums">
                  {formatCurrency(doctor.minFee ?? 0)}
                </p>
              </div>
              <Link
                to={`/doctors/${doctor.slug}`}
                className="h-9 px-4 rounded-[10px] bg-[#0B1F44] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#132E5E] transition-colors"
              >
                Book visit
                <Icon name="ph:arrow-right" size={14} />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/**
 * Cult UI (Dynamic Island) inspired reservation timer pill for BookingPage.
 */
export function BookingHoldIsland({
  expiresAt,
  onExpire,
}: {
  expiresAt: string;
  onExpire: () => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000)),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000));
      setSecondsLeft(next);
      if (next === 0) {
        window.clearInterval(id);
        onExpire();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt, onExpire]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const urgent = secondsLeft <= 60;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.94, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className={cn(
        'inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full text-[13px] font-medium border tabular-nums',
        urgent
          ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
          : 'bg-[#0B1F44] text-white border-[#0B1F44]',
      )}
    >
      <Icon name="ph:timer" size={16} />
      <span>Time held for</span>
      <span className="font-semibold">
        {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
      </span>
    </motion.div>
  );
}
