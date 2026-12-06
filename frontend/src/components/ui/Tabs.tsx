import { cn } from '@/lib/utils';

export function SegmentedTabs<T extends string>({
  value,
  onChange,
  items,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  items: Array<{ value: T; label: string; count?: number }>;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex items-center p-1 rounded-[12px] bg-[#EEF3FA] border border-[rgba(11,31,68,0.06)] gap-1',
        className,
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'px-3 py-1.5 rounded-[9px] text-[13px] font-medium transition-[color,background-color] duration-150 cursor-pointer inline-flex items-center justify-center gap-1.5',
              active
                ? 'bg-[#FFFFFF] text-[#0B1F44] shadow-card'
                : 'text-[#526071] hover:text-[#0B1F44]',
            )}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span className="text-[12px] text-[#64748B] tabular-nums">{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
