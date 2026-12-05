import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable } from '@/components/data/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ModalDialog } from '@/components/ui/Dialog';
import { FieldLabel, Textarea } from '@/components/ui/Input';
import { api, getApiErrorMessage } from '@/lib/api';
import { detectUserTimeZone, formatUtcDateInTz, formatUtcTimeInTz } from '@/lib/time';
import { formatCurrency } from '@/lib/utils';
import type { Appointment } from '@/types/api';

export function AdminAppointmentsPage() {
  const queryClient = useQueryClient();
  const tz = detectUserTimeZone();
  const [statusFilter, setStatusFilter] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [reason, setReason] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-appointments', statusFilter],
    queryFn: async () => {
      const res = await api.get('/bookings/admin', {
        params: { status: statusFilter || undefined, limit: 50 },
      });
      return res.data.data.items as Appointment[];
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      await api.post(`/bookings/${cancelTarget!._id}/cancel`, { reason });
    },
    onSuccess: () => {
      toast.success('Appointment cancelled by admin and logged');
      setCancelTarget(null);
      setReason('');
      void queryClient.invalidateQueries({ queryKey: ['admin-appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Cancel failed')),
  });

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
      accessorKey: 'doctorSnapshot.name',
      header: 'Physician',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-[#0F172A]">{row.original.doctorSnapshot.name}</p>
          <p className="text-[12px] text-[#64748B]">{row.original.doctorSnapshot.speciality}</p>
        </div>
      ),
    },
    {
      accessorKey: 'startUtc',
      header: 'Date & time',
      cell: ({ row }) => (
        <div className="font-mono text-[12px] tabular-nums">
          <p>{formatUtcDateInTz(row.original.startUtc, tz)}</p>
          <p className="text-[#64748B]">{formatUtcTimeInTz(row.original.startUtc, tz, true)}</p>
        </div>
      ),
    },
    {
      accessorKey: 'amount',
      header: 'Fee',
      cell: ({ row }) => (
        <span className="font-mono text-[13px] tabular-nums">
          {formatCurrency(row.original.amount, row.original.currency)}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <Badge
          tone={
            row.original.status === 'ACCEPTED' || row.original.status === 'COMPLETED'
              ? 'open'
              : row.original.status === 'PENDING'
                ? 'pending'
                : 'danger'
          }
          dot
        >
          {row.original.status}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) =>
        ['PENDING', 'ACCEPTED'].includes(row.original.status) ? (
          <Button
            variant="danger-outline"
            size="sm"
            onClick={() => setCancelTarget(row.original)}
          >
            Cancel
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
            All appointments
          </h1>
          <p className="text-[14px] text-[#475569] mt-1">
            Platform-wide scheduling ledger across all clinics and physicians.
          </p>
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 px-3 rounded-[8px] border border-[rgba(15,23,42,0.16)] bg-[#FFFFFF] text-[13px]"
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="ACCEPTED">Accepted</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="NO_SHOW">No-show</option>
        </select>
      </div>

      <DataTable
        caption="Platform-wide appointments"
        columns={columns}
        data={data ?? []}
        loading={isLoading}
      />

      <ModalDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Administrative cancellation"
        description="Provide an audit reason for cancelling this appointment."
      >
        <div className="space-y-4">
          <div>
            <FieldLabel htmlFor="admin-cancel-reason" required>
              Audit reason
            </FieldLabel>
            <Textarea
              id="admin-cancel-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Clinic room maintenance or duplicate booking"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCancelTarget(null)}>
              Close
            </Button>
            <Button
              variant="danger"
              disabled={reason.trim().length < 3 || cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
            >
              Confirm cancellation
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
