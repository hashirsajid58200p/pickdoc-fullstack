import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils';

export interface AccordionEntry {
  id: string;
  question: string;
  answer: string;
}

/**
 * Hover.dev (Vertical Accordion / Basic FAQ) & Transitions.dev (Card resize)
 * inspired clean hairline-divided white accordion.
 */
export function ClinicalAccordion({
  items,
  defaultOpenId,
  className,
}: {
  items: AccordionEntry[];
  defaultOpenId?: string;
  className?: string;
}) {
  const [openId, setOpenId] = useState<string | null>(defaultOpenId ?? items[0]?.id ?? null);

  return (
    <div className={cn('divide-y divide-[rgba(11,31,68,0.1)] border-y border-[rgba(11,31,68,0.1)]', className)}>
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id} className="bg-transparent">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? null : item.id)}
              className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer group"
            >
              <span className="text-[16px] font-medium text-[#0B1F44] group-hover:text-[#132E5E] transition-colors">
                {item.question}
              </span>
              <span
                className={cn(
                  'w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 transition-[background-color,transform] duration-200',
                  isOpen
                    ? 'bg-[#0B1F44] text-white rotate-45'
                    : 'bg-[#EEF3FA] text-[#0B1F44] group-hover:bg-[#E0E9F6]',
                )}
              >
                <Icon name="ph:plus" size={16} />
              </span>
            </button>

            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <p className="pb-5 pr-10 text-[15px] text-[#526071] leading-7">
                    {item.answer}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
