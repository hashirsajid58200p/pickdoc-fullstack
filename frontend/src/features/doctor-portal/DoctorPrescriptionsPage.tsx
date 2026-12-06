import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable } from '@/components/data/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PrescriptionViewerDialog } from '@/features/clinical/PrescriptionViewerDialog';
import { api, getApiErrorMessage } from '@/lib/api';
import { downloadAuthenticatedFile } from '@/lib/downloads';
import type { Prescription } from '@/types/api';

export function DoctorPrescriptionsPage() {
  const [selectedRx, setSelectedRx] = useState<Prescription | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['doctor-prescriptions'],
    queryFn: async () => {
      const res = await api.get('/prescriptions/doctor');
      return res.data.data as Prescription[];
    },
  });

  const handleDownload = async (rx: Prescription) => {
    try {
      await downloadAuthenticatedFile(`/prescriptions/${rx._id}/pdf`, `Pickdoc-${rx.rxCode}.pdf`);
      toast.success('Prescription PDF downloaded');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to download PDF'));
    }
  };

  const columns: ColumnDef<Prescription, unknown>[] = [
    {
      accessorKey: 'rxCode',
      header: 'Rx code',
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <span className="font-mono text-[12px] font-medium text-[#0B1F44]">
            {row.original.rxCode}
          </span>
          <p className="font-mono text-[11px] text-[#64748B]">{row.original.appointmentUid}</p>
        </div>
      ),
    },
    {
      accessorKey: 'patientSnapshot.name',
      header: 'Patient',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-[#0A1931] whitespace-nowrap">
            {row.original.patientSnapshot.name}
          </p>
          <p className="text-[12px] text-[#64748B]">{row.original.patientSnapshot.email}</p>
        </div>
      ),
    },
    {
      accessorKey: 'diagnosis',
      header: 'Diagnosis',
      cell: ({ row }) => (
        <p className="text-[13px] text-[#0A1931] max-w-[210px] leading-5">
          {row.original.diagnosis}
        </p>
      ),
    },
    {
      id: 'medications',
      header: 'Medications',
      cell: ({ row }) => (
        <Badge tone="navy">{row.original.medications.length} items</Badge>
      ),
    },
    {
      accessorKey: 'issuedAt',
      header: 'Issued',
      cell: ({ row }) => (
        <span className="font-mono text-[12px] text-[#475569] tabular-nums whitespace-nowrap">
          {new Date(row.original.issuedAt).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            timeZone: 'UTC',
          })}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => setSelectedRx(row.original)}>
            <Icon name="ph:eye" size={14} />
            View
          </Button>
          <Button variant="ghost" size="sm" onClick={() => handleDownload(row.original)}>
            <Icon name="ph:file-pdf" size={14} />
            PDF
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-medium text-[#0A1931] tracking-[-0.02em]">
          Issued prescriptions
        </h1>
        <p className="text-[14px] text-[#475569] mt-1">
          Structured digital prescriptions linked to patient visits with instant A4 PDF export.
        </p>
      </div>

      <DataTable
        caption="Issued digital prescriptions"
        columns={columns}
        data={data ?? []}
        loading={isLoading}
        emptyMessage="No prescriptions issued yet — issue one from the Appointments page."
      />

      <PrescriptionViewerDialog
        prescription={selectedRx}
        open={Boolean(selectedRx)}
        onOpenChange={(open) => !open && setSelectedRx(null)}
      />
    </div>
  );
}
