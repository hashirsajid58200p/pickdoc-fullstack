import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
}

/**
 * Transitions.dev (Dropdown menu morph) inspired crisp light-mode select control.
 * Eliminates inconsistent native OS <select> chevrons and alignment quirks across browsers.
 */
export function ClinicalSelect({
  value,
  onChange,
  options,
  ariaLabel,
  id,
  variant = 'surface',
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  ariaLabel: string;
  id?: string;
  variant?: 'surface' | 'subtle';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'w-full flex items-center justify-between gap-2 text-left text-[14px] font-medium text-[#0B1F44] cursor-pointer transition-all select-none',
          variant === 'subtle'
            ? 'h-12 px-3.5 rounded-[12px] bg-[#F6F8FB] border border-transparent hover:bg-[#EEF3FA]/70'
            : 'h-11 px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.16)] hover:border-[rgba(11,31,68,0.28)]',
          open && 'bg-[#FFFFFF] border-[#0B1F44] ring-2 ring-[#0B1F44]/10',
        )}
      >
        <span className="truncate">{selected?.label}</span>
        <Icon
          name="ph:caret-down"
          size={14}
          className={cn(
            'text-[#526071] shrink-0 transition-transform duration-200',
            open && 'rotate-180 text-[#0B1F44]',
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 right-0 z-50 mt-1.5 py-1.5 rounded-[12px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.12)] shadow-[0_14px_34px_rgba(11,31,68,0.12)] max-h-[260px] overflow-y-auto min-w-[180px]"
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <li key={opt.value} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={cn(
                      'w-full px-3.5 py-2 text-left text-[13.5px] flex items-center justify-between gap-2 cursor-pointer transition-colors',
                      isSelected
                        ? 'bg-[#EEF3FA] text-[#0B1F44] font-semibold'
                        : 'text-[#334155] hover:bg-[#F6F8FB] hover:text-[#0B1F44]',
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Icon name="ph:check" size={14} className="text-[#0B1F44] shrink-0" />}
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
