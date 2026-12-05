import { getImageSlot } from '@/config/imageSlots';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';

interface ImagePlaceholderProps {
  slotId: string;
  /** Live uploaded image URL (e.g., Cloudinary avatar) takes precedence over placeholder */
  src?: string | null;
  alt?: string;
  className?: string;
  compact?: boolean;
  priority?: boolean;
}

export function ImagePlaceholder({
  slotId,
  src,
  alt,
  className,
  compact = false,
  priority = false,
}: ImagePlaceholderProps) {
  const spec = getImageSlot(slotId);
  const resolvedSrc = src || spec.src;

  if (resolvedSrc) {
    return (
      <div
        className={cn(
          'relative overflow-hidden bg-[#ECEFF4] border border-[rgba(15,23,42,0.08)]',
          className,
        )}
        style={{ aspectRatio: spec.aspectRatio }}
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

  return (
    <div
      role="img"
      aria-label={alt ?? spec.alt}
      className={cn(
        'relative overflow-hidden bg-[#ECEFF4] border border-dashed border-[rgba(16,42,92,0.22)] flex flex-col items-center justify-center text-center select-none',
        compact ? 'p-2' : 'p-4',
        className,
      )}
      style={{ aspectRatio: spec.aspectRatio }}
    >
      <div className="w-8 h-8 rounded-[8px] bg-[#FFFFFF] border border-[rgba(15,23,42,0.09)] flex items-center justify-center text-[#102A5C] mb-2">
        <Icon name="ph:image-square" size={16} />
      </div>
      {!compact && (
        <>
          <p className="text-[12px] font-medium text-[#0F172A] leading-4">{spec.label}</p>
          <p className="font-mono text-[11px] text-[#64748B] mt-1 tabular-nums">
            {spec.id} · {spec.recommendedSize}
          </p>
        </>
      )}
    </div>
  );
}
