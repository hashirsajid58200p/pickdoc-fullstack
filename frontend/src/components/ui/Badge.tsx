import { cn } from '@/lib/utils';

type BadgeTone = 'neutral' | 'navy' | 'open' | 'pending' | 'danger';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-[#EEF3FA] text-[#526071] border-[rgba(11,31,68,0.08)]',
  navy: 'bg-[#EEF3FA] text-[#0B1F44] border-[#D0DFEF]',
  open: 'bg-[#ECFDF3] text-[#15803D] border-[#BBF7D0]',
  pending: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
  danger: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
};

const dotClasses: Record<BadgeTone, string> = {
  neutral: 'bg-[#64748B]',
  navy: 'bg-[#0B1F44]',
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
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[7px] text-[12px] font-medium border leading-4 whitespace-nowrap',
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
        'bg-[#FFFFFF] border border-[rgba(11,31,68,0.09)] rounded-[16px] shadow-card',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('rounded-[10px] bg-[#EEF3FA] animate-pulse', className)} />;
}
