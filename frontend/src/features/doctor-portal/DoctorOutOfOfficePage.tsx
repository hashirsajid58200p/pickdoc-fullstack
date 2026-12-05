import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Badge, Card } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { FieldLabel, Input, Textarea } from '@/components/ui/Input';
import { useAuth } from '@/features/auth/AuthContext';
import { api, getApiErrorMessage } from '@/lib/api';
import { detectUserTimeZone, formatUtcDateInTz } from '@/lib/time';
import type { Doctor, OutOfOfficeEntry } from '@/types/api';

export function DoctorOutOfOfficePage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const tz = detectUserTimeZone();

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState<OutOfOfficeEntry['reason']>('ANNUAL_LEAVE');
  const [publicNote, setPublicNote] = useState('');
  const [coverDoctorId, setCoverDoctorId] = useState('');

  const { data: entries } = useQuery({
    queryKey: ['doctor-ooo'],
    queryFn: async () => {
      const res = await api.get('/doctor/out-of-office');
      return res.data.data as OutOfOfficeEntry[];
    },
  });

  const { data: colleagues } = useQuery({
    queryKey: ['colleague-doctors'],
    queryFn: async () => {
      const res = await api.get('/doctors', { params: { limit: 50 } });
      return (res.data.data.items as Doctor[]).filter((d) => d._id !== user?.id);
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      await api.post('/doctor/out-of-office', {
        startUtc: new Date(`${startDate}T00:00:00.000Z`).toISOString(),
        endUtc: new Date(`${endDate}T23:59:59.000Z`).toISOString(),
        reason,
        publicNote,
        coverDoctorId: coverDoctorId || null,
      });
    },
    onSuccess: () => {
      toast.success('Out-of-office period added');
      setStartDate('');
      setEndDate('');
      setPublicNote('');
      setCoverDoctorId('');
      void queryClient.invalidateQueries({ queryKey: ['doctor-ooo'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to add out-of-office block')),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/doctor/out-of-office/${id}`);
    },
    onSuccess: () => {
      toast.success('Out-of-office period removed');
      void queryClient.invalidateQueries({ queryKey: ['doctor-ooo'] });
    },
  });

  return (
    <div className="space-y-6 max-w-[900px]">
      <div>
        <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
          Out of office
        </h1>
        <p className="text-[14px] text-[#475569] mt-1">
          Block date ranges on your booking page and optionally route patients to a covering
          colleague.
        </p>
      </div>

      <Card className="p-6 space-y-4">
        <h2 className="text-[15px] font-medium text-[#0F172A]">Schedule leave block</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="ooo-start" required>
              Start date
            </FieldLabel>
            <Input
              id="ooo-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="ooo-end" required>
              End date
            </FieldLabel>
            <Input
              id="ooo-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="ooo-reason">Reason</FieldLabel>
            <select
              id="ooo-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as OutOfOfficeEntry['reason'])}
              className="w-full h-10 px-3 rounded-[8px] border border-[rgba(15,23,42,0.16)] bg-[#FFFFFF] text-[14px]"
            >
              <option value="ANNUAL_LEAVE">Annual leave</option>
              <option value="CONFERENCE">Medical conference</option>
              <option value="CLINIC_CLOSURE">Clinic closure</option>
              <option value="PERSONAL">Personal</option>
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="ooo-cover">Covering colleague (optional)</FieldLabel>
            <select
              id="ooo-cover"
              value={coverDoctorId}
              onChange={(e) => setCoverDoctorId(e.target.value)}
              className="w-full h-10 px-3 rounded-[8px] border border-[rgba(15,23,42,0.16)] bg-[#FFFFFF] text-[14px]"
            >
              <option value="">None</option>
              {(colleagues ?? []).map((doc) => (
                <option key={doc._id} value={doc._id}>
                  {doc.name} ({doc.speciality})
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="ooo-note">Public patient notice</FieldLabel>
          <Textarea
            id="ooo-note"
            value={publicNote}
            onChange={(e) => setPublicNote(e.target.value)}
            placeholder="Shown to patients visiting your booking link during this leave period"
            className="min-h-[72px]"
          />
        </div>
        <div className="flex justify-end">
          <Button
            disabled={!startDate || !endDate || createMutation.isPending}
            onClick={() => createMutation.mutate()}
          >
            {createMutation.isPending ? 'Saving...' : 'Add out-of-office block'}
          </Button>
        </div>
      </Card>

      <div className="space-y-3">
        {(entries ?? []).map((entry) => (
          <Card key={entry._id} className="p-4 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[13px] font-medium text-[#0F172A] tabular-nums">
                  {formatUtcDateInTz(entry.startUtc, tz)} – {formatUtcDateInTz(entry.endUtc, tz)}
                </span>
                <Badge tone="pending">{entry.reason.replace(/_/g, ' ')}</Badge>
              </div>
              {entry.publicNote && <p className="text-[13px] text-[#475569]">{entry.publicNote}</p>}
              {entry.coverDoctorId && (
                <p className="text-[12px] text-[#102A5C]">
                  Covering colleague: {entry.coverDoctorId.name} ({entry.coverDoctorId.speciality})
                </p>
              )}
            </div>
            <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(entry._id)}>
              <Icon name="ph:trash" size={16} />
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
