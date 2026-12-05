import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { Popover } from '@/components/ui/Popover';
import { COMMON_TIMEZONES, formatTimeZoneOffset } from '@/lib/time';
import { cn } from '@/lib/utils';

export function TimezoneSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (tz: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const allZones = Array.from(new Set([value, ...COMMON_TIMEZONES]));
  const filtered = allZones.filter((tz) => tz.toLowerCase().includes(search.toLowerCase()));

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      className="w-[290px] p-2"
      trigger={
        <button
          type="button"
          className="inline-flex items-center gap-2 text-[13px] text-[#475569] hover:text-[#0F172A] py-1.5 px-2 -ml-2 rounded-[8px] hover:bg-[#ECEFF4] transition-colors cursor-pointer"
        >
          <Icon name="ph:globe" size={16} className="text-[#64748B]" />
          <span className="truncate">{value}</span>
          <Icon name="ph:caret-down" size={14} className="text-[#64748B]" />
        </button>
      }
    >
      <div className="mb-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter timezone"
          className="w-full h-8 px-2.5 rounded-[6px] border border-[rgba(15,23,42,0.12)] text-[13px] focus:outline-none focus:border-[#102A5C]"
        />
      </div>
      <div className="max-h-[220px] overflow-y-auto space-y-0.5">
        {filtered.map((tz) => {
          const active = tz === value;
          return (
            <button
              key={tz}
              type="button"
              onClick={() => {
                onChange(tz);
                setOpen(false);
              }}
              className={cn(
                'w-full px-2.5 py-1.5 rounded-[6px] text-left text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer',
                active
                  ? 'bg-[#EBF1FA] text-[#102A5C] font-medium'
                  : 'text-[#0F172A] hover:bg-[#ECEFF4]',
              )}
            >
              <span className="truncate">{tz}</span>
              <span className="font-mono text-[11px] text-[#64748B] tabular-nums shrink-0">
                {formatTimeZoneOffset(tz)}
              </span>
            </button>
          );
        })}
      </div>
    </Popover>
  );
}
