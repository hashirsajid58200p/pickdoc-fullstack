import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { MiniCalendar } from '@/components/kibo/MiniCalendar';
import { Badge, Card, Skeleton } from '@/components/ui/Badge';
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

function HoldCountdown({
  expiresAt,
  onExpire,
}: {
  expiresAt: string;
  onExpire: () => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000)),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000));
      setSecondsLeft(next);
      if (next === 0) {
        window.clearInterval(id);
        onExpire();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt, onExpire]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#B45309] bg-[#FEF3C7] border border-[#FDE68A] px-2.5 py-1 rounded-[6px] tabular-nums">
      <Icon name="ph:timer" size={14} />
      Slot held · {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
    </span>
  );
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
      toast.error(getApiErrorMessage(err, 'Unable to hold slot'));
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
            `${getApiErrorMessage(stripeErr, 'Stripe not configured')} — visit booked, settle payment from My Appointments`,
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
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-10 space-y-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-[460px] w-full rounded-[16px]" />
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="max-w-[640px] mx-auto px-4 py-20 text-center">
        <h1 className="text-[24px] font-medium text-[#0F172A]">Physician not found</h1>
        <Button className="mt-4" onClick={() => navigate('/doctors')}>
          Return to directory
        </Button>
      </div>
    );
  }

  const upcomingOoo = doctor.outOfOffice?.[0];

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] text-[#64748B]">
        <Link to="/doctors" className="hover:text-[#0F172A]">
          Physicians
        </Link>
        <Icon name="ph:caret-right" size={14} />
        <Link
          to={`/doctors?speciality=${encodeURIComponent(doctor.speciality)}`}
          className="hover:text-[#0F172A]"
        >
          {doctor.speciality}
        </Link>
        <Icon name="ph:caret-right" size={14} />
        <span className="text-[#0F172A]">{doctor.name}</span>
      </nav>

      {/* Out-of-Office Notice + Covering Colleague Redirect (Cal.com OOO pattern) */}
      {upcomingOoo && (
        <div className="p-4 rounded-[12px] bg-[#FEF3C7]/70 border border-[#FDE68A] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Icon name="ph:calendar-x" size={20} className="text-[#B45309] mt-0.5 shrink-0" />
            <div>
              <p className="text-[14px] font-medium text-[#0F172A]">
                Scheduled out of office ·{' '}
                <span className="font-mono text-[13px] tabular-nums">
                  {formatUtcDateInTz(upcomingOoo.startUtc, timeZone)} –{' '}
                  {formatUtcDateInTz(upcomingOoo.endUtc, timeZone)}
                </span>
              </p>
              {upcomingOoo.publicNote && (
                <p className="text-[13px] text-[#475569] mt-0.5">{upcomingOoo.publicNote}</p>
              )}
            </div>
          </div>
          {upcomingOoo.coverDoctorId && (
            <Link
              to={`/doctors/${upcomingOoo.coverDoctorId.slug}`}
              className="h-9 px-3.5 rounded-[8px] bg-[#FFFFFF] border border-[rgba(15,23,42,0.14)] text-[13px] font-medium text-[#102A5C] hover:bg-[#EBF1FA] inline-flex items-center gap-1.5 shrink-0"
            >
              Book with {upcomingOoo.coverDoctorId.name}
              <Icon name="ph:arrow-right" size={14} />
            </Link>
          )}
        </div>
      )}

      {/* Main Cal.com-style Workbench Card (3-col Picker -> 2-col Confirm transition) */}
      <div className="bg-[#FFFFFF] border border-[rgba(15,23,42,0.1)] rounded-[16px] shadow-float overflow-hidden">
        {selectedSlot && hold && activeType ? (
          /* STATE 2: 2-Column Confirmation Card */
          <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] divide-y lg:divide-y-0 lg:divide-x divide-[rgba(15,23,42,0.08)]">
            <div className="p-6 space-y-5 bg-[#F8FAFC]">
              <HoldCountdown
                expiresAt={hold.expiresAt}
                onExpire={() => {
                  toast.warning('Your 5-minute slot hold expired. Select a time again.');
                  setHold(null);
                  setSelectedSlot(null);
                }}
              />

              <div className="flex items-center gap-3">
                <ImagePlaceholder
                  slotId={doctor.imageSlotId}
                  src={doctor.avatarUrl}
                  compact
                  className="w-12 h-14 rounded-[8px] shrink-0"
                />
                <div>
                  <p className="text-[15px] font-medium text-[#0F172A]">{doctor.name}</p>
                  <p className="text-[13px] text-[#475569]">{doctor.speciality}</p>
                </div>
              </div>

              <div>
                <h2 className="text-[18px] font-medium text-[#0F172A]">{activeType.title}</h2>
                <p className="text-[13px] text-[#475569] mt-1">{activeType.description}</p>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-[rgba(15,23,42,0.08)] text-[13px] text-[#0F172A]">
                <div className="flex items-start gap-2.5">
                  <Icon name="ph:calendar-blank" size={16} className="text-[#102A5C] mt-0.5" />
                  <div>
                    <p className="font-medium">
                      {formatUtcDateInTz(selectedSlot.startUtc, timeZone, {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </p>
                    <p className="font-mono text-[13px] text-[#475569] tabular-nums">
                      {formatUtcTimeInTz(selectedSlot.startUtc, timeZone, hour12)} –{' '}
                      {formatUtcTimeInTz(selectedSlot.endUtc, timeZone, hour12)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 text-[#475569]">
                  <Icon name="ph:globe" size={16} className="text-[#64748B]" />
                  <span>{timeZone}</span>
                </div>
                <div className="flex items-center gap-2.5 text-[#475569]">
                  <Icon name="ph:clock" size={16} className="text-[#64748B]" />
                  <span className="font-mono tabular-nums">{activeType.durationMinutes} min</span>
                </div>
                <div className="flex items-center gap-2.5 text-[#0F172A] font-medium">
                  <Icon name="ph:receipt" size={16} className="text-[#64748B]" />
                  <span className="font-mono tabular-nums">
                    {formatCurrency(activeType.price, activeType.currency)}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <h2 className="text-[18px] font-medium text-[#0F172A]">Confirm visit details</h2>
                <p className="text-[13px] text-[#475569] mt-0.5">
                  Booking as <span className="font-medium text-[#0F172A]">{user?.name}</span> (
                  {user?.email})
                </p>
              </div>

              <div>
                <FieldLabel htmlFor="visit-notes">Symptoms or visit notes (optional)</FieldLabel>
                <Textarea
                  id="visit-notes"
                  value={patientNotes}
                  onChange={(e) => setPatientNotes(e.target.value)}
                  maxLength={1000}
                  placeholder="Share symptoms, current medications, or questions to help the physician prepare."
                />
              </div>

              <fieldset>
                <legend className="text-[13px] font-medium text-[#0F172A] mb-2">
                  Payment method
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeType.allowPayAtClinic && (
                    <label
                      className={cn(
                        'p-3.5 rounded-[10px] border cursor-pointer flex items-start gap-3 transition-colors',
                        paymentChoice === 'PAY_AT_CLINIC'
                          ? 'border-[#102A5C] bg-[#EBF1FA]/50'
                          : 'border-[rgba(15,23,42,0.12)] hover:bg-[#F5F7FA]',
                      )}
                    >
                      <input
                        type="radio"
                        name="paymentChoice"
                        value="PAY_AT_CLINIC"
                        checked={paymentChoice === 'PAY_AT_CLINIC'}
                        onChange={() => setPaymentChoice('PAY_AT_CLINIC')}
                        className="mt-1 accent-[#102A5C]"
                      />
                      <div>
                        <p className="text-[14px] font-medium text-[#0F172A]">Pay at clinic desk</p>
                        <p className="text-[12px] text-[#475569]">
                          Confirm slot immediately and settle on arrival
                        </p>
                      </div>
                    </label>
                  )}

                  <label
                    className={cn(
                      'p-3.5 rounded-[10px] border cursor-pointer flex items-start gap-3 transition-colors',
                      paymentChoice === 'STRIPE'
                        ? 'border-[#102A5C] bg-[#EBF1FA]/50'
                        : 'border-[rgba(15,23,42,0.12)] hover:bg-[#F5F7FA]',
                    )}
                  >
                    <input
                      type="radio"
                      name="paymentChoice"
                      value="STRIPE"
                      checked={paymentChoice === 'STRIPE'}
                      onChange={() => setPaymentChoice('STRIPE')}
                      className="mt-1 accent-[#102A5C]"
                    />
                    <div>
                      <p className="text-[14px] font-medium text-[#0F172A]">Pay online (Stripe)</p>
                      <p className="text-[12px] text-[#475569]">
                        Verified checkout session with instant receipt
                      </p>
                    </div>
                  </label>
                </div>
              </fieldset>

              <p className="text-[12px] text-[#64748B]">
                Free rescheduling available up to{' '}
                <span className="font-mono tabular-nums">
                  {activeType.minimumRescheduleNoticeMinutes} minutes
                </span>{' '}
                before your appointment start time.
              </p>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[rgba(15,23,42,0.08)]">
                <Button variant="ghost" onClick={() => void releaseHold()}>
                  Back
                </Button>
                <Button
                  size="lg"
                  disabled={confirmMutation.isPending}
                  onClick={() => confirmMutation.mutate()}
                >
                  {confirmMutation.isPending
                    ? 'Confirming...'
                    : paymentChoice === 'STRIPE'
                      ? `Continue to payment · ${formatCurrency(activeType.price)}`
                      : `Confirm appointment · ${formatCurrency(activeType.price)}`}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          /* STATE 1: 3-Column Cal.com Picker */
          <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr_250px] divide-y lg:divide-y-0 lg:divide-x divide-[rgba(15,23,42,0.08)]">
            {/* Column 1: Physician Profile & Consultation Type Selector */}
            <div className="p-6 space-y-5">
              <div className="flex items-start gap-3.5">
                <ImagePlaceholder
                  slotId={doctor.imageSlotId}
                  src={doctor.avatarUrl}
                  alt={doctor.name}
                  compact
                  className="w-14 h-16 rounded-[10px] shrink-0"
                />
                <div className="min-w-0">
                  <Badge tone={doctor.acceptingBookings ? 'open' : 'neutral'} dot>
                    {doctor.acceptingBookings ? 'Accepting bookings' : 'Paused'}
                  </Badge>
                  <h1 className="text-[18px] font-medium text-[#0F172A] mt-1">{doctor.name}</h1>
                  <p className="text-[13px] text-[#102A5C] font-medium">{doctor.speciality}</p>
                  <p className="text-[12px] text-[#64748B]">{doctor.degree}</p>
                </div>
              </div>

              <div>
                <p className="text-[12px] font-medium text-[#475569] mb-2">Consultation type</p>
                <div className="space-y-2">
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
                          'w-full text-left p-3 rounded-[10px] border transition-colors cursor-pointer',
                          active
                            ? 'bg-[#EBF1FA]/70 border-[#102A5C]'
                            : 'bg-[#FFFFFF] border-[rgba(15,23,42,0.1)] hover:bg-[#F5F7FA]',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-medium text-[#0F172A]">{ct.title}</span>
                          <span className="font-mono text-[13px] font-medium text-[#102A5C] tabular-nums">
                            {formatCurrency(ct.price, ct.currency)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 mt-1 text-[12px] text-[#64748B]">
                          <span className="font-mono tabular-nums">{ct.durationMinutes} min</span>
                          <span>·</span>
                          <span>{ct.visitMode === 'ONLINE' ? 'Online' : 'In-clinic'}</span>
                          {ct.requiresConfirmation && (
                            <>
                              <span>·</span>
                              <span>Requires approval</span>
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeType && (
                <div className="space-y-2 pt-3 border-t border-[rgba(15,23,42,0.08)] text-[13px] text-[#475569]">
                  <div className="flex items-center gap-2">
                    <Icon name="ph:map-pin" size={16} className="text-[#64748B]" />
                    <span>
                      {doctor.clinicAddress.line1}, {doctor.clinicAddress.city}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Icon name="ph:shield-check" size={16} className="text-[#64748B]" />
                    <span>
                      {activeType.minimumBookingNoticeMinutes}m advance notice ·{' '}
                      {activeType.afterBufferMinutes}m charting buffer
                    </span>
                  </div>
                  <TimezoneSelect value={timeZone} onChange={setTimeZone} />
                </div>
              )}
            </div>

            {/* Column 2: Month Grid */}
            <div className="p-6">
              {!doctor.acceptingBookings ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <Icon name="ph:pause-circle" size={24} className="text-[#64748B] mb-2" />
                  <p className="text-[15px] font-medium text-[#0F172A]">
                    Bookings temporarily paused
                  </p>
                  <p className="text-[13px] text-[#475569] mt-1 max-w-[280px]">
                    This physician is not currently accepting new online appointments.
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

            {/* Column 3: Scrollable Time Slots */}
            <div className="p-6 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-4">
                <p className="text-[14px] font-medium text-[#0F172A] font-mono tabular-nums">
                  {effectiveDate ?? 'No open day'}
                </p>
                <div className="flex items-center bg-[#ECEFF4] p-0.5 rounded-[6px] text-[11px] font-mono">
                  <button
                    type="button"
                    onClick={() => setHour12(true)}
                    className={cn(
                      'px-2 py-0.5 rounded-[4px] cursor-pointer',
                      hour12 ? 'bg-[#FFFFFF] text-[#0F172A] shadow-card' : 'text-[#64748B]',
                    )}
                  >
                    12h
                  </button>
                  <button
                    type="button"
                    onClick={() => setHour12(false)}
                    className={cn(
                      'px-2 py-0.5 rounded-[4px] cursor-pointer',
                      !hour12 ? 'bg-[#FFFFFF] text-[#0F172A] shadow-card' : 'text-[#64748B]',
                    )}
                  >
                    24h
                  </button>
                </div>
              </div>

              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                {slotsLoading ? (
                  Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)
                ) : daySlots.length === 0 ? (
                  <p className="text-[13px] text-[#64748B] py-10 text-center">
                    No open slots for this date. Choose a highlighted day on the calendar.
                  </p>
                ) : (
                  daySlots.map((slot) => (
                    <button
                      key={slot.startUtc}
                      type="button"
                      disabled={holdMutation.isPending}
                      onClick={() => handleSelectSlot(slot)}
                      className="w-full h-10 px-3 rounded-[8px] border border-[rgba(15,23,42,0.14)] bg-[#FFFFFF] hover:border-[#102A5C] hover:bg-[#EBF1FA] text-[13px] font-mono tabular-nums text-[#0F172A] flex items-center justify-between transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" />
                        {formatUtcTimeInTz(slot.startUtc, timeZone, hour12)}
                      </span>
                      <span className="text-[11px] font-sans text-[#64748B]">Select</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Physician Bio & Verified Patient Reviews */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 p-6 space-y-4">
          <h2 className="text-[16px] font-medium text-[#0F172A]">About {doctor.name}</h2>
          <p className="text-[14px] text-[#475569] leading-6">{doctor.about}</p>
          <div className="pt-3 border-t border-[rgba(15,23,42,0.08)] space-y-2 text-[13px] text-[#475569]">
            <p>
              <span className="text-[#64748B]">Experience:</span>{' '}
              <span className="font-mono text-[#0F172A] tabular-nums">
                {doctor.experienceYears} years
              </span>
            </p>
            <p>
              <span className="text-[#64748B]">Languages:</span>{' '}
              <span className="text-[#0F172A]">{doctor.languages.join(', ')}</span>
            </p>
            <p>
              <span className="text-[#64748B]">Clinic timezone:</span>{' '}
              <span className="font-mono text-[#0F172A]">{doctor.timeZone}</span>
            </p>
          </div>
        </Card>

        <Card className="lg:col-span-7 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[16px] font-medium text-[#0F172A]">Verified patient reviews</h2>
              <p className="text-[12px] text-[#64748B]">
                Reviews can only be submitted after a completed appointment
              </p>
            </div>
            {doctor.ratingCount > 0 && (
              <div className="text-right">
                <p className="font-mono text-[20px] font-medium text-[#0F172A] tabular-nums leading-none">
                  {doctor.ratingAvg.toFixed(1)}
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  {doctor.ratingCount} {doctor.ratingCount === 1 ? 'review' : 'reviews'}
                </p>
              </div>
            )}
          </div>

          {(reviewsData?.items.length ?? 0) === 0 ? (
            <p className="text-[14px] text-[#64748B] py-6">
              No verified reviews published yet for this physician.
            </p>
          ) : (
            <div className="space-y-4">
              {reviewsData!.items.map((rev) => (
                <div
                  key={rev._id}
                  className="p-4 rounded-[10px] bg-[#F5F7FA] border border-[rgba(15,23,42,0.07)]"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[14px] font-medium text-[#0F172A]">
                      {rev.patientName}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[12px] text-[#102A5C] tabular-nums">
                      <Icon name="ph:star-fill" size={14} />
                      {rev.rating}.0
                    </span>
                  </div>
                  <p className="text-[13px] text-[#475569] leading-5">{rev.comment}</p>
                  <p className="font-mono text-[11px] text-[#64748B] mt-2 tabular-nums">
                    {formatUtcDateInTz(rev.createdAt, timeZone)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
