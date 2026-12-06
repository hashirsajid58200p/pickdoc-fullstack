import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Card, Skeleton } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { FieldLabel, Input, Textarea } from '@/components/ui/Input';
import { SegmentedTabs } from '@/components/ui/Tabs';
import { PrescriptionViewerDialog } from '@/features/clinical/PrescriptionViewerDialog';
import { api, getApiErrorMessage } from '@/lib/api';
import { downloadAuthenticatedFile, openAuthenticatedFile } from '@/lib/downloads';
import type {
  Appointment,
  MedicalRecord,
  MedicalRecordCategory,
  Prescription,
} from '@/types/api';

const CATEGORY_LABELS: Record<MedicalRecordCategory, string> = {
  LAB_REPORT: 'Lab report',
  IMAGING: 'Imaging',
  REFERRAL: 'Referral',
  CLINICAL_NOTE: 'Clinical note',
  DISCHARGE_SUMMARY: 'Discharge summary',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function PatientRecordsPage() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<'prescriptions' | 'records'>('prescriptions');
  const [viewerRx, setViewerRx] = useState<Prescription | null>(null);

  const [filterCategory, setFilterCategory] = useState<string>('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MedicalRecordCategory>('LAB_REPORT');
  const [appointmentId, setAppointmentId] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const { data: prescriptions, isLoading: rxLoading } = useQuery({
    queryKey: ['my-prescriptions'],
    queryFn: async () => {
      const res = await api.get('/prescriptions/my');
      return res.data.data as Prescription[];
    },
  });

  const { data: records, isLoading: recLoading } = useQuery({
    queryKey: ['my-records', filterCategory],
    queryFn: async () => {
      const res = await api.get('/records/my', {
        params: filterCategory ? { category: filterCategory } : undefined,
      });
      return res.data.data as MedicalRecord[];
    },
  });

  const { data: appointments } = useQuery({
    queryKey: ['my-appointments-for-records'],
    queryFn: async () => {
      const res = await api.get('/bookings/my', { params: { tab: 'all', limit: 30 } });
      return res.data.data.items as Appointment[];
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Choose a file first');
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', title.trim());
      fd.append('category', category);
      fd.append('notes', notes.trim());
      if (appointmentId) fd.append('appointmentId', appointmentId);
      await api.post('/records', fd);
    },
    onSuccess: () => {
      toast.success('Medical document uploaded');
      setTitle('');
      setNotes('');
      setAppointmentId('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      void queryClient.invalidateQueries({ queryKey: ['my-records'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Upload failed')),
  });

  const deleteMutation = useMutation({
    mutationFn: async (recordId: string) => {
      await api.delete(`/records/${recordId}`);
    },
    onSuccess: () => {
      toast.success('Document removed');
      void queryClient.invalidateQueries({ queryKey: ['my-records'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Unable to delete document')),
  });

  const handleDownloadRx = async (rx: Prescription) => {
    try {
      await downloadAuthenticatedFile(`/prescriptions/${rx._id}/pdf`, `Pickdoc-${rx.rxCode}.pdf`);
      toast.success('Prescription PDF downloaded');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to download PDF'));
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[13px] text-[#64748B] mb-1">
            <Link to="/appointments" className="hover:text-[#0B1F44]">
              My appointments
            </Link>
            <span>/</span>
            <span className="text-[#0A1931]">Records & prescriptions</span>
          </div>
          <h1 className="text-[28px] font-medium text-[#0A1931] tracking-[-0.02em]">
            Clinical records & prescriptions
          </h1>
          <p className="text-[14px] text-[#475569] mt-1">
            Download physician-issued prescriptions and manage lab reports shared with your care team.
          </p>
        </div>

        <SegmentedTabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'prescriptions', label: 'Prescriptions' },
            { value: 'records', label: 'Lab reports & records' },
          ]}
        />
      </div>

      {tab === 'prescriptions' ? (
        rxLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 2 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full rounded-[12px]" />
            ))}
          </div>
        ) : !prescriptions || prescriptions.length === 0 ? (
          <Card className="p-12 text-center space-y-3">
            <Icon name="ph:prescription" size={24} className="text-[#64748B] mx-auto" />
            <p className="text-[16px] font-medium text-[#0A1931]">No prescriptions yet</p>
            <p className="text-[14px] text-[#475569]">
              Digital prescriptions issued after consultations appear here for PDF download.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {prescriptions.map((rx) => (
              <Card key={rx._id} className="p-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[12px] font-medium text-[#0B1F44] bg-[#E8F0FC] px-2 py-0.5 rounded-[6px]">
                        {rx.rxCode}
                      </span>
                      <span className="font-mono text-[12px] text-[#64748B]">
                        Visit {rx.appointmentUid}
                      </span>
                      <Badge tone="navy">{rx.medications.length} medications</Badge>
                    </div>
                    <h2 className="text-[17px] font-medium text-[#0A1931]">{rx.diagnosis}</h2>
                    <p className="text-[13px] text-[#475569]">
                      {rx.doctorSnapshot.name} · {rx.doctorSnapshot.speciality} · Issued{' '}
                      {new Date(rx.issuedAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        timeZone: 'UTC',
                      })}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button variant="secondary" size="sm" onClick={() => setViewerRx(rx)}>
                      <Icon name="ph:eye" size={14} />
                      View Rx
                    </Button>
                    <Button size="sm" onClick={() => handleDownloadRx(rx)}>
                      <Icon name="ph:file-pdf" size={14} />
                      Download PDF
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Upload card */}
          <Card className="lg:col-span-5 p-6 space-y-4">
            <div>
              <h2 className="text-[16px] font-medium text-[#0A1931]">Upload clinical document</h2>
              <p className="text-[12px] text-[#64748B] mt-0.5">
                PDF, JPEG, PNG, or WebP up to 5 MB. Access is restricted to you and your treating physicians.
              </p>
            </div>

            <div>
              <FieldLabel htmlFor="pat-rec-title" required>
                Document title
              </FieldLabel>
              <Input
                id="pat-rec-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Complete Blood Count & Lipid Panel"
              />
            </div>

            <div>
              <FieldLabel htmlFor="pat-rec-cat">Category</FieldLabel>
              <select
                id="pat-rec-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as MedicalRecordCategory)}
                className="w-full h-10 px-3 rounded-[8px] border border-[rgba(15,23,42,0.16)] bg-[#FFFFFF] text-[14px] text-[#0F172A]"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {appointments && appointments.length > 0 && (
              <div>
                <FieldLabel htmlFor="pat-rec-appt">Link to visit (optional)</FieldLabel>
                <select
                  id="pat-rec-appt"
                  value={appointmentId}
                  onChange={(e) => setAppointmentId(e.target.value)}
                  className="w-full h-10 px-3 rounded-[8px] border border-[rgba(15,23,42,0.16)] bg-[#FFFFFF] text-[14px] text-[#0F172A]"
                >
                  <option value="">General medical history</option>
                  {appointments.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.uid} · {a.doctorSnapshot.name} ({a.consultationSnapshot.title})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <FieldLabel htmlFor="pat-rec-file" required>
                Document file
              </FieldLabel>
              <input
                ref={fileInputRef}
                id="pat-rec-file"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-[13px] text-[#475569] file:mr-3 file:py-2 file:px-3 file:rounded-[8px] file:border file:border-[rgba(11,31,68,0.14)] file:bg-[#F7F9FC] file:text-[#0A1931] file:text-[12px] file:font-medium cursor-pointer"
              />
            </div>

            <div>
              <FieldLabel htmlFor="pat-rec-notes">Notes (optional)</FieldLabel>
              <Textarea
                id="pat-rec-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Lab facility, test date, or context for your doctor..."
              />
            </div>

            <Button
              className="w-full"
              disabled={!file || title.trim().length < 2 || uploadMutation.isPending}
              onClick={() => uploadMutation.mutate()}
            >
              <Icon name="ph:upload-simple" size={16} />
              {uploadMutation.isPending ? 'Uploading...' : 'Upload document'}
            </Button>
          </Card>

          {/* Records list */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[14px] font-medium text-[#0A1931]">
                Stored documents ({records?.length ?? 0})
              </p>
              <select
                aria-label="Filter by category"
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="h-9 px-3 rounded-[8px] border border-[rgba(15,23,42,0.14)] bg-[#FFFFFF] text-[13px] text-[#0A1931]"
              >
                <option value="">All categories</option>
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {recLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 2 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 w-full rounded-[12px]" />
                ))}
              </div>
            ) : !records || records.length === 0 ? (
              <Card className="p-10 text-center space-y-2">
                <Icon name="ph:file-text" size={24} className="text-[#64748B] mx-auto" />
                <p className="text-[15px] font-medium text-[#0A1931]">No records uploaded</p>
                <p className="text-[13px] text-[#64748B]">
                  Upload lab reports or diagnostic scans to share them securely with your physician.
                </p>
              </Card>
            ) : (
              <div className="space-y-3">
                {records.map((rec) => (
                  <Card key={rec._id} className="p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="navy">{CATEGORY_LABELS[rec.category]}</Badge>
                          <Badge tone="neutral">
                            {rec.mimeType === 'application/pdf' ? 'PDF' : 'IMG'}
                          </Badge>
                          <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                            {formatFileSize(rec.sizeBytes)}
                          </span>
                        </div>
                        <p className="text-[15px] font-medium text-[#0A1931] truncate">
                          {rec.title}
                        </p>
                        {rec.notes && <p className="text-[13px] text-[#475569]">{rec.notes}</p>}
                        <p className="font-mono text-[11px] text-[#64748B]">
                          {rec.originalFilename} ·{' '}
                          {new Date(rec.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={async () => {
                            try {
                              await openAuthenticatedFile(
                                `/records/${rec._id}/file`,
                                rec.originalFilename,
                              );
                            } catch (err) {
                              toast.error(getApiErrorMessage(err, 'Unable to preview document'));
                            }
                          }}
                        >
                          <Icon name="ph:eye" size={14} />
                          Preview
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={async () => {
                            try {
                              await downloadAuthenticatedFile(
                                `/records/${rec._id}/file?download=1`,
                                rec.originalFilename,
                              );
                            } catch (err) {
                              toast.error(getApiErrorMessage(err, 'Unable to download document'));
                            }
                          }}
                        >
                          <Icon name="ph:download-simple" size={14} />
                          Download
                        </Button>
                        <Button
                          variant="danger-outline"
                          size="sm"
                          aria-label={`Delete ${rec.title}`}
                          disabled={deleteMutation.isPending}
                          onClick={() => deleteMutation.mutate(rec._id)}
                        >
                          <Icon name="ph:trash" size={14} />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <PrescriptionViewerDialog
        prescription={viewerRx}
        open={Boolean(viewerRx)}
        onOpenChange={(open) => !open && setViewerRx(null)}
      />
    </div>
  );
}
