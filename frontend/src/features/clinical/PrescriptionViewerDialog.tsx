import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ModalDialog } from '@/components/ui/Dialog';
import { Icon } from '@/components/ui/Icon';
import { getApiErrorMessage } from '@/lib/api';
import { downloadAuthenticatedFile } from '@/lib/downloads';
import type { Prescription } from '@/types/api';

interface PrescriptionViewerDialogProps {
  prescription: Prescription | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatUtcDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function PrescriptionViewerDialog({
  prescription,
  open,
  onOpenChange,
}: PrescriptionViewerDialogProps) {
  const [downloading, setDownloading] = useState(false);

  const handleDownloadPdf = async () => {
    if (!prescription) return;
    setDownloading(true);
    try {
      await downloadAuthenticatedFile(
        `/prescriptions/${prescription._id}/pdf`,
        `Pickdoc-${prescription.rxCode}.pdf`,
      );
      toast.success('Prescription PDF downloaded');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to download prescription PDF'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <ModalDialog
      open={open && Boolean(prescription)}
      onOpenChange={onOpenChange}
      title={prescription ? `Digital Prescription · ${prescription.rxCode}` : 'Digital Prescription'}
      description={
        prescription
          ? `Visit ${prescription.appointmentUid} · Issued ${formatUtcDate(prescription.issuedAt)}`
          : undefined
      }
      className="max-w-[740px]"
    >
      {prescription && (
        <div className="space-y-5">
          {/* Physician + Patient clinical blocks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-[10px] bg-[#F7F9FC] border border-[rgba(11,31,68,0.08)] space-y-1">
              <p className="text-[11px] font-medium text-[#64748B]">Prescribing physician</p>
              <p className="text-[14px] font-medium text-[#0A1931]">
                {prescription.doctorSnapshot.name}
              </p>
              <p className="text-[12px] text-[#102A5C]">
                {prescription.doctorSnapshot.speciality} · {prescription.doctorSnapshot.degree}
              </p>
              <p className="text-[12px] text-[#475569]">
                {prescription.doctorSnapshot.clinicAddress}
              </p>
            </div>
            <div className="p-3.5 rounded-[10px] bg-[#F7F9FC] border border-[rgba(11,31,68,0.08)] space-y-1">
              <p className="text-[11px] font-medium text-[#64748B]">Patient</p>
              <p className="text-[14px] font-medium text-[#0A1931]">
                {prescription.patientSnapshot.name}
              </p>
              <p className="text-[12px] text-[#475569]">{prescription.patientSnapshot.email}</p>
              <p className="text-[12px] text-[#64748B] font-mono tabular-nums">
                {[
                  prescription.patientSnapshot.gender || null,
                  prescription.patientSnapshot.dob ? `DOB ${prescription.patientSnapshot.dob}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Verified clinical profile'}
              </p>
            </div>
          </div>

          {/* Diagnosis */}
          <div className="p-3.5 rounded-[10px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.12)]">
            <p className="text-[11px] font-medium text-[#64748B]">Clinical diagnosis</p>
            <p className="text-[15px] font-medium text-[#0A1931] mt-0.5">
              {prescription.diagnosis}
            </p>
          </div>

          {/* Prescribed Medications */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-medium text-[#0A1931]">Prescribed medications</p>
              <Badge tone="navy">{prescription.medications.length} items</Badge>
            </div>

            <div className="border border-[rgba(11,31,68,0.1)] rounded-[10px] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead className="bg-[#F7F9FC] text-[#475569] border-b border-[rgba(11,31,68,0.08)]">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Medication</th>
                      <th className="py-2.5 px-3 font-medium">Dosage</th>
                      <th className="py-2.5 px-3 font-medium">Frequency</th>
                      <th className="py-2.5 px-3 font-medium">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(11,31,68,0.07)]">
                    {prescription.medications.map((med, i) => (
                      <tr key={`${med.name}-${i}`} className="bg-[#FFFFFF]">
                        <td className="py-2.5 px-3 align-top">
                          <p className="font-medium text-[#0A1931]">{med.name}</p>
                          {med.instructions && (
                            <p className="text-[12px] text-[#64748B] mt-0.5">{med.instructions}</p>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#102A5C] align-top tabular-nums">
                          {med.dosage}
                        </td>
                        <td className="py-2.5 px-3 text-[#0A1931] align-top">{med.frequency}</td>
                        <td className="py-2.5 px-3 font-mono text-[#475569] align-top tabular-nums">
                          {med.duration}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {(prescription.advice || prescription.clinicalNotes || prescription.followUpDate) && (
            <div className="space-y-3 text-[13px]">
              {prescription.advice && (
                <div className="p-3 rounded-[10px] bg-[#F7F9FC] border border-[rgba(11,31,68,0.08)]">
                  <p className="text-[11px] font-medium text-[#64748B]">Patient advice</p>
                  <p className="text-[#0A1931] mt-1 leading-5">{prescription.advice}</p>
                </div>
              )}
              {prescription.clinicalNotes && (
                <div className="p-3 rounded-[10px] bg-[#F7F9FC] border border-[rgba(11,31,68,0.08)]">
                  <p className="text-[11px] font-medium text-[#64748B]">Clinical observations</p>
                  <p className="text-[#475569] mt-1 leading-5">{prescription.clinicalNotes}</p>
                </div>
              )}
              {prescription.followUpDate && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[8px] bg-[#E8F0FC] text-[#0B1F44] font-medium">
                  <Icon name="ph:calendar-blank" size={16} />
                  Follow-up recommended: {formatUtcDate(prescription.followUpDate)}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[rgba(11,31,68,0.08)]">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            <Button disabled={downloading} onClick={handleDownloadPdf}>
              <Icon name="ph:file-pdf" size={16} />
              {downloading ? 'Generating PDF...' : 'Download PDF'}
            </Button>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}
