import { Temporal } from 'temporal-polyfill';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

interface MiniCalendarProps {
  year: number;
  monthIndex: number; // 0..11
  selectedDate: string | null; // YYYY-MM-DD
  availableDates: Set<string>;
  todayDate: string; // YYYY-MM-DD in patient TZ
  onSelectDate: (date: string) => void;
  onChangeMonth: (nextYear: number, nextMonthIndex: number) => void;
  loading?: boolean;
}

export function MiniCalendar({
  year,
  monthIndex,
  selectedDate,
  availableDates,
  todayDate,
  onSelectDate,
  onChangeMonth,
  loading = false,
}: MiniCalendarProps) {
  const firstOfMonth = Temporal.PlainDate.from({ year, month: monthIndex + 1, day: 1 });
  const daysInMonth = firstOfMonth.daysInMonth;
  const leadingBlanks = firstOfMonth.dayOfWeek === 7 ? 0 : firstOfMonth.dayOfWeek;

  const cells: Array<string | null> = [];
  for (let i = 0; i < leadingBlanks; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(monthIndex + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    cells.push(`${year}-${mm}-${dd}`);
  }

  const handlePrev = () => {
    if (monthIndex === 0) onChangeMonth(year - 1, 11);
    else onChangeMonth(year, monthIndex - 1);
  };

  const handleNext = () => {
    if (monthIndex === 11) onChangeMonth(year + 1, 0);
    else onChangeMonth(year, monthIndex + 1);
  };

  return (
    <div className="select-none max-w-[360px] mx-auto w-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-[15px] font-medium text-[#0A1931] tabular-nums">
          {MONTHS[monthIndex]} <span className="text-[#64748B] font-normal">{year}</span>
        </h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous month"
            className="h-8 w-8 rounded-[8px] inline-flex items-center justify-center text-[#475569] hover:text-[#0A1931] hover:bg-[#EDF2F8] transition-colors cursor-pointer"
          >
            <Icon name="ph:caret-left" size={16} />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next month"
            className="h-8 w-8 rounded-[8px] inline-flex items-center justify-center text-[#475569] hover:text-[#0A1931] hover:bg-[#EDF2F8] transition-colors cursor-pointer"
          >
            <Icon name="ph:caret-right" size={16} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 mb-2">
        {WEEKDAYS.map((day) => (
          <div key={day} className="text-center text-[12px] font-medium text-[#64748B] py-1">
            {day}
          </div>
        ))}
      </div>

      {/* Fixed compact 42px tile height matching Cal.com calendar rhythm (never stretched voids) */}
      <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label="Available dates">
        {cells.map((iso, idx) => {
          if (!iso) {
            return <div key={`blank-${idx}`} className="h-[42px]" />;
          }
          const dayNum = Number(iso.slice(8, 10));
          const isAvailable = availableDates.has(iso);
          const isSelected = selectedDate === iso;
          const isToday = todayDate === iso;

          return (
            <button
              key={iso}
              type="button"
              disabled={!isAvailable || loading}
              onClick={() => onSelectDate(iso)}
              aria-pressed={isSelected}
              aria-label={`${iso}${isAvailable ? ', available' : ', unavailable'}`}
              className={cn(
                'relative h-[42px] rounded-[8px] text-[13px] font-mono tabular-nums flex flex-col items-center justify-center transition-[color,background-color,border-color,transform] duration-150',
                isSelected
                  ? 'bg-[#0B1F44] text-white font-medium border border-[#0B1F44] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] cursor-pointer'
                  : isAvailable
                    ? 'bg-[#E8F0FC] text-[#0B1F44] font-medium border border-[rgba(11,31,68,0.08)] hover:border-[#0B1F44] hover:bg-[#DCE7F7] cursor-pointer active:scale-[0.97]'
                    : 'bg-transparent text-[#94A3B8] cursor-not-allowed',
              )}
            >
              <span className="leading-none">{dayNum}</span>
              {isToday && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'w-1 h-1 rounded-full mt-1',
                    isSelected ? 'bg-white' : 'bg-[#0B1F44]',
                  )}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
