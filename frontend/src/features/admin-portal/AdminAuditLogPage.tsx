import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { useState } from 'react';
import { DataTable } from '@/components/data/DataTable';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/lib/api';
import { detectUserTimeZone, formatUtcDateInTz, formatUtcTimeInTz } from '@/lib/time';
import type { AuditEvent } from '@/types/api';

export function AdminAuditLogPage() {
  const tz = detectUserTimeZone();
  const [action, setAction] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-audit-logs', action],
    queryFn: async () => {
      const res = await api.get('/admin/audit-logs', {
        params: { action: action || undefined, limit: 50 },
      });
      return res.data.data.items as AuditEvent[];
    },
  });

  const columns: ColumnDef<AuditEvent, unknown>[] = [
    {
      accessorKey: 'createdAt',
      header: 'Timestamp',
      cell: ({ row }) => (
        <span className="font-mono text-[12px] text-[#475569] tabular-nums whitespace-nowrap">
          {formatUtcDateInTz(row.original.createdAt, tz)}{' '}
          {formatUtcTimeInTz(row.original.createdAt, tz, false)}
        </span>
      ),
    },
    {
      accessorKey: 'appointmentUid',
      header: 'Booking',
      cell: ({ row }) => (
        <span className="font-mono text-[12px] font-medium text-[#0F172A]">
          {row.original.appointmentUid}
        </span>
      ),
    },
    {
      accessorKey: 'action',
      header: 'Event',
      cell: ({ row }) => (
        <Badge
          tone={
            row.original.action === 'CANCELLED' || row.original.action === 'NO_SHOW'
              ? 'danger'
              : row.original.action === 'PAYMENT_CONFIRMED' || row.original.action === 'COMPLETED'
                ? 'open'
                : 'navy'
          }
        >
          {row.original.action}
        </Badge>
      ),
    },
    {
      accessorKey: 'actorRole',
      header: 'Actor role',
      cell: ({ row }) => (
        <span className="font-mono text-[12px] text-[#475569]">{row.original.actorRole}</span>
      ),
    },
    {
      accessorKey: 'reason',
      header: 'Note / reason',
      cell: ({ row }) => (
        <span className="text-[13px] text-[#475569]">{row.original.reason || '—'}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
            Compliance audit log
          </h1>
          <p className="text-[14px] text-[#475569] mt-1">
            Append-only history of booking creations, reschedules, payments, and cancellations.
          </p>
        </div>

        <select
          aria-label="Filter by event action"
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="h-9 px-3 rounded-[8px] border border-[rgba(15,23,42,0.16)] bg-[#FFFFFF] text-[13px]"
        >
          <option value="">All events</option>
          <option value="CREATED">Created</option>
          <option value="RESCHEDULED">Rescheduled</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="COMPLETED">Completed</option>
          <option value="NO_SHOW">No-show</option>
          <option value="PAYMENT_CONFIRMED">Payment confirmed</option>
        </select>
      </div>

      <DataTable
        caption="Platform appointment audit events"
        columns={columns}
        data={data ?? []}
        loading={isLoading}
      />
    </div>
  );
}
