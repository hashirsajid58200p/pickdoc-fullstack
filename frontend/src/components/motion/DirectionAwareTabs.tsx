import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

export interface TabOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/**
 * Cult UI (Direction Aware Tabs) & Transitions.dev (Tabs sliding) inspired
 * segmented tab control with a crisp gliding white indicator pill.
 */
export function DirectionAwareTabs<T extends string>({
  value,
  onChange,
  items,
  layoutId = 'pickdoc-dir-tabs',
  size = 'md',
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  items: Array<TabOption<T>>;
  layoutId?: string;
  size?: 'sm' | 'md';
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
              'relative z-10 font-medium rounded-[9px] transition-colors duration-150 cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap',
              size === 'sm' ? 'px-3 py-1.5 text-[13px]' : 'px-3.5 py-2 text-[13px]',
              active ? 'text-[#0B1F44]' : 'text-[#526071] hover:text-[#0B1F44]',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                className="absolute inset-0 -z-10 rounded-[9px] bg-[#FFFFFF] shadow-[0_1px_3px_rgba(11,31,68,0.09)]"
              />
            )}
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
