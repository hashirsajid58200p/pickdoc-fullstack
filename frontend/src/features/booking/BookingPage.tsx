import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { MiniCalendar } from '@/components/kibo/MiniCalendar';
import { BookingHoldIsland } from '@/components/motion/LiveAvailabilityPill';
import { Skeleton } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { FieldLabel, Textarea } from '@/components/ui/Input';
import { useAuth } from '@/features/auth/AuthContext';
import { api, getApiErrorMessage } from '@/lib/api';
import {
  detectUserTimeZone,
  formatUtcDateInTz,
  formatUtcTimeInTz,
  getMonthRangeIso,
} from '@/lib/time';
import { cn, formatCurrency } from '@/lib/utils';
import type { ConsultationType, Doctor, GeneratedSlot, ReviewItem } from '@/types/api';
import { TimezoneSelect } from './TimezoneSelect';

function formatReadableDay(isoDate: string | null) {
  if (!isoDate) return 'No open day';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date(y, m - 1, d));
}

export function BookingPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());
  const [timeZone, setTimeZone] = useState(user?.timeZone || detectUserTimeZone());
  const [hour12, setHour12] = useState(true);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(searchParams.get('type'));
  const [selectedDate, setSelectedDate] = useState<string | null>(searchParams.get('date'));
  const [selectedSlot, setSelectedSlot] = useState<GeneratedSlot | null>(null);
  const [hold, setHold] = useState<{ holdToken: string; expiresAt: string } | null>(null);
  const [patientNotes, setPatientNotes] = useState('');
  const [paymentChoice, setPaymentChoice] = useState<'STRIPE' | 'PAY_AT_CLINIC'>('PAY_AT_CLINIC');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => crypto.randomUUID());

  const { data: doctor, isLoading: docLoading } = useQuery({
    queryKey: ['doctor', slug],
    enabled: Boolean(slug),
    queryFn: async () => {
      const res = await api.get(`/doctors/${slug}`);
      return res.data.data as Doctor;
    },
  });

  const activeTypes = doctor?.consultationTypes ?? [];
  const activeType: ConsultationType | undefined =
    activeTypes.find((t) => t._id === selectedTypeId) ?? activeTypes[0];

  useEffect(() => {
    if (activeType && !activeType.allowPayAtClinic) {
      setPaymentChoice('STRIPE');
    }
  }, [activeType]);

  const { fromDate, toDate } = getMonthRangeIso(year, monthIndex);

  const { data: slotResponse, isLoading: slotsLoading } = useQuery({
    queryKey: ['slots', doctor?._id, activeType?._id, fromDate, toDate, timeZone, hold?.holdToken],
    enabled: Boolean(doctor?._id && activeType?._id),
    queryFn: async () => {
      const res = await api.get('/slots', {
        params: {
          doctorId: doctor!._id,
          consultationTypeId: activeType!._id,
          fromDate,
          toDate,
          timeZone,
          excludeHoldToken: hold?.holdToken,
        },
      });
      return res.data.data as {
        slots: Record<string, GeneratedSlot[]>;
        doctorTimeZone: string;
        acceptingBookings: boolean;
      };
    },
  });

  const { data: reviewsData } = useQuery({
    queryKey: ['doctor-reviews', doctor?._id],
    enabled: Boolean(doctor?._id),
    queryFn: async () => {
      const res = await api.get(`/reviews/doctor/${doctor!._id}`);
      return res.data.data as { items: ReviewItem[]; pagination: { total: number } };
    },
  });

  const availableDates = useMemo(() => {
    const map = slotResponse?.slots ?? {};
    return new Set(Object.keys(map).filter((k) => (map[k]?.length ?? 0) > 0));
  }, [slotResponse]);

  const sortedAvailableDates = useMemo(() => Array.from(availableDates).sort(), [availableDates]);
  const quickDays = useMemo(() => sortedAvailableDates.slice(0, 5), [sortedAvailableDates]);

  const effectiveDate =
    selectedDate && availableDates.has(selectedDate)
      ? selectedDate
      : sortedAvailableDates[0] ?? null;

  const daySlots = effectiveDate ? slotResponse?.slots?.[effectiveDate] ?? [] : [];
  const todayIso = new Date().toLocaleDateString('en-CA', { timeZone });

  const holdMutation = useMutation({
    mutationFn: async (slot: GeneratedSlot) => {
      const res = await api.post('/slots/hold', {
        doctorId: doctor!._id,
        consultationTypeId: activeType!._id,
        startUtc: slot.startUtc,
      });
      return { slot, holdData: res.data.data as { holdToken: string; expiresAt: string } };
    },
    onSuccess: ({ slot, holdData }) => {
      setSelectedSlot(slot);
      setHold(holdData);
      setIdempotencyKey(crypto.randomUUID());
      setSearchParams({
        type: activeType!._id,
        date: slot.dateInPatientTz,
        slot: slot.startUtc,
      });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Unable to reserve this time slot'));
      void queryClient.invalidateQueries({ queryKey: ['slots'] });
    },
  });

  const releaseHold = async () => {
    if (hold?.holdToken) {
      try {
        await api.delete(`/slots/hold/${hold.holdToken}`);
      } catch {
        // Ignore already expired
      }
    }
    setHold(null);
    setSelectedSlot(null);
  };

  const handleSelectSlot = (slot: GeneratedSlot) => {
    if (!user) {
      toast.info('Sign in as a patient to reserve this time slot');
      navigate('/login', { state: { from: `/doctors/${slug}` } });
      return;
    }
    if (user.role !== 'PATIENT') {
      toast.error('Switch to a patient account to book appointments');
      return;
    }
    holdMutation.mutate(slot);
  };

  const confirmMutation = useMutation({
    mutationFn: async () => {
      const bookingRes = await api.post('/bookings', {
        doctorId: doctor!._id,
        consultationTypeId: activeType!._id,
        startUtc: selectedSlot!.startUtc,
        patientTimeZone: timeZone,
        patientNotes,
        paymentChoice,
        holdToken: hold?.holdToken,
        idempotencyKey,
      });
      const appointment = bookingRes.data.data as { _id: string; uid: string };

      if (paymentChoice === 'STRIPE' && (activeType?.price ?? 0) > 0) {
        try {
          const checkoutRes = await api.post('/payments/stripe/checkout', {
            appointmentId: appointment._id,
          });
          return { appointment, checkoutUrl: checkoutRes.data.data.checkoutUrl as string };
        } catch (stripeErr) {
          toast.warning(
            `${getApiErrorMessage(stripeErr, 'Online payment unavailable right now')} — your visit is booked and can be settled from My Appointments`,
          );
          return { appointment, checkoutUrl: null };
        }
      }
      return { appointment, checkoutUrl: null };
    },
    onSuccess: ({ appointment, checkoutUrl }) => {
      setHold(null);
      setSelectedSlot(null);
      void queryClient.invalidateQueries({ queryKey: ['slots'] });
      if (checkoutUrl) {
        window.location.href = checkoutUrl;
        return;
      }
      toast.success(`Appointment ${appointment.uid} confirmed`);
      navigate('/appointments');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Could not complete booking'));
      void queryClient.invalidateQueries({ queryKey: ['slots'] });
    },
  });

  if (docLoading) {
    return (
      <div className="bg-[#F7F8FA] min-h-[calc(100vh-68px)] py-10">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 space-y-5">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-[460px] w-full rounded-[20px]" />
        </div>
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="max-w-[640px] mx-auto px-5 py-24 text-center">
        <h1 className="detent-display text-[38px] text-[#0B1F44]">Physician not found</h1>
        <p className="text-[15px] text-[#526071] mt-2">
          This profile may have moved or is no longer listed.
        </p>
        <Button className="mt-6 rounded-full" onClick={() => navigate('/doctors')}>
          Return to directory
        </Button>
      </div>
    );
  }

  const upcomingOoo = doctor.outOfOffice?.[0];

  return (
    <div className="bg-[#F7F8FA] min-h-[calc(100vh-68px)] py-8 sm:py-10">
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8 space-y-6">
      {/* Quiet Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-[13px] text-[#737C8C]"
      >
        <Link to="/doctors" className="hover:text-[#0B1F44] transition-colors">
          Find doctors
        </Link>
        <Icon name="ph:caret-right" size={14} className="text-[#94A3B8]" />
        <Link
          to={`/doctors?speciality=${encodeURIComponent(doctor.speciality)}`}
          className="hover:text-[#0B1F44] transition-colors"
        >
          {doctor.speciality}
        </Link>
        <Icon name="ph:caret-right" size={14} className="text-[#94A3B8]" />
        <span className="text-[#0B1F44] font-medium">{doctor.name}</span>
      </nav>

      {/* Out-of-Office Notice */}
      {upcomingOoo && (
        <div className="rounded-[18px] border border-[#FDE68A] bg-[#FFFBEB] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Icon name="ph:calendar-x" size={20} className="text-[#B45309] mt-0.5 shrink-0" />
            <div>
              <p className="text-[14.5px] font-semibold text-[#0B1F44]">
                Away from{' '}
                <span className="tabular-nums">
                  {formatUtcDateInTz(upcomingOoo.startUtc, timeZone)} to{' '}
                  {formatUtcDateInTz(upcomingOoo.endUtc, timeZone)}
                </span>
              </p>
              {upcomingOoo.publicNote && (
                <p className="text-[13.5px] text-[#526071] mt-0.5">{upcomingOoo.publicNote}</p>
              )}
            </div>
          </div>
          {upcomingOoo.coverDoctorId && (
            <Link
              to={`/doctors/${upcomingOoo.coverDoctorId.slug}`}
              className="h-9 px-4 rounded-full bg-[#FFFFFF] border border-[rgba(11,31,68,0.16)] text-[13px] font-medium text-[#0B1F44] hover:border-[#0B1F44] inline-flex items-center gap-1.5 shrink-0"
            >
              See {upcomingOoo.coverDoctorId.name}
              <Icon name="ph:arrow-right" size={14} />
            </Link>
          )}
        </div>
      )}

      {/* Main Scheduling Widget */}
      <section className="bg-[#FFFFFF] rounded-[20px] border border-[rgba(11,31,68,0.09)] shadow-float overflow-hidden">
        <AnimatePresence mode="wait">
          {selectedSlot && hold && activeType ? (
            /* STATE 2: 2-Column Confirmation View */
            <motion.div
              key="confirm-step"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-1 lg:grid-cols-[380px_1fr] divide-y lg:divide-y-0 lg:divide-x divide-[rgba(11,31,68,0.08)]"
            >
              <div className="p-6 sm:p-9 space-y-6 bg-[#F8F9FA]">
                <BookingHoldIsland
                  expiresAt={hold.expiresAt}
                  onExpire={() => {
                    toast.warning('Your reservation hold expired. Please select a time again.');
                    setHold(null);
                    setSelectedSlot(null);
                  }}
                />

                <div className="flex items-center gap-4">
                  <ImagePlaceholder
                    slotId={doctor.imageSlotId}
                    src={doctor.avatarUrl}
                    alt={doctor.name}
                    compact
                    className="w-14 h-16 rounded-[12px] shrink-0"
                  />
                  <div>
                    <p className="text-[12px] font-medium text-[#2563EB]">{doctor.speciality}</p>
                    <p className="text-[17px] font-semibold text-[#0B1F44]">{doctor.name}</p>
                    <p className="text-[12.5px] text-[#737C8C]">{doctor.clinicAddress.city}</p>
                  </div>
                </div>

                <div>
                  <h2 className="text-[18px] font-semibold text-[#0B1F44]">{activeType.title}</h2>
                  <p className="text-[13.5px] text-[#526071] mt-1 leading-6">
                    {activeType.description}
                  </p>
                </div>

                <div className="space-y-3 pt-4 border-t border-[rgba(11,31,68,0.08)] text-[14px] text-[#0B1F44]">
                  <div className="flex items-start gap-2.5">
                    <Icon name="ph:calendar-blank" size={18} className="text-[#0B1F44] mt-0.5" />
                    <div>
                      <p className="font-medium">
                        {formatUtcDateInTz(selectedSlot.startUtc, timeZone, {
                          weekday: 'long',
                          month: 'long',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </p>
                      <p className="text-[13.5px] text-[#526071] tabular-nums mt-0.5">
                        {formatUtcTimeInTz(selectedSlot.startUtc, timeZone, hour12)} –{' '}
                        {formatUtcTimeInTz(selectedSlot.endUtc, timeZone, hour12)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 text-[#526071]">
                    <Icon name="ph:globe" size={16} className="text-[#737C8C]" />
                    <span>{timeZone}</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-[#526071]">
                    <Icon name="ph:clock" size={16} className="text-[#737C8C]" />
                    <span className="tabular-nums">{activeType.durationMinutes} minutes</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-[#0B1F44] font-semibold">
                    <Icon name="ph:receipt" size={16} className="text-[#737C8C]" />
                    <span className="tabular-nums">
                      {formatCurrency(activeType.price, activeType.currency)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-6 sm:p-9 space-y-6">
                <div>
                  <h2 className="detent-display text-[32px] text-[#0B1F44]">
                    Confirm your visit.
                  </h2>
                  <p className="text-[14px] text-[#526071] mt-1.5">
                    Booking for <span className="font-medium text-[#0B1F44]">{user?.name}</span> (
                    {user?.email})
                  </p>
                </div>

                <div>
                  <FieldLabel htmlFor="visit-notes">Notes for your doctor (optional)</FieldLabel>
                  <Textarea
                    id="visit-notes"
                    value={patientNotes}
                    onChange={(e) => setPatientNotes(e.target.value)}
                    maxLength={1000}
                    placeholder="Share symptoms, current medications, or questions you want to cover."
                  />
                </div>

                <fieldset>
                  <legend className="text-[13.5px] font-semibold text-[#0B1F44] mb-2.5">
                    Choose how to pay
                  </legend>
                  <div className="detent-well p-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {activeType.allowPayAtClinic && (
                      <label
                        className={cn(
                          'p-4 rounded-[12px] cursor-pointer flex items-start gap-3 transition-all border',
                          paymentChoice === 'PAY_AT_CLINIC'
                            ? 'bg-[#FFFFFF] border-[#2563EB]/35 shadow-[0_4px_14px_rgba(11,31,68,0.08)]'
                            : 'bg-transparent border-transparent hover:bg-[#FFFFFF]/60',
                        )}
                      >
                        <input
                          type="radio"
                          name="paymentChoice"
                          value="PAY_AT_CLINIC"
                          checked={paymentChoice === 'PAY_AT_CLINIC'}
                          onChange={() => setPaymentChoice('PAY_AT_CLINIC')}
                          className="mt-1 accent-[#2563EB]"
                        />
                        <div>
                          <p className="text-[14px] font-semibold text-[#0B1F44]">
                            Pay at clinic desk
                          </p>
                          <p className="text-[12.5px] text-[#737C8C] mt-0.5">
                            Confirm now and pay when you arrive
                          </p>
                        </div>
                      </label>
                    )}

                    <label
                      className={cn(
                        'p-4 rounded-[12px] cursor-pointer flex items-start gap-3 transition-all border',
                        paymentChoice === 'STRIPE'
                          ? 'bg-[#FFFFFF] border-[#2563EB]/35 shadow-[0_4px_14px_rgba(11,31,68,0.08)]'
                          : 'bg-transparent border-transparent hover:bg-[#FFFFFF]/60',
                      )}
                    >
                      <input
                        type="radio"
                        name="paymentChoice"
                        value="STRIPE"
                        checked={paymentChoice === 'STRIPE'}
                        onChange={() => setPaymentChoice('STRIPE')}
                        className="mt-1 accent-[#2563EB]"
                      />
                      <div>
                        <p className="text-[14px] font-semibold text-[#0B1F44]">
                          Pay online by card
                        </p>
                        <p className="text-[12.5px] text-[#737C8C] mt-0.5">
                          Secure checkout with instant receipt
                        </p>
                      </div>
                    </label>
                  </div>
                </fieldset>

                <p className="text-[13px] text-[#737C8C]">
                  Free rescheduling up to{' '}
                  <span className="font-medium text-[#0B1F44] tabular-nums">
                    {activeType.minimumRescheduleNoticeMinutes} minutes
                  </span>{' '}
                  before your appointment.
                </p>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-[rgba(11,31,68,0.08)]">
                  <Button variant="ghost" className="rounded-full" onClick={() => void releaseHold()}>
                    Choose another time
                  </Button>
                  <Button
                    size="lg"
                    className="rounded-full px-6"
                    disabled={confirmMutation.isPending}
                    onClick={() => confirmMutation.mutate()}
                  >
                    {confirmMutation.isPending
                      ? 'Confirming...'
                      : paymentChoice === 'STRIPE'
                        ? `Continue to payment (${formatCurrency(activeType.price)})`
                        : `Confirm visit (${formatCurrency(activeType.price)})`}
                  </Button>
                </div>
              </div>
            </motion.div>
          ) : (
            /* STATE 1: Detent-Crafted 3-Column Scheduling Layout */
            <motion.div
              key="picker-step"
              initial={{ opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 14 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-1 lg:grid-cols-[360px_1fr_280px] divide-y lg:divide-y-0 lg:divide-x divide-[rgba(11,31,68,0.08)]"
            >
              {/* Column 1: Refined Physician Profile & Recessed Visit Type Detent Selector */}
              <div className="p-6 sm:p-8 space-y-6">
                <div className="flex items-start gap-4">
                  <ImagePlaceholder
                    slotId={doctor.imageSlotId}
                    src={doctor.avatarUrl}
                    alt={doctor.name}
                    compact
                    className="w-16 h-20 rounded-[14px] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium text-[#2563EB]">
                      {doctor.speciality}
                    </p>
                    <h1 className="text-[21px] font-semibold text-[#0B1F44] tracking-[-0.025em] leading-snug mt-0.5">
                      {doctor.name}
                    </h1>
                    <p className="text-[12.5px] text-[#737C8C] mt-0.5 leading-5">{doctor.degree}</p>
                    <p className="inline-flex items-center gap-1.5 text-[12px] text-[#526071] mt-2">
                      <span
                        className={cn(
                          'w-1.5 h-1.5 rounded-full',
                          doctor.acceptingBookings ? 'bg-[#15803D]' : 'bg-[#94A3B8]',
                        )}
                      />
                      <span>
                        {doctor.acceptingBookings
                          ? 'Available for new visits'
                          : 'Temporarily paused'}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Recessed Detent Tray for Visit Types — zero boxy pills inside cards */}
                <div>
                  <p className="text-[12.5px] font-medium text-[#737C8C] mb-2.5">Visit type</p>
                  <div className="detent-well p-1.5 space-y-1.5">
                    {activeTypes.map((ct) => {
                      const active = ct._id === activeType?._id;
                      return (
                        <button
                          key={ct._id}
                          type="button"
                          onClick={() => {
                            setSelectedTypeId(ct._id);
                            setSelectedDate(null);
                          }}
                          className={cn(
                            'w-full text-left px-4 py-3.5 rounded-[12px] border transition-all cursor-pointer',
                            active
                              ? 'bg-[#FFFFFF] border-[#2563EB]/30 shadow-[0_4px_14px_rgba(11,31,68,0.07)]'
                              : 'bg-transparent border-transparent hover:bg-[#FFFFFF]/70',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#0B1F44]">
                              <span
                                className={cn(
                                  'w-2 h-2 rounded-full transition-colors shrink-0',
                                  active ? 'bg-[#2563EB]' : 'bg-[#CBD5E1]',
                                )}
                              />
                              <span>{ct.title}</span>
                            </span>
                            <span className="text-[14.5px] font-semibold text-[#0B1F44] tabular-nums">
                              {formatCurrency(ct.price, ct.currency)}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 mt-1.5 pl-4 text-[12.5px] text-[#737C8C]">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Icon name="ph:clock" size={14} />
                              {ct.durationMinutes} min
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#526071]">
                              <Icon
                                name={ct.visitMode === 'ONLINE' ? 'ph:video-camera' : 'ph:hospital'}
                                size={14}
                              />
                              {ct.visitMode === 'ONLINE' ? 'Video visit' : 'In-clinic'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {activeType && (
                  <div className="space-y-2.5 pt-4 border-t border-[rgba(11,31,68,0.07)] text-[13px] text-[#526071]">
                    <div className="flex items-center gap-2">
                      <Icon name="ph:map-pin" size={16} className="text-[#737C8C] shrink-0" />
                      <span>
                        {doctor.clinicAddress.line1}, {doctor.clinicAddress.city}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Icon name="ph:shield-check" size={16} className="text-[#737C8C] shrink-0" />
                      <span className="tabular-nums">
                        Book at least {activeType.minimumBookingNoticeMinutes} minutes ahead
                      </span>
                    </div>
                    <TimezoneSelect value={timeZone} onChange={setTimeZone} />
                  </div>
                )}
              </div>

              {/* Column 2: Month Calendar */}
              <div className="p-6 sm:p-8 flex items-start justify-center">
                {!doctor.acceptingBookings ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-12">
                    <Icon name="ph:pause-circle" size={24} className="text-[#737C8C] mb-2" />
                    <p className="text-[16px] font-semibold text-[#0B1F44]">Appointments paused</p>
                    <p className="text-[13.5px] text-[#526071] mt-1 max-w-[280px]">
                      This physician is not currently accepting new online bookings.
                    </p>
                  </div>
                ) : (
                  <MiniCalendar
                    year={year}
                    monthIndex={monthIndex}
                    selectedDate={effectiveDate}
                    availableDates={availableDates}
                    todayDate={todayIso}
                    loading={slotsLoading}
                    onSelectDate={setSelectedDate}
                    onChangeMonth={(y, m) => {
                      setYear(y);
                      setMonthIndex(m);
                    }}
                  />
                )}
              </div>

              {/* Column 3: Available Day Switcher + Tactile Time Slots */}
              <div className="p-6 sm:p-8 flex flex-col bg-[#FAFBFD]">
                <div className="flex items-center justify-between gap-2 mb-3.5">
                  <p className="text-[15px] font-semibold text-[#0B1F44]">
                    {formatReadableDay(effectiveDate)}
                  </p>
                  <div className="flex items-center bg-[#ECEFF4] p-0.5 rounded-full text-[11.5px] font-medium">
                    <button
                      type="button"
                      onClick={() => setHour12(true)}
                      className={cn(
                        'px-2.5 py-0.5 rounded-full cursor-pointer transition-colors',
                        hour12 ? 'bg-[#FFFFFF] text-[#0B1F44] shadow-card' : 'text-[#737C8C]',
                      )}
                    >
                      12h
                    </button>
                    <button
                      type="button"
                      onClick={() => setHour12(false)}
                      className={cn(
                        'px-2.5 py-0.5 rounded-full cursor-pointer transition-colors',
                        !hour12 ? 'bg-[#FFFFFF] text-[#0B1F44] shadow-card' : 'text-[#737C8C]',
                      )}
                    >
                      24h
                    </button>
                  </div>
                </div>

                {quickDays.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3">
                    {quickDays.map((iso) => {
                      const active = iso === effectiveDate;
                      const dayNum = iso.slice(8, 10);
                      return (
                        <button
                          key={iso}
                          type="button"
                          onClick={() => setSelectedDate(iso)}
                          className={cn(
                            'px-2.5 py-1.5 rounded-[9px] text-[12px] font-medium shrink-0 cursor-pointer transition-colors tabular-nums',
                            active
                              ? 'bg-[#0B1F44] text-white'
                              : 'bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] text-[#526071] hover:border-[#0B1F44] hover:text-[#0B1F44]',
                          )}
                        >
                          {dayNum}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {slotsLoading ? (
                    Array.from({ length: 6 }).map((_, i) => (
                      <Skeleton key={i} className="h-10 w-full" />
                    ))
                  ) : daySlots.length === 0 ? (
                    <p className="text-[13.5px] text-[#737C8C] py-10 text-center">
                      No open times on this date. Pick a highlighted day on the calendar.
                    </p>
                  ) : (
                    daySlots.map((slot) => (
                      <button
                        key={slot.startUtc}
                        type="button"
                        disabled={holdMutation.isPending}
                        onClick={() => handleSelectSlot(slot)}
                        className="group w-full h-10 px-3.5 rounded-[11px] border border-[rgba(11,31,68,0.12)] bg-[#FFFFFF] hover:border-[#2563EB] hover:bg-[#EFF6FF]/60 text-[13.5px] font-medium tabular-nums text-[#0B1F44] flex items-center justify-between transition-all cursor-pointer disabled:opacity-60"
                      >
                        <span>{formatUtcTimeInTz(slot.startUtc, timeZone, hour12)}</span>
                        <span className="text-[12px] text-[#737C8C] group-hover:text-[#2563EB] transition-colors">
                          Select
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Physician Bio & Patient Reviews */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#FFFFFF] rounded-[20px] border border-[rgba(11,31,68,0.08)] p-6 sm:p-8 space-y-4">
          <h2 className="text-[18px] font-semibold text-[#0B1F44] tracking-[-0.015em]">
            About {doctor.name}
          </h2>
          <p className="text-[14.5px] text-[#526071] leading-7">{doctor.about}</p>
          <div className="pt-4 border-t border-[rgba(11,31,68,0.07)] space-y-2.5 text-[13.5px] text-[#526071]">
            <p>
              <span className="text-[#737C8C]">Experience: </span>
              <span className="font-medium text-[#0B1F44] tabular-nums">
                {doctor.experienceYears} years
              </span>
            </p>
            <p>
              <span className="text-[#737C8C]">Languages: </span>
              <span className="font-medium text-[#0B1F44]">{doctor.languages.join(', ')}</span>
            </p>
            <p>
              <span className="text-[#737C8C]">Clinic timezone: </span>
              <span className="font-medium text-[#0B1F44]">{doctor.timeZone}</span>
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#FFFFFF] rounded-[20px] border border-[rgba(11,31,68,0.08)] p-6 sm:p-8">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-[18px] font-semibold text-[#0B1F44] tracking-[-0.015em]">
                Patient reviews
              </h2>
              <p className="text-[13px] text-[#737C8C] mt-0.5">
                Submitted after completed visits
              </p>
            </div>
            {doctor.ratingCount > 0 && (
              <div className="text-right">
                <p className="text-[26px] font-semibold text-[#0B1F44] tabular-nums leading-none">
                  {doctor.ratingAvg.toFixed(1)}
                </p>
                <p className="text-[12px] text-[#737C8C] mt-1 tabular-nums">
                  {doctor.ratingCount} {doctor.ratingCount === 1 ? 'review' : 'reviews'}
                </p>
              </div>
            )}
          </div>

          {(reviewsData?.items.length ?? 0) === 0 ? (
            <p className="text-[14px] text-[#737C8C] py-6">
              No verified patient reviews published yet for this physician.
            </p>
          ) : (
            <div className="space-y-3">
              {reviewsData!.items.map((rev) => (
                <div
                  key={rev._id}
                  className="p-4 rounded-[14px] bg-[#F7F8FA] border border-[rgba(11,31,68,0.06)]"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[14px] font-semibold text-[#0B1F44]">
                      {rev.patientName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#2563EB] tabular-nums">
                      <Icon name="ph:star-fill" size={14} />
                      {rev.rating}.0
                    </span>
                  </div>
                  <p className="text-[14px] text-[#526071] leading-6">{rev.comment}</p>
                  <p className="text-[12px] text-[#737C8C] mt-2 tabular-nums">
                    {formatUtcDateInTz(rev.createdAt, timeZone)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      </div>
    </div>
  );
}
