import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { MiniCalendar } from '@/components/kibo/MiniCalendar';
import { Badge, Card, Skeleton } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ModalDialog } from '@/components/ui/Dialog';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { FieldLabel, Textarea } from '@/components/ui/Input';
import { SegmentedTabs } from '@/components/ui/Tabs';
import { PrescriptionViewerDialog } from '@/features/clinical/PrescriptionViewerDialog';
import { api, getApiErrorMessage } from '@/lib/api';
import { downloadAuthenticatedFile } from '@/lib/downloads';
import {
  detectUserTimeZone,
  formatUtcDateInTz,
  formatUtcTimeInTz,
  getMonthRangeIso,
} from '@/lib/time';
import { cn, formatCurrency } from '@/lib/utils';
import type {
  Appointment,
  AuditEvent,
  BookingStatus,
  GeneratedSlot,
  Prescription,
} from '@/types/api';

function statusBadgeTone(status: BookingStatus) {
  switch (status) {
    case 'ACCEPTED':
    case 'COMPLETED':
      return 'open' as const;
    case 'PENDING':
      return 'pending' as const;
    case 'CANCELLED':
    case 'REJECTED':
    case 'NO_SHOW':
      return 'danger' as const;
  }
}

export function PatientAppointmentsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming');
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const now = new Date();
  const [resYear, setResYear] = useState(now.getFullYear());
  const [resMonth, setResMonth] = useState(now.getMonth());
  const [resDate, setResDate] = useState<string | null>(null);
  const [resSlotUtc, setResSlotUtc] = useState<string | null>(null);
  const [resReason, setResReason] = useState('');

  const [auditTarget, setAuditTarget] = useState<Appointment | null>(null);
  const [reviewTarget, setReviewTarget] = useState<Appointment | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [viewerRx, setViewerRx] = useState<Prescription | null>(null);

  const userTz = detectUserTimeZone();

  const { data, isLoading } = useQuery({
    queryKey: ['my-appointments', tab],
    queryFn: async () => {
      const res = await api.get('/bookings/my', { params: { tab, limit: 30 } });
      return res.data.data as { items: Appointment[]; pagination: { total: number } };
    },
  });

  const { fromDate, toDate } = getMonthRangeIso(resYear, resMonth);
  const { data: resSlotsData } = useQuery({
    queryKey: ['reschedule-slots', rescheduleTarget?._id, fromDate, toDate],
    enabled: Boolean(rescheduleTarget),
    queryFn: async () => {
      const res = await api.get('/slots', {
        params: {
          doctorId: rescheduleTarget!.doctorId,
          consultationTypeId: rescheduleTarget!.consultationTypeId,
          fromDate,
          toDate,
          timeZone: userTz,
          excludeAppointmentId: rescheduleTarget!._id,
        },
      });
      return res.data.data.slots as Record<string, GeneratedSlot[]>;
    },
  });

  const resAvailableDates = useMemo(() => {
    const map = resSlotsData ?? {};
    return new Set(Object.keys(map).filter((k) => (map[k]?.length ?? 0) > 0));
  }, [resSlotsData]);

  const { data: auditEvents } = useQuery({
    queryKey: ['booking-audit', auditTarget?._id],
    enabled: Boolean(auditTarget),
    queryFn: async () => {
      const res = await api.get(`/bookings/${auditTarget!._id}/audit`);
      return res.data.data as AuditEvent[];
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      await api.post(`/bookings/${cancelTarget!._id}/cancel`, { reason: cancelReason });
    },
    onSuccess: () => {
      toast.success('Appointment cancelled and slot released');
      setCancelTarget(null);
      setCancelReason('');
      void queryClient.invalidateQueries({ queryKey: ['my-appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Cancel failed')),
  });

  const rescheduleMutation = useMutation({
    mutationFn: async () => {
      await api.post(`/bookings/${rescheduleTarget!._id}/reschedule`, {
        newStartUtc: resSlotUtc,
        patientTimeZone: userTz,
        reason: resReason || 'Rescheduled by patient',
      });
    },
    onSuccess: () => {
      toast.success('Appointment rescheduled');
      setRescheduleTarget(null);
      setResDate(null);
      setResSlotUtc(null);
      setResReason('');
      void queryClient.invalidateQueries({ queryKey: ['my-appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Reschedule failed')),
  });

  const reviewMutation = useMutation({
    mutationFn: async () => {
      await api.post('/reviews', {
        appointmentId: reviewTarget!._id,
        rating: reviewRating,
        comment: reviewComment,
      });
    },
    onSuccess: () => {
      toast.success('Verified review published');
      setReviewTarget(null);
      setReviewRating(5);
      setReviewComment('');
      void queryClient.invalidateQueries({ queryKey: ['my-appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Could not submit review')),
  });

  const payNowMutation = useMutation({
    mutationFn: async (appointmentId: string) => {
      const res = await api.post('/payments/stripe/checkout', { appointmentId });
      return res.data.data.checkoutUrl as string;
    },
    onSuccess: (url) => {
      window.location.href = url;
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Stripe checkout unavailable')),
  });

  const appointments = data?.items ?? [];
  const todayIso = new Date().toLocaleDateString('en-CA', { timeZone: userTz });
  const activeResDate =
    resDate && resAvailableDates.has(resDate) ? resDate : Array.from(resAvailableDates).sort()[0] ?? null;

  const handleDownloadIcs = async (appt: Appointment) => {
    try {
      await downloadAuthenticatedFile(`/bookings/${appt._id}/ics`, `Pickdoc-${appt.uid}.ics`);
      toast.success('Calendar invite (.ics) downloaded');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to download calendar invite'));
    }
  };

  const handleOpenRx = async (appt: Appointment) => {
    try {
      const res = await api.get(`/prescriptions/appointment/${appt._id}`);
      setViewerRx(res.data.data as Prescription);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to load prescription'));
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
            My appointments
          </h1>
          <p className="text-[14px] text-[#475569] mt-1">
            All times shown in <span className="font-mono text-[#0F172A]">{userTz}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/records"
            className="h-9 px-3.5 rounded-[8px] border border-[rgba(15,23,42,0.14)] bg-[#FFFFFF] hover:bg-[#ECEFF4] text-[13px] font-medium text-[#0F172A] inline-flex items-center gap-1.5 transition-colors"
          >
            <Icon name="ph:clipboard-text" size={16} />
            Records &amp; Rx
          </Link>

          <SegmentedTabs
            value={tab}
            onChange={setTab}
            items={[
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'past', label: 'Past' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-[12px]" />
          ))}
        </div>
      ) : appointments.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <Icon name="ph:calendar-blank" size={24} className="text-[#64748B] mx-auto" />
          <p className="text-[16px] font-medium text-[#0F172A]">No {tab} appointments</p>
          <p className="text-[14px] text-[#475569]">
            Browse available physicians to schedule your next consultation.
          </p>
          <div className="pt-1">
            <Link
              to="/doctors"
              className="h-9 px-4 rounded-[8px] bg-[#102A5C] text-white text-[14px] font-medium inline-flex items-center gap-1.5"
            >
              Find a specialist
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {appointments.map((appt) => (
            <Card key={appt._id} className="p-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <ImagePlaceholder
                    slotId={appt.doctorSnapshot.imageSlotId}
                    src={appt.doctorSnapshot.avatarUrl}
                    compact
                    className="w-14 h-16 rounded-[8px] shrink-0"
                  />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[12px] text-[#64748B]">{appt.uid}</span>
                      <Badge tone={statusBadgeTone(appt.status)} dot>
                        {appt.status}
                      </Badge>
                      <Badge tone={appt.paymentStatus === 'PAID' ? 'open' : 'neutral'}>
                        {appt.paymentStatus.replace(/_/g, ' ')}
                      </Badge>
                      {appt.fromRescheduleId && <Badge tone="navy">Rescheduled</Badge>}
                    </div>

                    <h2 className="text-[16px] font-medium text-[#0F172A]">
                      <Link
                        to={`/doctors/${appt.doctorSnapshot.slug}`}
                        className="hover:text-[#102A5C]"
                      >
                        {appt.doctorSnapshot.name}
                      </Link>{' '}
                      <span className="text-[#64748B] font-normal">
                        · {appt.consultationSnapshot.title}
                      </span>
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#475569]">
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[#0F172A]">
                        <Icon name="ph:calendar-blank" size={14} className="text-[#102A5C]" />
                        {formatUtcDateInTz(appt.startUtc, userTz)} ·{' '}
                        {formatUtcTimeInTz(appt.startUtc, userTz, true)}
                      </span>
                      <span className="font-mono tabular-nums">
                        {appt.consultationSnapshot.durationMinutes} min ·{' '}
                        {formatCurrency(appt.amount, appt.currency)}
                      </span>
                      <span>
                        {appt.visitMode === 'ONLINE' ? 'Online consultation' : 'In-clinic'}
                      </span>
                    </div>

                    {appt.cancellationReason && (
                      <p className="text-[12px] text-[#B91C1C] pt-1">
                        Reason: {appt.cancellationReason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 md:justify-end shrink-0">
                  {tab === 'upcoming' && ['PENDING', 'ACCEPTED'].includes(appt.status) && (
                    <>
                      {appt.visitMode === 'ONLINE' && (
                        <Link
                          to={`/consultations/${appt._id}/room`}
                          className="h-8 px-3 rounded-[8px] bg-[#0B1F44] hover:bg-[#07152E] text-white text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Icon name="ph:video-camera" size={14} />
                          Join video
                        </Link>
                      )}
                      {appt.paymentStatus === 'UNPAID' && (
                        <Button
                          size="sm"
                          disabled={payNowMutation.isPending}
                          onClick={() => payNowMutation.mutate(appt._id)}
                        >
                          Pay {formatCurrency(appt.amount, appt.currency)}
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleDownloadIcs(appt)}
                      >
                        <Icon name="ph:calendar-plus" size={14} />
                        Calendar (.ics)
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setRescheduleTarget(appt)}
                      >
                        Reschedule
                      </Button>
                      <Button
                        variant="danger-outline"
                        size="sm"
                        onClick={() => setCancelTarget(appt)}
                      >
                        Cancel
                      </Button>
                    </>
                  )}

                  {appt.prescriptionId && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleOpenRx(appt)}
                    >
                      <Icon name="ph:file-pdf" size={14} />
                      Rx PDF
                    </Button>
                  )}

                  {appt.status === 'COMPLETED' && !appt.hasReview && (
                    <Button size="sm" onClick={() => setReviewTarget(appt)}>
                      Write review
                    </Button>
                  )}

                  <Button variant="ghost" size="sm" onClick={() => setAuditTarget(appt)}>
                    <Icon name="ph:clock-counter-clockwise" size={14} />
                    History
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Cancel Dialog */}
      <ModalDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Cancel appointment"
        description={
          cancelTarget
            ? `Cancelling ${cancelTarget.uid} with ${cancelTarget.doctorSnapshot.name} will immediately release the time slot.`
            : undefined
        }
      >
        <div className="space-y-4">
          <div>
            <FieldLabel htmlFor="cancel-reason" required>
              Cancellation reason
            </FieldLabel>
            <Textarea
              id="cancel-reason"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Briefly share why you need to cancel"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCancelTarget(null)}>
              Keep appointment
            </Button>
            <Button
              variant="danger"
              disabled={cancelReason.trim().length < 3 || cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
            >
              {cancelMutation.isPending ? 'Cancelling...' : 'Confirm cancellation'}
            </Button>
          </div>
        </div>
      </ModalDialog>

      {/* Reschedule Dialog */}
      <ModalDialog
        open={Boolean(rescheduleTarget)}
        onOpenChange={(open) => !open && setRescheduleTarget(null)}
        title="Reschedule appointment"
        description="Your payment status carries over automatically and your prior slot is released."
        className="max-w-[680px]"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <MiniCalendar
            year={resYear}
            monthIndex={resMonth}
            selectedDate={activeResDate}
            availableDates={resAvailableDates}
            todayDate={todayIso}
            onSelectDate={(d) => {
              setResDate(d);
              setResSlotUtc(null);
            }}
            onChangeMonth={(y, m) => {
              setResYear(y);
              setResMonth(m);
            }}
          />

          <div className="space-y-3">
            <p className="text-[13px] font-medium text-[#0F172A] font-mono tabular-nums">
              {activeResDate ?? 'Pick an available date'}
            </p>
            <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-1">
              {(activeResDate ? resSlotsData?.[activeResDate] ?? [] : []).map((slot) => {
                const picked = resSlotUtc === slot.startUtc;
                return (
                  <button
                    key={slot.startUtc}
                    type="button"
                    onClick={() => setResSlotUtc(slot.startUtc)}
                    className={cn(
                      'w-full h-9 px-3 rounded-[8px] border text-[13px] font-mono tabular-nums text-left cursor-pointer transition-colors',
                      picked
                        ? 'bg-[#102A5C] text-white border-[#102A5C]'
                        : 'bg-[#FFFFFF] text-[#0F172A] border-[rgba(15,23,42,0.14)] hover:bg-[#EBF1FA]',
                    )}
                  >
                    {formatUtcTimeInTz(slot.startUtc, userTz, true)}
                  </button>
                );
              })}
            </div>
            <div>
              <FieldLabel htmlFor="res-reason">Note (optional)</FieldLabel>
              <Textarea
                id="res-reason"
                value={resReason}
                onChange={(e) => setResReason(e.target.value)}
                placeholder="Reason for moving appointment"
                className="min-h-[64px]"
              />
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-[rgba(15,23,42,0.08)]">
          <Button variant="ghost" onClick={() => setRescheduleTarget(null)}>
            Cancel
          </Button>
          <Button
            disabled={!resSlotUtc || rescheduleMutation.isPending}
            onClick={() => rescheduleMutation.mutate()}
          >
            {rescheduleMutation.isPending ? 'Updating...' : 'Confirm new time'}
          </Button>
        </div>
      </ModalDialog>

      {/* Verified Review Dialog */}
      <ModalDialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => !open && setReviewTarget(null)}
        title="Leave verified review"
        description={
          reviewTarget ? `Completed visit with ${reviewTarget.doctorSnapshot.name}` : undefined
        }
      >
        <div className="space-y-4">
          <div>
            <FieldLabel required>Rating</FieldLabel>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  className={cn(
                    'h-9 w-9 rounded-[8px] border inline-flex items-center justify-center cursor-pointer transition-colors',
                    star <= reviewRating
                      ? 'bg-[#EBF1FA] border-[#102A5C] text-[#102A5C]'
                      : 'bg-[#FFFFFF] border-[rgba(15,23,42,0.12)] text-[#94A3B8]',
                  )}
                >
                  <Icon name={star <= reviewRating ? 'ph:star-fill' : 'ph:star'} size={18} />
                </button>
              ))}
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="review-comment" required>
              Feedback
            </FieldLabel>
            <Textarea
              id="review-comment"
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share your experience regarding punctuality, clarity, and care quality."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={reviewComment.trim().length < 5 || reviewMutation.isPending}
              onClick={() => reviewMutation.mutate()}
            >
              {reviewMutation.isPending ? 'Publishing...' : 'Publish review'}
            </Button>
          </div>
        </div>
      </ModalDialog>

      {/* Audit Timeline Dialog */}
      <ModalDialog
        open={Boolean(auditTarget)}
        onOpenChange={(open) => !open && setAuditTarget(null)}
        title={`Booking history · ${auditTarget?.uid ?? ''}`}
        description="Immutable event log for this appointment."
      >
        <div className="space-y-3">
          {(auditEvents ?? []).map((ev) => (
            <div
              key={ev._id}
              className="p-3 rounded-[8px] bg-[#F5F7FA] border border-[rgba(15,23,42,0.07)] flex items-start justify-between gap-3"
            >
              <div>
                <p className="font-mono text-[12px] font-medium text-[#102A5C]">{ev.action}</p>
                {ev.reason && <p className="text-[13px] text-[#475569] mt-0.5">{ev.reason}</p>}
                <p className="text-[11px] text-[#64748B] mt-1">Actor: {ev.actorRole}</p>
              </div>
              <span className="font-mono text-[11px] text-[#64748B] tabular-nums shrink-0">
                {formatUtcDateInTz(ev.createdAt, userTz)}{' '}
                {formatUtcTimeInTz(ev.createdAt, userTz, false)}
              </span>
            </div>
          ))}
        </div>
      </ModalDialog>

      <PrescriptionViewerDialog
        prescription={viewerRx}
        open={Boolean(viewerRx)}
        onOpenChange={(open) => !open && setViewerRx(null)}
      />
    </div>
  );
}
