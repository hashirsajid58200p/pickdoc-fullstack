import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { DataTable } from '@/components/data/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { Switch } from '@/components/ui/Switch';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { Doctor } from '@/types/api';

export function AdminDoctorsPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['admin-doctors'],
    queryFn: async () => {
      const res = await api.get('/doctors', { params: { limit: 50 } });
      return res.data.data.items as Doctor[];
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, acceptingBookings }: { id: string; acceptingBookings: boolean }) => {
      await api.patch(`/doctors/admin/${id}/availability`, { acceptingBookings });
    },
    onSuccess: () => {
      toast.success('Physician booking status updated');
      void queryClient.invalidateQueries({ queryKey: ['admin-doctors'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Update failed')),
  });

  const columns: ColumnDef<Doctor, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Physician',
      cell: ({ row }) => (
        <div>
          <Link
            to={`/doctors/${row.original.slug}`}
            className="font-medium text-[#0F172A] hover:text-[#102A5C]"
          >
            {row.original.name}
          </Link>
          <p className="text-[12px] text-[#64748B]">{row.original.email}</p>
        </div>
      ),
    },
    {
      accessorKey: 'speciality',
      header: 'Speciality',
      cell: ({ row }) => <Badge tone="navy">{row.original.speciality}</Badge>,
    },
    {
      accessorKey: 'clinicAddress.city',
      header: 'City & timezone',
      cell: ({ row }) => (
        <div>
          <p className="text-[#0F172A]">{row.original.clinicAddress.city}</p>
          <p className="font-mono text-[11px] text-[#64748B]">{row.original.timeZone}</p>
        </div>
      ),
    },
    {
      accessorKey: 'minFee',
      header: 'Starting fee',
      cell: ({ row }) => (
        <span className="font-mono text-[13px] tabular-nums">
          {formatCurrency(row.original.minFee ?? 0)}
        </span>
      ),
    },
    {
      accessorKey: 'ratingAvg',
      header: 'Rating',
      cell: ({ row }) => (
        <span className="font-mono text-[13px] tabular-nums">
          {row.original.ratingCount > 0
            ? `${row.original.ratingAvg.toFixed(1)} (${row.original.ratingCount})`
            : '—'}
        </span>
      ),
    },
    {
      accessorKey: 'acceptingBookings',
      header: 'Accepting',
      cell: ({ row }) => (
        <Switch
          checked={row.original.acceptingBookings}
          aria-label={`Toggle ${row.original.name} bookings`}
          onCheckedChange={(checked) =>
            toggleMutation.mutate({ id: row.original._id, acceptingBookings: checked })
          }
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
            Physicians directory
          </h1>
          <p className="text-[14px] text-[#475569] mt-1">
            Manage clinical roster and toggle online booking acceptance.
          </p>
        </div>
        <Link
          to="/admin/doctors/new"
          className="h-9 px-4 rounded-[8px] bg-[#102A5C] hover:bg-[#0B1F44] text-white text-[14px] font-medium inline-flex items-center gap-1.5"
        >
          <Icon name="ph:plus" size={16} />
          Add physician
        </Link>
      </div>

      <DataTable
        caption="Registered clinic physicians"
        columns={columns}
        data={data ?? []}
        loading={isLoading}
      />
    </div>
  );
}
