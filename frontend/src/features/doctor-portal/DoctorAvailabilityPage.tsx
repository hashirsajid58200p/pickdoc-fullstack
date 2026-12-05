import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Card, Skeleton } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { FieldLabel, Input } from '@/components/ui/Input';
import { Switch } from '@/components/ui/Switch';
import { TimezoneSelect } from '@/features/booking/TimezoneSelect';
import { api, getApiErrorMessage } from '@/lib/api';
import { hhmmToMinutes, minutesToHHMM } from '@/lib/utils';
import type { DoctorSchedule } from '@/types/api';

const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface DayState {
  enabled: boolean;
  intervals: Array<{ startMinute: number; endMinute: number }>;
}

export function DoctorAvailabilityPage() {
  const queryClient = useQueryClient();
  const [timeZone, setTimeZone] = useState('America/New_York');
  const [days, setDays] = useState<Record<number, DayState>>({});
  const [overrides, setOverrides] = useState<
    Array<{
      date: string;
      isUnavailable: boolean;
      intervals: Array<{ startMinute: number; endMinute: number }>;
    }>
  >([]);
  const [newOverrideDate, setNewOverrideDate] = useState('');
  const [newOverrideUnavailable, setNewOverrideUnavailable] = useState(true);
  const [newOverrideStart, setNewOverrideStart] = useState('09:00');
  const [newOverrideEnd, setNewOverrideEnd] = useState('13:00');

  const { data: schedule, isLoading } = useQuery({
    queryKey: ['doctor-schedule'],
    queryFn: async () => {
      const res = await api.get('/doctor/schedule');
      return res.data.data as DoctorSchedule;
    },
  });

  useEffect(() => {
    if (!schedule) return;
    setTimeZone(schedule.timeZone);
    const nextDays: Record<number, DayState> = {};
    for (let d = 0; d <= 6; d++) {
      const rule = schedule.weeklyHours.find((w) => w.dayOfWeek === d);
      nextDays[d] = {
        enabled: Boolean(rule && rule.intervals.length > 0),
        intervals:
          rule && rule.intervals.length > 0
            ? rule.intervals
            : [{ startMinute: 9 * 60, endMinute: 17 * 60 }],
      };
    }
    setDays(nextDays);
    setOverrides(schedule.dateOverrides ?? []);
  }, [schedule]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const weeklyHours = Object.entries(days)
        .filter(([, state]) => state.enabled && state.intervals.length > 0)
        .map(([dayStr, state]) => ({
          dayOfWeek: Number(dayStr),
          intervals: state.intervals,
        }));

      await api.put('/doctor/schedule', {
        timeZone,
        weeklyHours,
        dateOverrides: overrides,
      });
    },
    onSuccess: () => {
      toast.success('Weekly availability and date overrides saved');
      void queryClient.invalidateQueries({ queryKey: ['doctor-schedule'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Unable to save schedule')),
  });

  const updateInterval = (
    dayIdx: number,
    intIdx: number,
    field: 'startMinute' | 'endMinute',
    hhmm: string,
  ) => {
    const mins = hhmmToMinutes(hhmm);
    setDays((prev) => {
      const current = prev[dayIdx];
      const nextIntervals = current.intervals.map((iv, i) =>
        i === intIdx ? { ...iv, [field]: mins } : iv,
      );
      return { ...prev, [dayIdx]: { ...current, intervals: nextIntervals } };
    });
  };

  const addInterval = (dayIdx: number) => {
    setDays((prev) => ({
      ...prev,
      [dayIdx]: {
        ...prev[dayIdx],
        enabled: true,
        intervals: [...prev[dayIdx].intervals, { startMinute: 14 * 60, endMinute: 17 * 60 }],
      },
    }));
  };

  const removeInterval = (dayIdx: number, intIdx: number) => {
    setDays((prev) => {
      const nextIntervals = prev[dayIdx].intervals.filter((_, i) => i !== intIdx);
      return {
        ...prev,
        [dayIdx]: {
          enabled: nextIntervals.length > 0,
          intervals: nextIntervals.length > 0 ? nextIntervals : [{ startMinute: 540, endMinute: 1020 }],
        },
      };
    });
  };

  const addOverride = () => {
    if (!newOverrideDate) return;
    setOverrides((prev) => [
      ...prev.filter((o) => o.date !== newOverrideDate),
      {
        date: newOverrideDate,
        isUnavailable: newOverrideUnavailable,
        intervals: newOverrideUnavailable
          ? []
          : [
              {
                startMinute: hhmmToMinutes(newOverrideStart),
                endMinute: hhmmToMinutes(newOverrideEnd),
              },
            ],
      },
    ]);
    setNewOverrideDate('');
  };

  if (isLoading) {
    return <Skeleton className="h-[480px] w-full rounded-[12px]" />;
  }

  return (
    <div className="space-y-6 max-w-[960px]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
            Availability schedule
          </h1>
          <p className="text-[14px] text-[#475569] mt-1">
            Configure recurring weekly hours and specific date overrides in your clinic timezone.
          </p>
        </div>
        <Button disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
          {saveMutation.isPending ? 'Saving...' : 'Save schedule'}
        </Button>
      </div>

      <Card className="p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[rgba(15,23,42,0.08)]">
          <div>
            <p className="text-[14px] font-medium text-[#0F172A]">Clinic IANA timezone</p>
            <p className="text-[12px] text-[#64748B]">
              DST transitions are handled automatically relative to this zone.
            </p>
          </div>
          <TimezoneSelect value={timeZone} onChange={setTimeZone} />
        </div>

        <div className="divide-y divide-[rgba(15,23,42,0.07)]">
          {DAY_LABELS.map((label, dayIdx) => {
            const state = days[dayIdx] ?? {
              enabled: false,
              intervals: [{ startMinute: 540, endMinute: 1020 }],
            };
            return (
              <div
                key={label}
                className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="flex items-center gap-3 w-40 shrink-0 pt-1">
                  <Switch
                    checked={state.enabled}
                    aria-label={`Toggle ${label}`}
                    onCheckedChange={(checked) =>
                      setDays((prev) => ({
                        ...prev,
                        [dayIdx]: { ...state, enabled: checked },
                      }))
                    }
                  />
                  <span
                    className={
                      state.enabled
                        ? 'text-[14px] font-medium text-[#0F172A]'
                        : 'text-[14px] text-[#64748B]'
                    }
                  >
                    {label}
                  </span>
                </div>

                {!state.enabled ? (
                  <p className="text-[13px] text-[#64748B] flex-1 pt-1">Unavailable</p>
                ) : (
                  <div className="flex-1 space-y-2">
                    {state.intervals.map((iv, intIdx) => (
                      <div key={intIdx} className="flex items-center gap-2">
                        <input
                          type="time"
                          value={minutesToHHMM(iv.startMinute)}
                          onChange={(e) =>
                            updateInterval(dayIdx, intIdx, 'startMinute', e.target.value)
                          }
                          className="h-9 px-2.5 rounded-[8px] border border-[rgba(15,23,42,0.16)] font-mono text-[13px] tabular-nums bg-[#FFFFFF]"
                        />
                        <span className="text-[#64748B]">–</span>
                        <input
                          type="time"
                          value={minutesToHHMM(iv.endMinute)}
                          onChange={(e) =>
                            updateInterval(dayIdx, intIdx, 'endMinute', e.target.value)
                          }
                          className="h-9 px-2.5 rounded-[8px] border border-[rgba(15,23,42,0.16)] font-mono text-[13px] tabular-nums bg-[#FFFFFF]"
                        />
                        {state.intervals.length > 1 && (
                          <button
                            type="button"
                            aria-label="Remove interval"
                            onClick={() => removeInterval(dayIdx, intIdx)}
                            className="h-8 w-8 rounded-[8px] inline-flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            <Icon name="ph:trash" size={16} />
                          </button>
                        )}
                        {intIdx === state.intervals.length - 1 && (
                          <button
                            type="button"
                            aria-label={`Add second interval on ${label}`}
                            onClick={() => addInterval(dayIdx)}
                            className="h-8 w-8 rounded-[8px] inline-flex items-center justify-center text-[#102A5C] hover:bg-[#EBF1FA] cursor-pointer"
                          >
                            <Icon name="ph:plus" size={16} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Date Overrides */}
      <Card className="p-6 space-y-4">
        <div>
          <h2 className="text-[16px] font-medium text-[#0F172A]">Date-specific overrides</h2>
          <p className="text-[13px] text-[#475569] mt-0.5">
            Block single clinic holidays or open custom hours on a specific calendar day.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end p-4 rounded-[10px] bg-[#F5F7FA] border border-[rgba(15,23,42,0.08)]">
          <div className="sm:col-span-4">
            <FieldLabel htmlFor="override-date">Date</FieldLabel>
            <Input
              id="override-date"
              type="date"
              value={newOverrideDate}
              onChange={(e) => setNewOverrideDate(e.target.value)}
            />
          </div>
          <div className="sm:col-span-3 flex items-center gap-2 h-10">
            <Switch
              checked={newOverrideUnavailable}
              onCheckedChange={setNewOverrideUnavailable}
              aria-label="Mark entire day unavailable"
            />
            <span className="text-[13px] text-[#0F172A]">Full day off</span>
          </div>
          {!newOverrideUnavailable && (
            <div className="sm:col-span-3 flex items-center gap-1.5">
              <input
                type="time"
                value={newOverrideStart}
                onChange={(e) => setNewOverrideStart(e.target.value)}
                className="h-10 px-2 rounded-[8px] border border-[rgba(15,23,42,0.16)] bg-[#FFFFFF] font-mono text-[12px] w-full"
              />
              <input
                type="time"
                value={newOverrideEnd}
                onChange={(e) => setNewOverrideEnd(e.target.value)}
                className="h-10 px-2 rounded-[8px] border border-[rgba(15,23,42,0.16)] bg-[#FFFFFF] font-mono text-[12px] w-full"
              />
            </div>
          )}
          <div className="sm:col-span-2">
            <Button variant="secondary" className="w-full" onClick={addOverride}>
              Add override
            </Button>
          </div>
        </div>

        {overrides.length > 0 && (
          <div className="space-y-2">
            {overrides.map((ov) => (
              <div
                key={ov.date}
                className="px-4 py-2.5 rounded-[8px] border border-[rgba(15,23,42,0.09)] flex items-center justify-between text-[13px]"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                    {ov.date}
                  </span>
                  <span className="text-[#475569]">
                    {ov.isUnavailable
                      ? 'Unavailable all day'
                      : ov.intervals
                          .map((i) => `${minutesToHHMM(i.startMinute)}–${minutesToHHMM(i.endMinute)}`)
                          .join(', ')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOverrides((prev) => prev.filter((item) => item.date !== ov.date))}
                  className="text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                >
                  <Icon name="ph:trash" size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
