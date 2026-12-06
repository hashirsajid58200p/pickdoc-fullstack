import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { DataTable } from '@/components/data/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ModalDialog } from '@/components/ui/Dialog';
import { Icon } from '@/components/ui/Icon';
import { FieldLabel, Textarea } from '@/components/ui/Input';
import { SegmentedTabs } from '@/components/ui/Tabs';
import { PatientRecordsDrawer } from '@/features/clinical/PatientRecordsDrawer';
import { PrescriptionComposerDialog } from '@/features/clinical/PrescriptionComposerDialog';
import { PrescriptionViewerDialog } from '@/features/clinical/PrescriptionViewerDialog';
import { api, getApiErrorMessage } from '@/lib/api';
import { downloadAuthenticatedFile } from '@/lib/downloads';
import { detectUserTimeZone, formatUtcDateInTz, formatUtcTimeInTz } from '@/lib/time';
import { formatCurrency } from '@/lib/utils';
import type { Appointment, BookingStatus, Prescription } from '@/types/api';

function toneForStatus(status: BookingStatus) {
  if (status === 'ACCEPTED' || status === 'COMPLETED') return 'open' as const;
  if (status === 'PENDING') return 'pending' as const;
  return 'danger' as const;
}

export function DoctorAppointmentsPage() {
  const queryClient = useQueryClient();
  const tz = detectUserTimeZone();
  const [tab, setTab] = useState<'upcoming' | 'past' | 'cancelled' | 'all'>('upcoming');
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const [rxComposerTarget, setRxComposerTarget] = useState<Appointment | null>(null);
  const [viewerRx, setViewerRx] = useState<Prescription | null>(null);
  const [recordsTarget, setRecordsTarget] = useState<Appointment | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['doctor-appointments', tab],
    queryFn: async () => {
      const res = await api.get('/bookings/doctor', { params: { tab, limit: 50 } });
      return res.data.data.items as Appointment[];
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (params: {
      id: string;
      status: 'ACCEPTED' | 'REJECTED' | 'COMPLETED' | 'NO_SHOW';
      reason?: string;
    }) => {
      await api.post(`/bookings/doctor/${params.id}/status`, {
        status: params.status,
        reason: params.reason,
      });
    },
    onSuccess: () => {
      toast.success('Appointment status updated');
      void queryClient.invalidateQueries({ queryKey: ['doctor-appointments'] });
      void queryClient.invalidateQueries({ queryKey: ['doctor-analytics'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Status update failed')),
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      await api.post(`/bookings/${cancelTarget!._id}/cancel`, { reason: cancelReason });
    },
    onSuccess: () => {
      toast.success('Appointment cancelled and slot released');
      setCancelTarget(null);
      setCancelReason('');
      void queryClient.invalidateQueries({ queryKey: ['doctor-appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Cancel failed')),
  });

  const handleOpenRx = async (appt: Appointment) => {
    try {
      const res = await api.get(`/prescriptions/appointment/${appt._id}`);
      setViewerRx(res.data.data as Prescription);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to load prescription'));
    }
  };

  const handleDownloadIcs = async (appt: Appointment) => {
    try {
      await downloadAuthenticatedFile(`/bookings/${appt._id}/ics`, `Pickdoc-${appt.uid}.ics`);
      toast.success('Calendar invite (.ics) downloaded');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to download calendar invite'));
    }
  };

  const columns: ColumnDef<Appointment, unknown>[] = [
    {
      accessorKey: 'uid',
      header: 'Code',
      cell: ({ row }) => (
        <span className="font-mono text-[12px] text-[#475569]">{row.original.uid}</span>
      ),
    },
    {
      accessorKey: 'patientSnapshot.name',
      header: 'Patient',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-[#0F172A]">{row.original.patientSnapshot.name}</p>
          <p className="text-[12px] text-[#64748B]">{row.original.patientSnapshot.email}</p>
        </div>
      ),
    },
    {
      accessorKey: 'consultationSnapshot.title',
      header: 'Visit type',
      cell: ({ row }) => (
        <div>
          <p className="text-[#0F172A]">{row.original.consultationSnapshot.title}</p>
          <p className="font-mono text-[12px] text-[#64748B] tabular-nums">
            {row.original.consultationSnapshot.durationMinutes} min ·{' '}
            {row.original.visitMode === 'ONLINE' ? 'Online' : 'In-clinic'}
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'startUtc',
      header: 'Scheduled time',
      cell: ({ row }) => (
        <div className="font-mono text-[12px] tabular-nums">
          <p className="text-[#0F172A]">{formatUtcDateInTz(row.original.startUtc, tz)}</p>
          <p className="text-[#64748B]">{formatUtcTimeInTz(row.original.startUtc, tz, true)}</p>
        </div>
      ),
    },
    {
      accessorKey: 'amount',
      header: 'Fee',
      cell: ({ row }) => (
        <div className="font-mono text-[13px] tabular-nums">
          <p>{formatCurrency(row.original.amount, row.original.currency)}</p>
          <p className="text-[11px] text-[#64748B]">
            {row.original.paymentStatus.replace(/_/g, ' ')}
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <Badge tone={toneForStatus(row.original.status)} dot>
          {row.original.status}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => {
        const appt = row.original;
        const canWriteRx = appt.status === 'ACCEPTED' || appt.status === 'COMPLETED';
        const isUpcoming = ['PENDING', 'ACCEPTED'].includes(appt.status);

        return (
          <div className="flex flex-wrap items-center gap-1.5">
            {appt.status === 'PENDING' && (
              <>
                <Button
                  size="sm"
                  onClick={() => statusMutation.mutate({ id: appt._id, status: 'ACCEPTED' })}
                >
                  Accept
                </Button>
                <Button
                  variant="danger-outline"
                  size="sm"
                  onClick={() =>
                    statusMutation.mutate({
                      id: appt._id,
                      status: 'REJECTED',
                      reason: 'Schedule conflict',
                    })
                  }
                >
                  Decline
                </Button>
              </>
            )}
            {appt.status === 'ACCEPTED' && (
              <>
                {appt.visitMode === 'ONLINE' && (
                  <Link
                    to={`/consultations/${appt._id}/room`}
                    className="h-8 px-2.5 rounded-[8px] bg-[#0B1F44] hover:bg-[#07152E] text-white text-[12px] font-medium inline-flex items-center gap-1 transition-colors"
                  >
                    <Icon name="ph:video-camera" size={14} />
                    Video
                  </Link>
                )}
                <Button
                  size="sm"
                  onClick={() => statusMutation.mutate({ id: appt._id, status: 'COMPLETED' })}
                >
                  Complete
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => statusMutation.mutate({ id: appt._id, status: 'NO_SHOW' })}
                >
                  No-show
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
            {canWriteRx &&
              (appt.prescriptionId ? (
                <Button variant="secondary" size="sm" onClick={() => handleOpenRx(appt)}>
                  <Icon name="ph:file-pdf" size={14} />
                  View Rx
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setRxComposerTarget(appt)}
                >
                  <Icon name="ph:prescription" size={14} />
                  Write Rx
                </Button>
              ))}
            <Button variant="ghost" size="sm" onClick={() => setRecordsTarget(appt)}>
              <Icon name="ph:clipboard-text" size={14} />
              Records
            </Button>
            {isUpcoming && (
              <Button variant="ghost" size="sm" onClick={() => handleDownloadIcs(appt)}>
                <Icon name="ph:calendar-plus" size={14} />
                .ics
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
            Appointments
          </h1>
          <p className="text-[14px] text-[#475569] mt-1">
            Confirm visits, launch video rooms, issue prescriptions, and inspect patient records.
          </p>
        </div>
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'past', label: 'Past' },
            { value: 'cancelled', label: 'Cancelled' },
            { value: 'all', label: 'All' },
          ]}
        />
      </div>

      <DataTable
        caption="Doctor appointment ledger"
        columns={columns}
        data={data ?? []}
        loading={isLoading}
        emptyMessage="No appointments in this category"
      />

      <ModalDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Cancel patient appointment"
        description="Cancelling frees the slot immediately and logs the reason in the audit trail."
      >
        <div className="space-y-4">
          <div>
            <FieldLabel htmlFor="doc-cancel-reason" required>
              Reason for cancellation
            </FieldLabel>
            <Textarea
              id="doc-cancel-reason"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Explain why this visit needs to be cancelled"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCancelTarget(null)}>
              Close
            </Button>
            <Button
              variant="danger"
              disabled={cancelReason.trim().length < 3 || cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
            >
              Confirm cancellation
            </Button>
          </div>
        </div>
      </ModalDialog>

      <PrescriptionComposerDialog
        appointment={rxComposerTarget}
        open={Boolean(rxComposerTarget)}
        onOpenChange={(open) => !open && setRxComposerTarget(null)}
        onCreated={(rx) => setViewerRx(rx)}
      />

      <PrescriptionViewerDialog
        prescription={viewerRx}
        open={Boolean(viewerRx)}
        onOpenChange={(open) => !open && setViewerRx(null)}
      />

      <PatientRecordsDrawer
        patientId={recordsTarget?.patientId ?? null}
        patientName={recordsTarget?.patientSnapshot.name}
        appointmentId={recordsTarget?._id ?? null}
        open={Boolean(recordsTarget)}
        onOpenChange={(open) => !open && setRecordsTarget(null)}
      />
    </div>
  );
}
