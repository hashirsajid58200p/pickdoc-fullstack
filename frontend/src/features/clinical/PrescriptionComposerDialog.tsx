import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { ModalDialog } from '@/components/ui/Dialog';
import { Icon } from '@/components/ui/Icon';
import { FieldLabel, Input, Textarea } from '@/components/ui/Input';
import { api, getApiErrorMessage } from '@/lib/api';
import type { Appointment, Prescription, PrescriptionMedication } from '@/types/api';

interface PrescriptionComposerDialogProps {
  appointment: Appointment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (rx: Prescription) => void;
}

const EMPTY_MED: PrescriptionMedication = {
  name: '',
  dosage: '',
  frequency: '',
  duration: '',
  instructions: '',
};

export function PrescriptionComposerDialog({
  appointment,
  open,
  onOpenChange,
  onCreated,
}: PrescriptionComposerDialogProps) {
  const queryClient = useQueryClient();
  const [diagnosis, setDiagnosis] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [advice, setAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [medications, setMedications] = useState<PrescriptionMedication[]>([{ ...EMPTY_MED }]);

  const resetForm = () => {
    setDiagnosis('');
    setClinicalNotes('');
    setAdvice('');
    setFollowUpDate('');
    setMedications([{ ...EMPTY_MED }]);
  };

  const updateMed = (index: number, field: keyof PrescriptionMedication, value: string) => {
    setMedications((prev) =>
      prev.map((m, idx) => (idx === index ? { ...m, [field]: value } : m)),
    );
  };

  const addMedRow = () => {
    if (medications.length >= 20) return;
    setMedications((prev) => [...prev, { ...EMPTY_MED }]);
  };

  const removeMedRow = (index: number) => {
    if (medications.length <= 1) return;
    setMedications((prev) => prev.filter((_, idx) => idx !== index));
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!appointment) throw new Error('Appointment missing');
      const cleanedMeds = medications.map((m) => ({
        name: m.name.trim(),
        dosage: m.dosage.trim(),
        frequency: m.frequency.trim(),
        duration: m.duration.trim(),
        instructions: m.instructions.trim(),
      }));
      const res = await api.post('/prescriptions', {
        appointmentId: appointment._id,
        diagnosis: diagnosis.trim(),
        clinicalNotes: clinicalNotes.trim(),
        medications: cleanedMeds,
        advice: advice.trim(),
        followUpDate: followUpDate ? new Date(`${followUpDate}T12:00:00Z`).toISOString() : null,
      });
      return res.data.data as Prescription;
    },
    onSuccess: (created) => {
      toast.success(`Prescription ${created.rxCode} issued`);
      void queryClient.invalidateQueries({ queryKey: ['doctor-appointments'] });
      void queryClient.invalidateQueries({ queryKey: ['doctor-prescriptions'] });
      void queryClient.invalidateQueries({ queryKey: ['my-appointments'] });
      void queryClient.invalidateQueries({ queryKey: ['my-prescriptions'] });
      void queryClient.invalidateQueries({ queryKey: ['telehealth-room'] });
      resetForm();
      onOpenChange(false);
      onCreated?.(created);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Could not issue prescription')),
  });

  const canSubmit =
    diagnosis.trim().length >= 2 &&
    medications.length > 0 &&
    medications.every(
      (m) =>
        m.name.trim().length > 0 &&
        m.dosage.trim().length > 0 &&
        m.frequency.trim().length > 0 &&
        m.duration.trim().length > 0,
    );

  return (
    <ModalDialog
      open={open && Boolean(appointment)}
      onOpenChange={(next) => {
        if (!next) resetForm();
        onOpenChange(next);
      }}
      title="Issue digital prescription"
      description={
        appointment
          ? `${appointment.uid} · Patient: ${appointment.patientSnapshot.name}`
          : undefined
      }
      className="max-w-[780px]"
    >
      <div className="space-y-4">
        <div>
          <FieldLabel htmlFor="rx-diagnosis" required>
            Clinical diagnosis
          </FieldLabel>
          <Input
            id="rx-diagnosis"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            placeholder="e.g. Stage 1 Essential Hypertension — Stable"
          />
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <FieldLabel required>Medications</FieldLabel>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={medications.length >= 20}
              onClick={addMedRow}
            >
              <Icon name="ph:plus" size={14} />
              Add medication
            </Button>
          </div>

          <div className="space-y-3">
            {medications.map((med, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-[10px] bg-[#F7F9FC] border border-[rgba(11,31,68,0.09)] space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#64748B]">
                    Medication #{idx + 1}
                  </span>
                  {medications.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeMedRow(idx)}
                      className="text-[12px] text-[#B91C1C] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Icon name="ph:trash" size={14} />
                      Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div>
                    <FieldLabel htmlFor={`med-name-${idx}`} required>
                      Drug name
                    </FieldLabel>
                    <Input
                      id={`med-name-${idx}`}
                      value={med.name}
                      onChange={(e) => updateMed(idx, 'name', e.target.value)}
                      placeholder="Amlodipine"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor={`med-dosage-${idx}`} required>
                      Dosage
                    </FieldLabel>
                    <Input
                      id={`med-dosage-${idx}`}
                      value={med.dosage}
                      onChange={(e) => updateMed(idx, 'dosage', e.target.value)}
                      placeholder="5 mg"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor={`med-freq-${idx}`} required>
                      Frequency
                    </FieldLabel>
                    <Input
                      id={`med-freq-${idx}`}
                      value={med.frequency}
                      onChange={(e) => updateMed(idx, 'frequency', e.target.value)}
                      placeholder="Once daily"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor={`med-dur-${idx}`} required>
                      Duration
                    </FieldLabel>
                    <Input
                      id={`med-dur-${idx}`}
                      value={med.duration}
                      onChange={(e) => updateMed(idx, 'duration', e.target.value)}
                      placeholder="30 days"
                    />
                  </div>
                </div>

                <div>
                  <FieldLabel htmlFor={`med-inst-${idx}`}>Administration instructions</FieldLabel>
                  <Input
                    id={`med-inst-${idx}`}
                    value={med.instructions}
                    onChange={(e) => updateMed(idx, 'instructions', e.target.value)}
                    placeholder="Take after breakfast with water"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="rx-advice">Patient advice & care plan</FieldLabel>
            <Textarea
              id="rx-advice"
              value={advice}
              onChange={(e) => setAdvice(e.target.value)}
              placeholder="Diet, activity, red-flag precautions..."
            />
          </div>
          <div>
            <FieldLabel htmlFor="rx-notes">Clinical observations</FieldLabel>
            <Textarea
              id="rx-notes"
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              placeholder="Vitals, exam notes, lab context..."
            />
          </div>
        </div>

        <div className="max-w-[260px]">
          <FieldLabel htmlFor="rx-followup">Follow-up date (optional)</FieldLabel>
          <Input
            id="rx-followup"
            type="date"
            value={followUpDate}
            onChange={(e) => setFollowUpDate(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-[rgba(11,31,68,0.08)]">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!canSubmit || createMutation.isPending}
            onClick={() => createMutation.mutate()}
          >
            <Icon name="ph:prescription" size={16} />
            {createMutation.isPending ? 'Issuing...' : 'Issue prescription'}
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
}
