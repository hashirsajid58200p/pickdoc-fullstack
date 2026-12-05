import { cn } from '@/lib/utils';

type BadgeTone = 'neutral' | 'navy' | 'open' | 'pending' | 'danger';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-[#ECEFF4] text-[#475569] border-[rgba(15,23,42,0.08)]',
  navy: 'bg-[#EBF1FA] text-[#102A5C] border-[#C7D9F2]',
  open: 'bg-[#ECFDF3] text-[#15803D] border-[#BBF7D0]',
  pending: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
  danger: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
};

const dotClasses: Record<BadgeTone, string> = {
  neutral: 'bg-[#64748B]',
  navy: 'bg-[#102A5C]',
  open: 'bg-[#15803D]',
  pending: 'bg-[#B45309]',
  danger: 'bg-[#B91C1C]',
};

export function Badge({
  children,
  tone = 'neutral',
  dot = false,
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] text-[12px] font-medium border leading-4 whitespace-nowrap',
        toneClasses[tone],
        className,
      )}
    >
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dotClasses[tone])} />}
      {children}
    </span>
  );
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'bg-[#FFFFFF] border border-[rgba(15,23,42,0.09)] rounded-[12px] shadow-card',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('rounded-[8px] bg-[#ECEFF4]', className)} />;
}
