import { useState } from 'react';
import { getImageSlot } from '@/config/imageSlots';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';

interface ImagePlaceholderProps {
  slotId: string;
  src?: string | null;
  alt?: string;
  className?: string;
  compact?: boolean;
  priority?: boolean;
  fit?: 'cover' | 'contain';
  /** Optional initials shown cleanly for compact doctor avatar slots when no image is available */
  initials?: string;
}

function deriveInitials(text?: string): string | null {
  if (!text) return null;
  const cleaned = text.replace(/^(dr\.?|prof\.?)\s+/i, '').trim();
  if (!cleaned) return null;
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function ImagePlaceholder({
  slotId,
  src,
  alt,
  className,
  compact = false,
  priority = false,
  fit = 'cover',
  initials,
}: ImagePlaceholderProps) {
  const spec = getImageSlot(slotId);
  const [erroredExternal, setErroredExternal] = useState<string | null>(null);
  const [erroredSlot, setErroredSlot] = useState<string | null>(null);

  const externalActive = Boolean(src && erroredExternal !== src);
  const slotActive = Boolean(spec.src && erroredSlot !== spec.src);
  const resolvedSrc = externalActive ? src! : slotActive ? spec.src! : null;
  const resolvedInitials = initials ?? deriveInitials(alt);
  const isDoctorPortrait = Boolean(spec.isPortrait || slotId.startsWith('doctor-'));

  if (resolvedSrc) {
    return (
      <div
        className={cn(
          'relative overflow-hidden border border-[rgba(11,31,68,0.08)]',
          isDoctorPortrait ? 'bg-[#0B1F44]' : 'bg-[#EEF2F7]',
          className,
        )}
        style={{
          aspectRatio: compact ? undefined : spec.aspectRatio,
          ...(isDoctorPortrait
            ? {
                backgroundImage:
                  'radial-gradient(ellipse at 50% 24%, #18366B 0%, #0B1F44 68%, #07152E 100%)',
              }
            : undefined),
        }}
      >
        <img
          src={resolvedSrc}
          alt={alt ?? spec.alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => {
            if (externalActive && src) {
              setErroredExternal(src);
            } else if (spec.src) {
              setErroredSlot(spec.src);
            }
          }}
          className={cn(
            'w-full h-full',
            fit === 'contain'
              ? 'object-contain object-bottom'
              : isDoctorPortrait
                ? 'object-cover object-top'
                : 'object-cover object-center',
          )}
        />
      </div>
    );
  }

  if (compact) {
    return (
      <div
        role="img"
        aria-label={alt ?? spec.alt}
        className={cn(
          'relative overflow-hidden bg-[#0B1F44] text-white border border-[rgba(11,31,68,0.12)] flex items-center justify-center select-none font-medium text-[13px] tracking-tight',
          className,
        )}
      >
        {resolvedInitials ? (
          <span>{resolvedInitials}</span>
        ) : (
          <Icon name="ph:user-circle" size={20} className="text-white/80" />
        )}
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={alt ?? spec.alt}
      className={cn(
        'relative overflow-hidden bg-[#EEF3FA] border border-[rgba(11,31,68,0.1)] flex flex-col justify-between p-4 select-none',
        className,
      )}
      style={{ aspectRatio: spec.aspectRatio }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.09)] font-mono text-[11px] text-[#0B1F44]">
          <Icon name="ph:image-square" size={14} className="text-[#0B1F44]" />
          {spec.id}
        </span>
        <span className="font-mono text-[11px] text-[#64748B] bg-[#FFFFFF]/80 px-2 py-0.5 rounded-[6px] border border-[rgba(11,31,68,0.07)] tabular-nums">
          {spec.recommendedSize}
        </span>
      </div>

      <div className="bg-[#FFFFFF]/92 border border-[rgba(11,31,68,0.09)] rounded-[10px] p-3">
        <p className="text-[13px] font-medium text-[#0A1931]">{spec.label}</p>
        <p className="text-[12px] text-[#64748B] mt-0.5 line-clamp-2">{spec.promptHint}</p>
      </div>
    </div>
  );
}
