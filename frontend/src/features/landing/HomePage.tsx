import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MiniCalendar } from '@/components/kibo/MiniCalendar';
import { Badge, Card } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { api } from '@/lib/api';
import {
  detectUserTimeZone,
  formatUtcTimeInTz,
  getMonthRangeIso,
} from '@/lib/time';
import { cn, formatCurrency } from '@/lib/utils';
import type { Doctor, GeneratedSlot } from '@/types/api';
import { TimezoneSelect } from '../booking/TimezoneSelect';

const SPECIALITIES_FALLBACK = [
  { name: 'Cardiology', icon: 'ph:heartbeat' as const, subtitle: 'Hypertension & rhythm' },
  { name: 'General Medicine', icon: 'ph:stethoscope' as const, subtitle: 'Primary & internal care' },
  { name: 'Dermatology', icon: 'ph:bandaids' as const, subtitle: 'Clinical skin & screening' },
  { name: 'Neurology', icon: 'ph:brain' as const, subtitle: 'Migraine & sleep medicine' },
  { name: 'Pediatrics', icon: 'ph:baby' as const, subtitle: 'Child & adolescent care' },
  { name: 'Orthopedics', icon: 'ph:bone' as const, subtitle: 'Joint & spine recovery' },
  { name: 'Gynecology', icon: 'ph:first-aid-kit' as const, subtitle: 'Preventive women’s health' },
  { name: 'Gastroenterology', icon: 'ph:pill' as const, subtitle: 'Digestive & liver care' },
];

const DEMO_TYPES = [
  { id: 'demo-30', title: 'Standard Consultation', duration: 30, price: 120, mode: 'IN_CLINIC' as const },
  { id: 'demo-15', title: 'Online Follow-up', duration: 15, price: 72, mode: 'ONLINE' as const },
  { id: 'demo-45', title: 'Comprehensive Review', duration: 45, price: 168, mode: 'IN_CLINIC' as const },
];

function buildInteractivePreviewSlots(year: number, monthIndex: number, durationMin: number) {
  const slots: Record<string, GeneratedSlot[]> = {};
  const today = new Date();
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(Date.UTC(year, monthIndex, d));
    const dow = dt.getUTCDay();
    if (dow === 0) continue; // Closed Sundays
    if (new Date(year, monthIndex, d) < todayMid) continue;

    const isoDate = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const hours = dow === 6 ? [14, 15, 16] : [14, 15, 16, 17, 19, 20];
    slots[isoDate] = hours.map((h) => {
      const start = new Date(Date.UTC(year, monthIndex, d, h, 0, 0));
      const end = new Date(start.getTime() + durationMin * 60_000);
      return {
        startUtc: start.toISOString(),
        endUtc: end.toISOString(),
        dateInPatientTz: isoDate,
        dateInDoctorTz: isoDate,
      };
    });
  }
  return slots;
}

/** Cal.com-inspired live ticking analog clock micro-widget for the hero display line */
function LiveTimezoneClockPill({ timeZone }: { timeZone: string }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const shortTz = useMemo(() => {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        timeZoneName: 'short',
      }).formatToParts(now);
      return parts.find((p) => p.type === 'timeZoneName')?.value ?? 'UTC';
    } catch {
      return 'UTC';
    }
  }, [now, timeZone]);

  const mins = now.getMinutes();
  const hrs = now.getHours() % 12;
  const secs = now.getSeconds();
  const hourAngle = hrs * 30 + mins * 0.5;
  const minAngle = mins * 6;
  const secAngle = secs * 6;

  return (
    <span className="inline-flex items-center gap-2 align-middle px-3 py-1.5 mx-1.5 rounded-[12px] bg-[#0B1F44] text-white border border-[#0B1F44] shadow-card text-[14px] font-mono font-medium tracking-normal">
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
        <circle cx="12" cy="12" r="10" fill="#102A5C" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
        <line
          x1="12"
          y1="12"
          x2="12"
          y2="7"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinecap="round"
          transform={`rotate(${hourAngle} 12 12)`}
        />
        <line
          x1="12"
          y1="12"
          x2="12"
          y2="5.2"
          stroke="#CBD5E1"
          strokeWidth="1.3"
          strokeLinecap="round"
          transform={`rotate(${minAngle} 12 12)`}
        />
        <line
          x1="12"
          y1="12"
          x2="12"
          y2="4.5"
          stroke="#60A5FA"
          strokeWidth="0.9"
          strokeLinecap="round"
          transform={`rotate(${secAngle} 12 12)`}
        />
        <circle cx="12" cy="12" r="1.2" fill="#FFFFFF" />
      </svg>
      <span className="tabular-nums">{shortTz}</span>
    </span>
  );
}

function HeroBookingWorkbench({
  doctor,
  timeZone,
  onChangeTimeZone,
}: {
  doctor?: Doctor;
  timeZone: string;
  onChangeTimeZone: (tz: string) => void;
}) {
  const navigate = useNavigate();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());
  const [hour12, setHour12] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [demoTypeId, setDemoTypeId] = useState(DEMO_TYPES[0].id);

  const liveTypes = doctor?.consultationTypes ?? [];
  const [liveTypeId, setLiveTypeId] = useState<string | null>(null);
  const activeLiveType = liveTypes.find((t) => t._id === liveTypeId) ?? liveTypes[0];
  const activeDemoType = DEMO_TYPES.find((t) => t.id === demoTypeId) ?? DEMO_TYPES[0];

  const { fromDate, toDate } = getMonthRangeIso(year, monthIndex);

  const { data: apiSlots } = useQuery({
    queryKey: ['hero-live-slots', doctor?._id, activeLiveType?._id, fromDate, toDate, timeZone],
    enabled: Boolean(doctor?._id && activeLiveType?._id),
    retry: 0,
    queryFn: async () => {
      const res = await api.get('/slots', {
        params: {
          doctorId: doctor!._id,
          consultationTypeId: activeLiveType!._id,
          fromDate,
          toDate,
          timeZone,
        },
      });
      return res.data.data.slots as Record<string, GeneratedSlot[]>;
    },
  });

  const fallbackSlots = useMemo(
    () => buildInteractivePreviewSlots(year, monthIndex, activeDemoType.duration),
    [year, monthIndex, activeDemoType.duration],
  );

  const isLiveData = Boolean(apiSlots && Object.keys(apiSlots).length > 0);
  const slotMap = isLiveData ? apiSlots! : fallbackSlots;

  const availableDates = useMemo(
    () => new Set(Object.keys(slotMap).filter((k) => (slotMap[k]?.length ?? 0) > 0)),
    [slotMap],
  );
  const sortedDates = useMemo(() => Array.from(availableDates).sort(), [availableDates]);
  const effectiveDate =
    selectedDate && availableDates.has(selectedDate) ? selectedDate : sortedDates[0] ?? null;
  const daySlots = effectiveDate ? slotMap[effectiveDate] ?? [] : [];
  const todayIso = new Date().toLocaleDateString('en-CA', { timeZone });

  const displayName = doctor?.name ?? 'Dr. Nadia Farooq';
  const displaySpec = doctor?.speciality ?? 'Cardiology';
  const displayTitle = activeLiveType?.title ?? activeDemoType.title;
  const displayDuration = activeLiveType?.durationMinutes ?? activeDemoType.duration;
  const displayPrice = activeLiveType?.price ?? activeDemoType.price;
  const displayMode = activeLiveType?.visitMode ?? activeDemoType.mode;

  return (
    <div className="max-w-[960px] mx-auto">
      {/* Architectural outer mat echoing Cal.com product frame */}
      <div className="p-2 sm:p-2.5 rounded-[20px] bg-[#E6EEF8]/85 border border-[rgba(11,31,68,0.1)] shadow-float">
        <div className="bg-[#FFFFFF] border border-[rgba(11,31,68,0.09)] rounded-[14px] overflow-hidden">
          <div className="px-5 py-2.5 border-b border-[rgba(11,31,68,0.08)] bg-[#F8FAFC] flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-[12px] text-[#475569]">
              <span className="w-2 h-2 rounded-full bg-[#15803D]" />
              <span className="font-medium text-[#0A1931]">
                {isLiveData ? 'Live physician availability' : 'Interactive booking preview'}
              </span>
              <span className="text-[#64748B] hidden sm:inline font-mono text-[11px]">
                · {displayName}
              </span>
            </div>

            <div className="flex items-center gap-1 bg-[#EDF2F8] p-0.5 rounded-[7px] text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setHour12(true)}
                className={cn(
                  'px-2 py-0.5 rounded-[5px] cursor-pointer transition-colors',
                  hour12 ? 'bg-[#FFFFFF] text-[#0A1931] shadow-card font-medium' : 'text-[#64748B]',
                )}
              >
                12h
              </button>
              <button
                type="button"
                onClick={() => setHour12(false)}
                className={cn(
                  'px-2 py-0.5 rounded-[5px] cursor-pointer transition-colors',
                  !hour12 ? 'bg-[#FFFFFF] text-[#0A1931] shadow-card font-medium' : 'text-[#64748B]',
                )}
              >
                24h
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[265px_1fr_235px] divide-y lg:divide-y-0 lg:divide-x divide-[rgba(11,31,68,0.08)]">
            {/* Column 1: Physician Context & Duration Selector */}
            <div className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <ImagePlaceholder
                    slotId={doctor?.imageSlotId ?? 'doctor-portrait-01'}
                    src={doctor?.avatarUrl}
                    compact
                    initials="NF"
                    className="w-10 h-10 rounded-[10px] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-[#0A1931] truncate">{displayName}</p>
                    <p className="text-[12px] text-[#475569] truncate">
                      {displaySpec} · MD, FACC
                    </p>
                  </div>
                </div>

                <div>
                  <h2 className="text-[17px] font-medium text-[#0A1931] leading-snug">
                    {displayTitle}
                  </h2>
                  <p className="text-[13px] text-[#475569] mt-1 leading-5">
                    Diagnostic workup, blood pressure review, and structured follow-up plan.
                  </p>
                </div>

                {/* Cal.com duration pill switcher */}
                <div className="flex items-center gap-1.5">
                  {(liveTypes.length > 0
                    ? liveTypes.slice(0, 3).map((t) => ({
                        id: t._id,
                        label: `${t.durationMinutes}m`,
                        active: t._id === activeLiveType?._id,
                        onClick: () => setLiveTypeId(t._id),
                      }))
                    : DEMO_TYPES.map((t) => ({
                        id: t.id,
                        label: `${t.duration}m`,
                        active: t.id === activeDemoType.id,
                        onClick: () => setDemoTypeId(t.id),
                      }))
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={pill.onClick}
                      className={cn(
                        'h-7 px-2.5 rounded-[6px] font-mono text-[12px] tabular-nums border transition-colors cursor-pointer',
                        pill.active
                          ? 'bg-[#0B1F44] text-white border-[#0B1F44]'
                          : 'bg-[#FFFFFF] text-[#475569] border-[rgba(11,31,68,0.14)] hover:bg-[#EDF2F8]',
                      )}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2 text-[13px] text-[#475569]">
                  <div className="flex items-center gap-2">
                    <Icon name="ph:clock" size={16} className="text-[#64748B]" />
                    <span className="font-mono tabular-nums">{displayDuration} min · 10m buffer</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Icon name="ph:hospital" size={16} className="text-[#64748B]" />
                    <span>{displayMode === 'ONLINE' ? 'Online video visit' : 'In-clinic visit'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Icon name="ph:currency-dollar" size={16} className="text-[#64748B]" />
                    <span className="font-mono font-medium text-[#0A1931] tabular-nums">
                      {formatCurrency(displayPrice)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[rgba(11,31,68,0.08)]">
                <TimezoneSelect value={timeZone} onChange={onChangeTimeZone} />
              </div>
            </div>

            {/* Column 2: Tight Proportional Month Grid */}
            <div className="p-5 flex items-center">
              <MiniCalendar
                year={year}
                monthIndex={monthIndex}
                selectedDate={effectiveDate}
                availableDates={availableDates}
                todayDate={todayIso}
                onSelectDate={setSelectedDate}
                onChangeMonth={(y, m) => {
                  setYear(y);
                  setMonthIndex(m);
                }}
              />
            </div>

            {/* Column 3: Tactile Time Slots */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <p className="text-[13px] font-medium text-[#0A1931] font-mono tabular-nums">
                  {effectiveDate ?? 'Select day'}
                </p>
                <span className="font-mono text-[11px] text-[#15803D] bg-[#ECFDF3] px-2 py-0.5 rounded-[5px] tabular-nums">
                  {daySlots.length} open
                </span>
              </div>

              <div className="space-y-2 max-h-[284px] overflow-y-auto pr-1">
                {daySlots.map((slot) => (
                  <button
                    key={slot.startUtc}
                    type="button"
                    onClick={() => {
                      if (doctor && activeLiveType) {
                        navigate(
                          `/doctors/${doctor.slug}?type=${activeLiveType._id}&date=${effectiveDate}&slot=${encodeURIComponent(slot.startUtc)}`,
                        );
                      } else {
                        navigate('/doctors');
                      }
                    }}
                    className="w-full h-9 px-3 rounded-[8px] border border-[rgba(11,31,68,0.14)] bg-[#FFFFFF] hover:border-[#0B1F44] hover:bg-[#E8F0FC] text-[13px] font-mono tabular-nums text-[#0A1931] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" />
                      {formatUtcTimeInTz(slot.startUtc, timeZone, hour12)}
                    </span>
                    <Icon name="ph:arrow-right" size={14} className="text-[#64748B]" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const [heroTz, setHeroTz] = useState(detectUserTimeZone());

  const { data: specialitiesData } = useQuery({
    queryKey: ['specialities'],
    retry: 0,
    queryFn: async () => {
      const res = await api.get('/doctors/specialities');
      return res.data.data as Array<{ name: string; count: number }>;
    },
  });

  const { data: featuredDoctors } = useQuery({
    queryKey: ['featured-doctors'],
    retry: 0,
    queryFn: async () => {
      const res = await api.get('/doctors', { params: { limit: 4, acceptingOnly: 'true' } });
      return res.data.data.items as Doctor[];
    },
  });

  const countMap = new Map((specialitiesData ?? []).map((s) => [s.name, s.count]));

  return (
    <div>
      {/* Cal.com-inspired Hero with architectural dot-grid canvas & inline clinical micro-widgets */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[560px] clinical-grid-bg pointer-events-none [mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)]" />

        <div className="relative max-w-[1160px] mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-16">
          <div className="max-w-[820px] mx-auto text-center space-y-5 mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFFFF] border border-[rgba(11,31,68,0.1)] shadow-card text-[12px] text-[#475569]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" />
              <span>Multi-timezone clinical scheduling · Atomic slot locking</span>
            </div>

            <h1 className="text-[34px] sm:text-[52px] font-semibold text-[#0A1931] leading-[1.12] tracking-[-0.03em]">
              <span>Where patients</span>
              <span className="hidden sm:inline-flex items-center gap-2 align-middle px-3 py-1 mx-2 rounded-[12px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.12)] shadow-card text-[13px] font-medium tracking-normal">
                <span className="text-[#0A1931]">30m Consult</span>
                <span className="inline-flex items-center gap-1 text-[#15803D] bg-[#ECFDF3] px-1.5 py-0.5 rounded-[6px] font-mono text-[11px]">
                  <Icon name="ph:check" size={14} />
                  Booked
                </span>
              </span>
              <br className="hidden sm:block" />
              <span>find</span>
              <LiveTimezoneClockPill timeZone={heroTz} />
              <span>the right specialist</span>
            </h1>

            <p className="text-[16px] sm:text-[18px] text-[#475569] leading-7 max-w-[560px] mx-auto">
              Book verified physicians directly in your local timezone with 5-minute checkout holds,
              charting buffers, and transparent rescheduling history.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Button
                size="lg"
                className="bg-[#0B1F44] hover:bg-[#07152E] rounded-[10px] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]"
                onClick={() => navigate('/doctors')}
              >
                Find a specialist
                <Icon name="ph:arrow-right" size={16} />
              </Button>
              <Button
                variant="secondary"
                size="lg"
                className="rounded-[10px]"
                onClick={() => navigate('/about')}
              >
                How scheduling works
              </Button>
            </div>

            <p className="font-mono text-[12px] text-[#64748B] pt-1">
              Zero phone queues · Verified Stripe checkout · Full audit history
            </p>
          </div>

          <HeroBookingWorkbench
            doctor={featuredDoctors?.[0]}
            timeZone={heroTz}
            onChangeTimeZone={setHeroTz}
          />
        </div>
      </section>

      {/* Cal.com-style Asymmetric Bento Feature Showcase (real mini-UI inside every card) */}
      <section className="max-w-[1160px] mx-auto px-4 sm:px-6 py-16 border-t border-[rgba(11,31,68,0.08)]">
        <div className="max-w-[580px] mb-10">
          <h2 className="text-[28px] sm:text-[34px] font-semibold text-[#0A1931] tracking-[-0.025em] leading-tight">
            One scheduling engine for every clinical workflow
          </h2>
          <p className="text-[15px] text-[#475569] mt-2 leading-6">
            Built around real outpatient clinic rules — not hardcoded 30-minute lists.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Bento 1: Weekly Hours + Date Overrides (7 cols) */}
          <Card className="lg:col-span-7 p-6 flex flex-col justify-between gap-6">
            <div className="p-4 rounded-[12px] bg-[#F4F7FC] border border-[rgba(11,31,68,0.08)] space-y-2.5">
              {[
                { day: 'Mon – Thu', ranges: ['09:00 – 12:30', '13:30 – 17:30'], active: true },
                { day: 'Friday', ranges: ['09:00 – 13:00'], active: true },
                { day: 'Dec 25 Override', ranges: ['Clinic holiday · Blocked'], active: false },
              ].map((row) => (
                <div
                  key={row.day}
                  className="px-3.5 py-2.5 rounded-[9px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        'w-2 h-2 rounded-full',
                        row.active ? 'bg-[#15803D]' : 'bg-[#B91C1C]',
                      )}
                    />
                    <span className="text-[13px] font-medium text-[#0A1931]">{row.day}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {row.ranges.map((r) => (
                      <span
                        key={r}
                        className={cn(
                          'font-mono text-[11px] px-2 py-0.5 rounded-[5px] tabular-nums',
                          row.active
                            ? 'bg-[#E8F0FC] text-[#0B1F44]'
                            : 'bg-[#FEF2F2] text-[#B91C1C]',
                        )}
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div>
              <h3 className="text-[17px] font-medium text-[#0A1931]">
                Weekly hours, buffers, and date overrides
              </h3>
              <p className="text-[14px] text-[#475569] mt-1 leading-6">
                Physicians define multi-interval clinic blocks, post-visit charting buffers, and
                single-day holiday overrides in their IANA timezone.
              </p>
            </div>
          </Card>

          {/* Bento 2: Out-of-Office Colleague Redirect (5 cols) */}
          <Card className="lg:col-span-5 p-6 flex flex-col justify-between gap-6">
            <div className="p-4 rounded-[12px] bg-[#F4F7FC] border border-[rgba(11,31,68,0.08)] space-y-3">
              <div className="p-3 rounded-[9px] bg-[#FEF3C7]/80 border border-[#FDE68A] text-[12px] text-[#92400E] flex items-center gap-2">
                <Icon name="ph:calendar-x" size={16} className="shrink-0" />
                <span>Dr. Nadia Farooq · Conference Dec 12–15</span>
              </div>
              <div className="flex items-center justify-center text-[#64748B]">
                <Icon name="ph:arrow-right" size={16} className="rotate-90" />
              </div>
              <div className="p-3 rounded-[9px] bg-[#FFFFFF] border border-[#0B1F44]/20 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[13px] font-medium text-[#0A1931]">Dr. Daniel Cho</p>
                  <p className="text-[11px] text-[#64748B]">Covering physician · Open slots</p>
                </div>
                <span className="text-[11px] font-medium px-2.5 py-1 rounded-[6px] bg-[#0B1F44] text-white">
                  Book cover
                </span>
              </div>
            </div>
            <div>
              <h3 className="text-[17px] font-medium text-[#0A1931]">
                Out-of-office colleague routing
              </h3>
              <p className="text-[14px] text-[#475569] mt-1 leading-6">
                Leave blocks automatically pause open dates and route urgent patients directly to a
                designated covering colleague.
              </p>
            </div>
          </Card>

          {/* Bento 3: Atomic Hold & Verified Stripe Checkout (5 cols) */}
          <Card className="lg:col-span-5 p-6 flex flex-col justify-between gap-6">
            <div className="p-4 rounded-[12px] bg-[#F4F7FC] border border-[rgba(11,31,68,0.08)] space-y-3">
              <div className="p-3 rounded-[9px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.09)] flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0A1931]">
                  <Icon name="ph:lock-key" size={16} className="text-[#0B1F44]" />
                  Temporary slot hold
                </span>
                <span className="font-mono text-[12px] text-[#B45309] bg-[#FEF3C7] px-2 py-0.5 rounded tabular-nums">
                  04:58
                </span>
              </div>
              <div className="p-3 rounded-[9px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.09)] flex items-center justify-between">
                <span className="text-[12px] text-[#475569]">Payment verification</span>
                <Badge tone="open" dot>
                  Stripe webhook
                </Badge>
              </div>
            </div>
            <div>
              <h3 className="text-[17px] font-medium text-[#0A1931]">
                Zero double-bookings under load
              </h3>
              <p className="text-[14px] text-[#475569] mt-1 leading-6">
                TTL checkout holds, idempotency keys, and MongoDB partial unique constraints
                guarantee two patients never claim the same slot.
              </p>
            </div>
          </Card>

          {/* Bento 4: Multi-Timezone Sync + Immutable Audit Trail (7 cols) */}
          <Card className="lg:col-span-7 p-6 flex flex-col justify-between gap-6">
            <div className="p-4 rounded-[12px] bg-[#F4F7FC] border border-[rgba(11,31,68,0.08)] space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-[9px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)]">
                  <p className="text-[11px] text-[#64748B]">Physician (America/New_York)</p>
                  <p className="font-mono text-[14px] font-medium text-[#0A1931] mt-0.5 tabular-nums">
                    Mon 09:30 EST
                  </p>
                </div>
                <div className="p-3 rounded-[9px] bg-[#0B1F44] text-white">
                  <p className="text-[11px] text-white/70">Patient (Asia/Karachi)</p>
                  <p className="font-mono text-[14px] font-medium mt-0.5 tabular-nums">
                    Mon 19:30 PKT
                  </p>
                </div>
              </div>
              <div className="px-3.5 py-2.5 rounded-[9px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="font-mono text-[#0B1F44] font-medium">APT-8K3M2P</span>
                <span className="font-mono text-[#64748B]">
                  CREATED → PAYMENT_CONFIRMED → RESCHEDULED
                </span>
              </div>
            </div>
            <div>
              <h3 className="text-[17px] font-medium text-[#0A1931]">
                DST-safe timezones and full audit ledger
              </h3>
              <p className="text-[14px] text-[#475569] mt-1 leading-6">
                All timestamps store exact UTC instants with IANA timezone metadata and record
                every reschedule, payment, and cancellation in an append-only timeline.
              </p>
            </div>
          </Card>
        </div>
      </section>

      {/* Specialities Directory Grid */}
      <section className="max-w-[1160px] mx-auto px-4 sm:px-6 py-16 border-t border-[rgba(11,31,68,0.08)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-[28px] font-semibold text-[#0A1931] tracking-[-0.02em]">
              Outpatient specialities
            </h2>
            <p className="text-[15px] text-[#475569] mt-1">
              Filter directly by clinical department and visit format.
            </p>
          </div>
          <Link
            to="/doctors"
            className="text-[14px] font-medium text-[#0B1F44] hover:underline inline-flex items-center gap-1.5"
          >
            Browse all physicians
            <Icon name="ph:arrow-right" size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SPECIALITIES_FALLBACK.map((spec) => {
            const count = countMap.get(spec.name);
            return (
              <Link
                key={spec.name}
                to={`/doctors?speciality=${encodeURIComponent(spec.name)}`}
                className="group p-5 rounded-[12px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.09)] hover:border-[#0B1F44] transition-colors shadow-card flex items-start gap-3.5"
              >
                <div className="w-10 h-10 rounded-[10px] bg-[#E8F0FC] text-[#0B1F44] group-hover:bg-[#0B1F44] group-hover:text-white transition-colors flex items-center justify-center shrink-0">
                  <Icon name={spec.icon} size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-[#0A1931]">{spec.name}</p>
                  <p className="text-[12px] text-[#64748B] mt-0.5">{spec.subtitle}</p>
                  {count !== undefined && (
                    <p className="font-mono text-[11px] text-[#0B1F44] mt-1.5 tabular-nums">
                      {count} {count === 1 ? 'physician' : 'physicians'}
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Physicians (renders live roster once seeded) */}
      {(featuredDoctors?.length ?? 0) > 0 && (
        <section className="max-w-[1160px] mx-auto px-4 sm:px-6 py-16 border-t border-[rgba(11,31,68,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-[28px] font-semibold text-[#0A1931] tracking-[-0.02em]">
                Physicians accepting bookings
              </h2>
              <p className="text-[15px] text-[#475569] mt-1">
                Verified credentials, transparent consultation types, and patient reviews.
              </p>
            </div>
            <Button variant="secondary" onClick={() => navigate('/doctors')}>
              View full directory
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featuredDoctors!.map((doc) => (
              <Link
                key={doc._id}
                to={`/doctors/${doc.slug}`}
                className="group bg-[#FFFFFF] border border-[rgba(11,31,68,0.09)] rounded-[12px] overflow-hidden hover:border-[#0B1F44] transition-colors shadow-card flex flex-col"
              >
                <div className="p-2 pb-0">
                  <ImagePlaceholder
                    slotId={doc.imageSlotId}
                    src={doc.avatarUrl}
                    alt={doc.name}
                    className="rounded-[8px] w-full"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <Badge tone="open" dot>
                        Accepting
                      </Badge>
                      {doc.ratingCount > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono text-[12px] text-[#475569] tabular-nums">
                          <Icon name="ph:star-fill" size={14} className="text-[#0B1F44]" />
                          {doc.ratingAvg.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <h3 className="text-[16px] font-medium text-[#0A1931] group-hover:text-[#0B1F44]">
                      {doc.name}
                    </h3>
                    <p className="text-[13px] text-[#475569] mt-0.5">{doc.speciality}</p>
                    <p className="text-[12px] text-[#64748B] mt-0.5 truncate">{doc.degree}</p>
                  </div>

                  <div className="pt-3 border-t border-[rgba(11,31,68,0.08)] flex items-center justify-between text-[13px]">
                    <span className="text-[#64748B]">{doc.clinicAddress.city}</span>
                    <span className="font-mono font-medium text-[#0A1931] tabular-nums">
                      From {formatCurrency(doc.minFee ?? 0)}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Deep Clinical Navy Contrast Band (Dark Blue + White authority anchor) */}
      <section className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-8">
        <div className="rounded-[20px] bg-[#0B1F44] text-white p-8 sm:p-12 border border-[#102A5C] shadow-float">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-2 font-mono text-[12px] text-[#BFDBFE] bg-white/10 px-2.5 py-1 rounded-[6px]">
                <Icon name="ph:shield-check" size={14} />
                Clinical infrastructure
              </span>
              <h2 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.025em] leading-tight">
                Scheduling built for both patients and multi-physician clinics
              </h2>
              <p className="text-[15px] text-white/75 leading-7 max-w-[540px]">
                Role-separated portals for patients, physicians, and practice operations share one
                verified database, one audit trail, and one timezone-accurate booking engine.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/doctors')}
                  className="h-11 px-5 rounded-[10px] bg-white text-[#0B1F44] hover:bg-[#E8F0FC] text-[14px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  Book an appointment
                  <Icon name="ph:arrow-right" size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/login?role=DOCTOR')}
                  className="h-11 px-5 rounded-[10px] bg-white/10 text-white hover:bg-white/16 border border-white/15 text-[14px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  Physician portal
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <ImagePlaceholder
                slotId="hero-clinic-scene"
                className="rounded-[12px] w-full border-white/15"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
