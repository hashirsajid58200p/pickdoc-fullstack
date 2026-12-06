import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { api } from '@/lib/api';
import { detectUserTimeZone, formatUtcTimeInTz } from '@/lib/time';
import { cn, formatCurrency } from '@/lib/utils';
import type { Doctor, GeneratedSlot } from '@/types/api';

interface CareArea {
  id: string;
  label: string;
  speciality: string;
  icon: `ph:${string}`;
  reason: string;
}

const CARE_AREAS: CareArea[] = [
  {
    id: 'cardio',
    label: 'Heart & Blood Pressure',
    speciality: 'Cardiology',
    icon: 'ph:heartbeat',
    reason: 'Chest checkup, ECG & hypertension',
  },
  {
    id: 'derm',
    label: 'Skin & Allergy',
    speciality: 'Dermatology',
    icon: 'ph:sparkle',
    reason: 'Rashes, acne & skin screenings',
  },
  {
    id: 'neuro',
    label: 'Headaches & Sleep',
    speciality: 'Neurology',
    icon: 'ph:brain',
    reason: 'Migraines, nerve care & sleep',
  },
  {
    id: 'ortho',
    label: 'Joints & Mobility',
    speciality: 'Orthopedics',
    icon: 'ph:bone',
    reason: 'Knee, spine & sports recovery',
  },
  {
    id: 'peds',
    label: 'Child & Family',
    speciality: 'Pediatrics',
    icon: 'ph:baby',
    reason: 'Growth checkups & fever care',
  },
  {
    id: 'general',
    label: 'General Checkup',
    speciality: 'General Medicine',
    icon: 'ph:stethoscope',
    reason: 'Annual physicals & lab reviews',
  },
];

const TZ_PRESETS = [
  { label: 'Local', value: '__LOCAL__' },
  { label: 'New York', value: 'America/New_York' },
  { label: 'London', value: 'Europe/London' },
  { label: 'Karachi', value: 'Asia/Karachi' },
  { label: 'Tokyo', value: 'Asia/Tokyo' },
];

function getIsoDateOffset(daysFromToday: number): string {
  const d = new Date(Date.now() + daysFromToday * 86_400_000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDayLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date(y, m - 1, d));
}

export function LiveCareTriageSection({ doctors }: { doctors: Doctor[] }) {
  const localTz = useMemo(() => detectUserTimeZone(), []);
  const [selectedAreaId, setSelectedAreaId] = useState(CARE_AREAS[0].id);
  const [tzChoice, setTzChoice] = useState<string>('__LOCAL__');

  const activeArea = CARE_AREAS.find((a) => a.id === selectedAreaId) ?? CARE_AREAS[0];
  const activeTimeZone = tzChoice === '__LOCAL__' ? localTz : tzChoice;

  const matchedDoctorSummary = useMemo(() => {
    return (
      doctors.find((d) => d.speciality === activeArea.speciality) ??
      doctors[0] ??
      null
    );
  }, [doctors, activeArea.speciality]);

  // Fetch full doctor profile (includes consultationTypes) for the selected specialty
  const { data: doctorDetail, isLoading: detailLoading } = useQuery({
    queryKey: ['home-triage-doctor', matchedDoctorSummary?.slug],
    enabled: Boolean(matchedDoctorSummary?.slug),
    staleTime: 60_000,
    queryFn: async () => {
      const res = await api.get(`/doctors/${matchedDoctorSummary!.slug}`);
      return res.data.data as Doctor;
    },
  });

  const primaryType = doctorDetail?.consultationTypes?.[0];
  const fromDate = useMemo(() => getIsoDateOffset(0), []);
  const toDate = useMemo(() => getIsoDateOffset(7), []);

  // Fetch REAL open slots computed by our Temporal IANA slot engine
  const { data: slotData, isLoading: slotsLoading } = useQuery({
    queryKey: [
      'home-triage-slots',
      doctorDetail?._id,
      primaryType?._id,
      fromDate,
      toDate,
      activeTimeZone,
    ],
    enabled: Boolean(doctorDetail?._id && primaryType?._id),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await api.get('/slots', {
        params: {
          doctorId: doctorDetail!._id,
          consultationTypeId: primaryType!._id,
          fromDate,
          toDate,
          timeZone: activeTimeZone,
        },
      });
      return res.data.data as {
        slots: Record<string, GeneratedSlot[]>;
        doctorTimeZone: string;
      };
    },
  });

  const nextAvailableDay = useMemo(() => {
    if (!slotData?.slots) return null;
    const entries = Object.entries(slotData.slots)
      .filter(([, list]) => list.length > 0)
      .sort(([a], [b]) => a.localeCompare(b));
    if (entries.length === 0) return null;
    return { date: entries[0][0], slots: entries[0][1].slice(0, 6) };
  }, [slotData]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
      {/* Left 5 cols: Interactive Care Area Selector */}
      <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
        {CARE_AREAS.map((area) => {
          const active = area.id === selectedAreaId;
          return (
            <button
              key={area.id}
              type="button"
              onClick={() => setSelectedAreaId(area.id)}
              className={cn(
                'w-full rounded-[14px] px-4 py-3.5 text-left transition-all cursor-pointer border flex items-center gap-3.5',
                active
                  ? 'bg-[#0B1F44] text-white border-[#0B1F44] shadow-[0_12px_28px_rgba(11,31,68,0.18)]'
                  : 'bg-[#F7F8FA] text-[#0B1F44] border-[rgba(11,31,68,0.07)] hover:bg-[#EEF2F7] hover:border-[rgba(11,31,68,0.14)]',
              )}
            >
              <span
                className={cn(
                  'w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 transition-colors',
                  active ? 'bg-white/14 text-white' : 'bg-[#FFFFFF] text-[#0B1F44] shadow-xs',
                )}
              >
                <Icon name={area.icon} size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] font-semibold leading-snug truncate">{area.label}</p>
                <p
                  className={cn(
                    'text-[12.5px] truncate mt-0.5',
                    active ? 'text-white/75' : 'text-[#737C8C]',
                  )}
                >
                  {area.reason}
                </p>
              </div>
              <Icon
                name="ph:caret-right"
                size={14}
                className={cn('shrink-0', active ? 'text-white/80' : 'text-[#94A3B8]')}
              />
            </button>
          );
        })}
      </div>

      {/* Right 7 cols: Live API-Powered Specialist & Real IANA Timezone Slot Panel */}
      <div className="lg:col-span-7 rounded-[20px] bg-[#F7F8FA] border border-[rgba(11,31,68,0.08)] p-5 sm:p-7 flex flex-col justify-between gap-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={matchedDoctorSummary?.slug ?? activeArea.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            {/* Specialist header — strictly CIRCULAR portrait */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[rgba(11,31,68,0.08)]">
              <div className="flex items-center gap-4 min-w-0">
                <ImagePlaceholder
                  slotId={matchedDoctorSummary?.imageSlotId ?? 'doctor-portrait-01'}
                  src={matchedDoctorSummary?.avatarUrl}
                  alt={matchedDoctorSummary?.name ?? 'Specialist'}
                  compact
                  className="w-16 h-16 rounded-full border-2 border-white shadow-[0_6px_18px_rgba(11,31,68,0.16)] shrink-0"
                />
                <div className="min-w-0">
                  <span className="text-[12px] font-semibold text-[#2563EB]">
                    {matchedDoctorSummary?.speciality ?? activeArea.speciality}
                  </span>
                  <h3 className="text-[20px] font-semibold text-[#0B1F44] tracking-[-0.02em] truncate">
                    {matchedDoctorSummary?.name ?? 'Loading specialist...'}
                  </h3>
                  <p className="text-[13px] text-[#526071] truncate">
                    {matchedDoctorSummary?.degree} · {matchedDoctorSummary?.clinicAddress.city}
                  </p>
                </div>
              </div>

              <div className="sm:text-right shrink-0">
                <p className="text-[12px] text-[#737C8C]">
                  {primaryType ? `${primaryType.durationMinutes} min visit` : 'Consultation'}
                </p>
                <p className="text-[20px] font-semibold text-[#0B1F44] tabular-nums">
                  {formatCurrency(primaryType?.price ?? matchedDoctorSummary?.minFee ?? 75)}
                </p>
              </div>
            </div>

            {/* Live Timezone Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[13px] text-[#526071]">
                <Icon name="ph:globe" size={16} className="text-[#2563EB]" />
                <span>Times shown in</span>
                <strong className="font-semibold text-[#0B1F44]">{activeTimeZone}</strong>
              </div>

              <div
                role="group"
                aria-label="Preview timezone"
                className="inline-flex flex-wrap items-center gap-1 bg-[#FFFFFF] p-1 rounded-full border border-[rgba(11,31,68,0.08)]"
              >
                {TZ_PRESETS.map((preset) => {
                  const selected = tzChoice === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setTzChoice(preset.value)}
                      className={cn(
                        'px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer',
                        selected
                          ? 'bg-[#0B1F44] text-white'
                          : 'text-[#526071] hover:text-[#0B1F44] hover:bg-[#F3F5F8]',
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Real Live Slots from /api/v1/slots */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className="text-[13.5px] font-semibold text-[#0B1F44]">
                  {nextAvailableDay
                    ? `Next open times · ${formatDayLabel(nextAvailableDay.date)}`
                    : 'Live availability'}
                </p>
                <span className="inline-flex items-center gap-1.5 text-[12px] text-[#15803D] font-medium">
                  <span className="w-2 h-2 rounded-full bg-[#15803D]" />
                  Live schedule
                </span>
              </div>

              {detailLoading || slotsLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-11 rounded-[11px]" />
                  ))}
                </div>
              ) : nextAvailableDay && nextAvailableDay.slots.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {nextAvailableDay.slots.map((slot) => (
                    <Link
                      key={slot.startUtc}
                      to={`/doctors/${doctorDetail!.slug}?type=${primaryType!._id}&date=${slot.dateInPatientTz}`}
                      className="h-11 px-3 rounded-[11px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.12)] hover:border-[#2563EB] hover:bg-[#0B1F44] hover:text-white text-[13.5px] font-medium text-[#0B1F44] tabular-nums inline-flex items-center justify-center gap-1.5 transition-all shadow-2xs"
                    >
                      <span>{formatUtcTimeInTz(slot.startUtc, activeTimeZone, true)}</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="rounded-[12px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] p-5 text-center text-[13.5px] text-[#526071]">
                  Open slots update continuously — view full calendar on profile.
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[rgba(11,31,68,0.08)]">
          <Link
            to={`/doctors?speciality=${encodeURIComponent(activeArea.speciality)}`}
            className="text-[13px] font-medium text-[#526071] hover:text-[#0B1F44] transition-colors"
          >
            All {activeArea.speciality.toLowerCase()} specialists →
          </Link>
          {matchedDoctorSummary && (
            <Link
              to={`/doctors/${matchedDoctorSummary.slug}`}
              className="h-9 px-5 rounded-full bg-[#0B1F44] hover:bg-[#132E5E] text-white text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
            >
              <span>Open full calendar</span>
              <Icon name="ph:arrow-right" size={14} />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
