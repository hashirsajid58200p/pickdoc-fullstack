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
  /** Optional initials shown cleanly for compact doctor avatar slots until portrait is generated */
  initials?: string;
}

export function ImagePlaceholder({
  slotId,
  src,
  alt,
  className,
  compact = false,
  priority = false,
  initials,
}: ImagePlaceholderProps) {
  const spec = getImageSlot(slotId);
  const resolvedSrc = src || spec.src;

  if (resolvedSrc) {
    return (
      <div
        className={cn(
          'relative overflow-hidden bg-[#E8F0FC] border border-[rgba(11,31,68,0.08)]',
          className,
        )}
        style={{ aspectRatio: compact ? undefined : spec.aspectRatio }}
      >
        <img
          src={resolvedSrc}
          alt={alt ?? spec.alt}
          loading={priority ? 'eager' : 'lazy'}
          className="w-full h-full object-cover"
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
        {initials ? (
          <span>{initials}</span>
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
        'relative overflow-hidden bg-[#EDF2F8] border border-[rgba(11,31,68,0.1)] flex flex-col justify-between p-4 select-none clinical-grid-bg',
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
