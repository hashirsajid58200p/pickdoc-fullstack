import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ModalDialog } from '@/components/ui/Dialog';
import { Icon } from '@/components/ui/Icon';
import { FieldLabel, Input, Textarea } from '@/components/ui/Input';
import { api, getApiErrorMessage } from '@/lib/api';
import { downloadAuthenticatedFile, openAuthenticatedFile } from '@/lib/downloads';
import type { MedicalRecord, MedicalRecordCategory } from '@/types/api';

interface PatientRecordsDrawerProps {
  patientId: string | null;
  patientName?: string;
  appointmentId?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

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

export function PatientRecordsDrawer({
  patientId,
  patientName,
  appointmentId,
  open,
  onOpenChange,
}: PatientRecordsDrawerProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MedicalRecordCategory>('CLINICAL_NOTE');
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const { data: records, isLoading } = useQuery({
    queryKey: ['patient-records-for-doctor', patientId],
    enabled: open && Boolean(patientId),
    queryFn: async () => {
      const res = await api.get(`/records/patient/${patientId}`);
      return res.data.data as MedicalRecord[];
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile || !patientId) throw new Error('Select a file to upload');
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('title', title.trim());
      fd.append('category', category);
      fd.append('notes', notes.trim());
      fd.append('patientId', patientId);
      if (appointmentId) fd.append('appointmentId', appointmentId);
      await api.post('/records', fd);
    },
    onSuccess: () => {
      toast.success('Clinical document attached to patient records');
      setTitle('');
      setNotes('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      void queryClient.invalidateQueries({ queryKey: ['patient-records-for-doctor', patientId] });
      void queryClient.invalidateQueries({ queryKey: ['my-records'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Document upload failed')),
  });

  const handleOpen = async (rec: MedicalRecord) => {
    try {
      await openAuthenticatedFile(`/records/${rec._id}/file`, rec.originalFilename);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to open document'));
    }
  };

  const handleDownload = async (rec: MedicalRecord) => {
    try {
      await downloadAuthenticatedFile(`/records/${rec._id}/file?download=1`, rec.originalFilename);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to download document'));
    }
  };

  return (
    <ModalDialog
      open={open && Boolean(patientId)}
      onOpenChange={onOpenChange}
      title={patientName ? `Medical records · ${patientName}` : 'Patient medical records'}
      description="Auth-gated clinical records shared between the patient and treating physician."
      className="max-w-[720px]"
    >
      <div className="space-y-5">
        {/* Records list */}
        <div className="space-y-2.5">
          {isLoading ? (
            <p className="text-[13px] text-[#64748B]">Loading records...</p>
          ) : !records || records.length === 0 ? (
            <div className="p-6 rounded-[10px] bg-[#F7F9FC] border border-[rgba(11,31,68,0.08)] text-center text-[13px] text-[#64748B]">
              No medical documents uploaded for this patient yet.
            </div>
          ) : (
            records.map((rec) => (
              <div
                key={rec._id}
                className="p-3.5 rounded-[10px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.1)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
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
                  <p className="text-[14px] font-medium text-[#0A1931] truncate">{rec.title}</p>
                  {rec.notes && <p className="text-[12px] text-[#475569]">{rec.notes}</p>}
                  <p className="font-mono text-[11px] text-[#64748B]">
                    Uploaded by {rec.uploadedByRole.toLowerCase()} ·{' '}
                    {new Date(rec.createdAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="secondary" size="sm" onClick={() => handleOpen(rec)}>
                    <Icon name="ph:eye" size={14} />
                    Preview
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleDownload(rec)}>
                    <Icon name="ph:download-simple" size={14} />
                    Download
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Doctor upload form */}
        <div className="p-4 rounded-[12px] bg-[#F7F9FC] border border-[rgba(11,31,68,0.09)] space-y-3">
          <p className="text-[13px] font-medium text-[#0A1931]">Attach clinical document</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="doc-rec-title" required>
                Document title
              </FieldLabel>
              <Input
                id="doc-rec-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. ECG Summary & Follow-up Note"
              />
            </div>
            <div>
              <FieldLabel htmlFor="doc-rec-category">Category</FieldLabel>
              <select
                id="doc-rec-category"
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
          </div>

          <div>
            <FieldLabel htmlFor="doc-rec-file" required>
              PDF or image file (max 5 MB)
            </FieldLabel>
            <input
              ref={fileInputRef}
              id="doc-rec-file"
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="block w-full text-[13px] text-[#475569] file:mr-3 file:py-1.5 file:px-3 file:rounded-[8px] file:border file:border-[rgba(11,31,68,0.14)] file:bg-[#FFFFFF] file:text-[#0A1931] file:text-[12px] file:font-medium cursor-pointer"
            />
          </div>

          <div>
            <FieldLabel htmlFor="doc-rec-notes">Notes (optional)</FieldLabel>
            <Textarea
              id="doc-rec-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Brief summary for the patient..."
              className="min-h-[68px]"
            />
          </div>

          <div className="flex justify-end">
            <Button
              size="sm"
              disabled={!selectedFile || title.trim().length < 2 || uploadMutation.isPending}
              onClick={() => uploadMutation.mutate()}
            >
              <Icon name="ph:upload-simple" size={14} />
              {uploadMutation.isPending ? 'Uploading...' : 'Attach document'}
            </Button>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
