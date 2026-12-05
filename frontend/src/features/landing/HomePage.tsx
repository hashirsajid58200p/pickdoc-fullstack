import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge, Card } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { MiniCalendar } from '@/components/kibo/MiniCalendar';
import { api } from '@/lib/api';
import {
  detectUserTimeZone,
  formatUtcTimeInTz,
  getMonthRangeIso,
} from '@/lib/time';
import { cn, formatCurrency } from '@/lib/utils';
import type { Doctor, GeneratedSlot } from '@/types/api';
import { TimezoneSelect } from '../booking/TimezoneSelect';

const SPECIALITY_ICONS: Record<string, `ph:${string}`> = {
  'General Medicine': 'ph:stethoscope',
  Cardiology: 'ph:heartbeat',
  Dermatology: 'ph:bandaids',
  Pediatrics: 'ph:baby',
  Neurology: 'ph:brain',
  Orthopedics: 'ph:bone',
  Gynecology: 'ph:first-aid-kit',
  Gastroenterology: 'ph:pill',
};

const WALKTHROUGH_STEPS = [
  {
    id: 'specialist',
    index: '01',
    title: 'Filter by clinical speciality and mode',
    detail:
      'Search physicians by speciality, consultation fee, language, and in-clinic or online visit availability without calling the front desk.',
    previewTitle: 'Specialist filter match',
    previewRows: [
      { label: 'Dr. Nadia Farooq', meta: 'Cardiology · MD, FACC', badge: 'In-clinic & Online' },
      { label: 'Dr. Omar Qureshi', meta: 'Neurology · MD, PhD', badge: 'Online follow-up' },
      { label: 'Dr. Claire Bennett', meta: 'Dermatology · MBBS, FRCP', badge: 'In-clinic' },
    ],
  },
  {
    id: 'availability',
    index: '02',
    title: 'Real-time schedules across timezones',
    detail:
      'Every slot is computed directly from the physician’s weekly clinic hours, date overrides, out-of-office blocks, and post-visit charting buffers.',
    previewTitle: 'DST-safe slot computation',
    previewRows: [
      { label: 'Physician schedule', meta: 'America/New_York · Mon–Sat', badge: '10m buffer' },
      { label: 'Patient display', meta: 'Auto-converted via IANA TZ', badge: '12h / 24h' },
      { label: 'Leave coverage', meta: 'Automatic covering colleague link', badge: 'Zero dead ends' },
    ],
  },
  {
    id: 'lock',
    index: '03',
    title: '5-minute hold and atomic booking lock',
    detail:
      'Selecting a time acquires a temporary checkout reservation backed by a database uniqueness constraint so two patients can never double-book the same minute.',
    previewTitle: 'Reservation lock state',
    previewRows: [
      { label: 'Checkout hold', meta: 'TTL 04:58 remaining', badge: 'Active hold' },
      { label: 'Payment options', meta: 'Verified Stripe Checkout or Clinic Desk', badge: 'Server-verified' },
      { label: 'Idempotency key', meta: 'Duplicate submits safely deduplicated', badge: 'Protected' },
    ],
  },
  {
    id: 'manage',
    index: '04',
    title: 'Reschedule with full audit trail',
    detail:
      'Need to move a visit? Rescheduling carries your payment over to the new appointment, frees the prior slot immediately, and records every state transition.',
    previewTitle: 'Appointment audit ledger',
    previewRows: [
      { label: 'CREATED', meta: 'Booked 30m Standard Consultation', badge: 'Patient' },
      { label: 'PAYMENT_CONFIRMED', meta: 'Verified via Stripe webhook', badge: 'System' },
      { label: 'RESCHEDULED', meta: 'Moved +2h · Prior slot released', badge: 'Patient' },
    ],
  },
] as const;

function HeroInteractiveWorkbench({ doctor }: { doctor?: Doctor }) {
  const navigate = useNavigate();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());
  const [timeZone, setTimeZone] = useState(detectUserTimeZone());
  const [hour12, setHour12] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const activeType = doctor?.consultationTypes?.[0];
  const { fromDate, toDate } = getMonthRangeIso(year, monthIndex);

  const { data: slotData } = useQuery({
    queryKey: ['hero-slots', doctor?._id, activeType?._id, fromDate, toDate, timeZone],
    enabled: Boolean(doctor?._id && activeType?._id),
    queryFn: async () => {
      const res = await api.get('/slots', {
        params: {
          doctorId: doctor!._id,
          consultationTypeId: activeType!._id,
          fromDate,
          toDate,
          timeZone,
        },
      });
      return res.data.data.slots as Record<string, GeneratedSlot[]>;
    },
  });

  const availableDates = new Set(Object.keys(slotData ?? {}).filter((k) => (slotData?.[k]?.length ?? 0) > 0));
  const sortedDates = Array.from(availableDates).sort();
  const effectiveDate = selectedDate && availableDates.has(selectedDate) ? selectedDate : sortedDates[0] ?? null;
  const daySlots = effectiveDate ? slotData?.[effectiveDate] ?? [] : [];
  const todayIso = new Date().toLocaleDateString('en-CA', { timeZone });

  return (
    <div className="bg-[#FFFFFF] border border-[rgba(15,23,42,0.1)] rounded-[16px] shadow-float overflow-hidden">
      <div className="px-5 py-3 border-b border-[rgba(15,23,42,0.08)] bg-[#F8FAFC] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-[12px] text-[#475569]">
          <span className="w-2 h-2 rounded-full bg-[#15803D]" />
          <span>Live booking workbench</span>
          {doctor && (
            <span className="text-[#64748B] hidden sm:inline">
              · {doctor.name} ({doctor.speciality})
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 bg-[#ECEFF4] p-0.5 rounded-[6px] text-[11px] font-mono">
          <button
            type="button"
            onClick={() => setHour12(true)}
            className={cn(
              'px-2 py-0.5 rounded-[4px] cursor-pointer transition-colors',
              hour12 ? 'bg-[#FFFFFF] text-[#0F172A] shadow-card' : 'text-[#64748B]',
            )}
          >
            12h
          </button>
          <button
            type="button"
            onClick={() => setHour12(false)}
            className={cn(
              'px-2 py-0.5 rounded-[4px] cursor-pointer transition-colors',
              !hour12 ? 'bg-[#FFFFFF] text-[#0F172A] shadow-card' : 'text-[#64748B]',
            )}
          >
            24h
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr_220px] divide-y lg:divide-y-0 lg:divide-x divide-[rgba(15,23,42,0.08)]">
        {/* Column 1: Physician context */}
        <div className="p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <ImagePlaceholder
                slotId={doctor?.imageSlotId ?? 'doctor-portrait-01'}
                src={doctor?.avatarUrl}
                compact
                className="w-11 h-11 rounded-[10px] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-[#0F172A] truncate">
                  {doctor?.name ?? 'Dr. Nadia Farooq'}
                </p>
                <p className="text-[12px] text-[#475569] truncate">
                  {doctor?.speciality ?? 'Cardiology'}
                </p>
              </div>
            </div>

            <div>
              <p className="text-[16px] font-medium text-[#0F172A]">
                {activeType?.title ?? 'Standard Consultation'}
              </p>
              <p className="text-[13px] text-[#475569] mt-1 leading-5">
                {activeType?.description ??
                  'In-depth evaluation, diagnostic review, and structured care plan.'}
              </p>
            </div>

            <div className="space-y-2 pt-1 text-[13px] text-[#475569]">
              <div className="flex items-center gap-2">
                <Icon name="ph:clock" size={16} className="text-[#64748B]" />
                <span className="font-mono tabular-nums">
                  {activeType?.durationMinutes ?? 30} min
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Icon name="ph:hospital" size={16} className="text-[#64748B]" />
                <span>{activeType?.visitMode === 'ONLINE' ? 'Online video' : 'In-clinic visit'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Icon name="ph:currency-dollar" size={16} className="text-[#64748B]" />
                <span className="font-mono tabular-nums">
                  {formatCurrency(activeType?.price ?? 120)}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[rgba(15,23,42,0.08)]">
            <TimezoneSelect value={timeZone} onChange={setTimeZone} />
          </div>
        </div>

        {/* Column 2: Month calendar */}
        <div className="p-5">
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

        {/* Column 3: Time slots */}
        <div className="p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[13px] font-medium text-[#0F172A] font-mono tabular-nums">
              {effectiveDate ?? 'Select a day'}
            </p>
            <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
              {daySlots.length} open
            </span>
          </div>

          <div className="space-y-2 max-h-[270px] overflow-y-auto pr-1">
            {daySlots.length === 0 ? (
              <p className="text-[13px] text-[#64748B] py-6 text-center">
                {doctor ? 'No open slots on this date' : 'Seed database to preview live slots'}
              </p>
            ) : (
              daySlots.slice(0, 8).map((slot) => (
                <button
                  key={slot.startUtc}
                  type="button"
                  onClick={() => {
                    if (doctor && activeType) {
                      navigate(
                        `/doctors/${doctor.slug}?type=${activeType._id}&date=${effectiveDate}&slot=${encodeURIComponent(slot.startUtc)}`,
                      );
                    }
                  }}
                  className="w-full h-9 px-3 rounded-[8px] border border-[rgba(15,23,42,0.14)] bg-[#FFFFFF] hover:border-[#102A5C] hover:bg-[#EBF1FA] text-[13px] font-mono tabular-nums text-[#0F172A] flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" />
                    {formatUtcTimeInTz(slot.startUtc, timeZone, hour12)}
                  </span>
                  <Icon name="ph:arrow-right" size={14} className="text-[#64748B]" />
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const [activeStep, setActiveStep] = useState<string>(WALKTHROUGH_STEPS[0].id);

  const { data: specialitiesData } = useQuery({
    queryKey: ['specialities'],
    queryFn: async () => {
      const res = await api.get('/doctors/specialities');
      return res.data.data as Array<{ name: string; count: number }>;
    },
  });

  const { data: featuredDoctors } = useQuery({
    queryKey: ['featured-doctors'],
    queryFn: async () => {
      const res = await api.get('/doctors', { params: { limit: 4, acceptingOnly: 'true' } });
      return res.data.data.items as Doctor[];
    },
  });

  const currentStep =
    WALKTHROUGH_STEPS.find((s) => s.id === activeStep) ?? WALKTHROUGH_STEPS[0];

  return (
    <div>
      {/* Hero section */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-10">
          <div className="lg:col-span-7 space-y-4">
            <h1 className="text-[36px] sm:text-[52px] font-medium text-[#0F172A] leading-[1.06] tracking-[-0.03em]">
              Book verified specialists in your timezone, without the phone queue
            </h1>
            <p className="text-[17px] text-[#475569] leading-7 max-w-[560px]">
              Browse real physician availability, lock your consultation slot with a 5-minute
              checkout hold, and reschedule anytime with transparent booking history.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button size="lg" onClick={() => navigate('/doctors')}>
                Find a specialist
                <Icon name="ph:arrow-right" size={16} />
              </Button>
              <Button variant="secondary" size="lg" onClick={() => navigate('/about')}>
                How scheduling works
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <ImagePlaceholder
              slotId="hero-clinic-scene"
              priority
              className="rounded-[12px] w-full"
            />
          </div>
        </div>

        {/* Live 3-column Cal.com-inspired booking workbench focal moment */}
        <HeroInteractiveWorkbench doctor={featuredDoctors?.[0]} />
      </section>

      {/* Interactive 4-Step Walkthrough */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 border-t border-[rgba(15,23,42,0.08)]">
        <div className="max-w-[560px] mb-10">
          <h2 className="text-[28px] sm:text-[32px] font-medium text-[#0F172A] tracking-[-0.02em] leading-tight">
            From selecting a specialist to confirmed care
          </h2>
          <p className="text-[15px] text-[#475569] mt-2">
            Every step enforces schedule accuracy, buffer protection, and payment verification.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-2">
            {WALKTHROUGH_STEPS.map((step) => {
              const selected = step.id === activeStep;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveStep(step.id)}
                  className={cn(
                    'w-full text-left p-4 rounded-[12px] border transition-colors cursor-pointer',
                    selected
                      ? 'bg-[#FFFFFF] border-[#102A5C] shadow-card'
                      : 'bg-transparent border-transparent hover:bg-[#FFFFFF]/70 hover:border-[rgba(15,23,42,0.08)]',
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        'font-mono text-[12px] tabular-nums mt-0.5',
                        selected ? 'text-[#102A5C] font-medium' : 'text-[#64748B]',
                      )}
                    >
                      {step.index}
                    </span>
                    <div>
                      <p className="text-[15px] font-medium text-[#0F172A]">{step.title}</p>
                      <p className="text-[13px] text-[#475569] mt-1 leading-5">{step.detail}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7">
            <Card className="p-6">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-[rgba(15,23,42,0.08)]">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[12px] text-[#102A5C] bg-[#EBF1FA] px-2 py-0.5 rounded">
                    Step {currentStep.index}
                  </span>
                  <h3 className="text-[15px] font-medium text-[#0F172A]">
                    {currentStep.previewTitle}
                  </h3>
                </div>
                <Icon name="ph:check-circle" size={18} className="text-[#15803D]" />
              </div>

              <div className="space-y-3">
                {currentStep.previewRows.map((row) => (
                  <div
                    key={row.label}
                    className="p-3.5 rounded-[10px] bg-[#F5F7FA] border border-[rgba(15,23,42,0.07)] flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-[14px] font-medium text-[#0F172A]">{row.label}</p>
                      <p className="text-[12px] text-[#475569] mt-0.5">{row.meta}</p>
                    </div>
                    <Badge tone="navy">{row.badge}</Badge>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Specialities Directory */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 border-t border-[rgba(15,23,42,0.08)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
              Clinical specialities
            </h2>
            <p className="text-[15px] text-[#475569] mt-1">
              Direct scheduling across 8 core outpatient departments.
            </p>
          </div>
          <Link
            to="/doctors"
            className="text-[14px] font-medium text-[#102A5C] hover:underline inline-flex items-center gap-1.5"
          >
            View full directory
            <Icon name="ph:arrow-right" size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {(specialitiesData ?? []).map((spec) => (
            <Link
              key={spec.name}
              to={`/doctors?speciality=${encodeURIComponent(spec.name)}`}
              className="p-5 rounded-[12px] bg-[#FFFFFF] border border-[rgba(15,23,42,0.09)] hover:border-[#102A5C] transition-colors flex flex-col justify-between gap-4 shadow-card"
            >
              <div className="w-9 h-9 rounded-[8px] bg-[#EBF1FA] text-[#102A5C] flex items-center justify-center">
                <Icon name={SPECIALITY_ICONS[spec.name] ?? 'ph:stethoscope'} size={18} />
              </div>
              <div>
                <p className="text-[15px] font-medium text-[#0F172A]">{spec.name}</p>
                <p className="font-mono text-[12px] text-[#64748B] mt-1 tabular-nums">
                  {spec.count} {spec.count === 1 ? 'physician' : 'physicians'}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Physicians */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 border-t border-[rgba(15,23,42,0.08)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
              Physicians accepting bookings
            </h2>
            <p className="text-[15px] text-[#475569] mt-1">
              Verified profiles with upfront consultation types and transparent pricing.
            </p>
          </div>
          <Button variant="secondary" onClick={() => navigate('/doctors')}>
            Explore all doctors
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {(featuredDoctors ?? []).map((doc) => (
            <Link
              key={doc._id}
              to={`/doctors/${doc.slug}`}
              className="group bg-[#FFFFFF] border border-[rgba(15,23,42,0.09)] rounded-[12px] overflow-hidden hover:border-[#102A5C] transition-colors shadow-card flex flex-col"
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
                        <Icon name="ph:star-fill" size={14} className="text-[#102A5C]" />
                        {doc.ratingAvg.toFixed(1)} ({doc.ratingCount})
                      </span>
                    )}
                  </div>
                  <h3 className="text-[16px] font-medium text-[#0F172A] group-hover:text-[#102A5C] transition-colors">
                    {doc.name}
                  </h3>
                  <p className="text-[13px] text-[#475569] mt-0.5">{doc.speciality}</p>
                  <p className="text-[12px] text-[#64748B] mt-0.5 truncate">{doc.degree}</p>
                </div>

                <div className="pt-3 border-t border-[rgba(15,23,42,0.08)] flex items-center justify-between text-[13px]">
                  <span className="text-[#64748B]">{doc.clinicAddress.city}</span>
                  <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                    From {formatCurrency(doc.minFee ?? 0)}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Platform Scheduling Guarantees */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 border-t border-[rgba(15,23,42,0.08)]">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              icon: 'ph:lock-key' as const,
              title: 'Atomic double-booking protection',
              body: 'Database-level partial unique constraints paired with 5-minute TTL checkout holds ensure two patients never claim the same slot.',
            },
            {
              icon: 'ph:globe-hemisphere-west' as const,
              title: 'IANA timezone and DST accuracy',
              body: 'All schedules are stored in UTC with explicit physician and patient IANA timezones, preventing Daylight Saving Time drift.',
            },
            {
              icon: 'ph:clock-counter-clockwise' as const,
              title: 'Complete appointment audit log',
              body: 'Every creation, payment confirmation, reschedule, and cancellation writes an immutable audit event visible to participants.',
            },
          ].map((item) => (
            <Card key={item.title} className="p-6">
              <div className="w-9 h-9 rounded-[8px] bg-[#EBF1FA] text-[#102A5C] flex items-center justify-center mb-4">
                <Icon name={item.icon} size={18} />
              </div>
              <h3 className="text-[16px] font-medium text-[#0F172A]">{item.title}</h3>
              <p className="text-[14px] text-[#475569] mt-2 leading-6">{item.body}</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
