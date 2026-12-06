import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { FileDropzone } from '@/components/kibo/FileDropzone';
import { Card } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FieldLabel, Input, Textarea } from '@/components/ui/Input';
import { Switch } from '@/components/ui/Switch';
import { getImageSlot } from '@/config/imageSlots';
import { useAuth } from '@/features/auth/AuthContext';
import { api, getApiErrorMessage } from '@/lib/api';

export function DoctorProfilePage() {
  const { user, refreshUser } = useAuth();
  const [degree, setDegree] = useState(user?.degree ?? '');
  const [experienceYears, setExperienceYears] = useState(user?.experienceYears ?? 5);
  const [about, setAbout] = useState(user?.about ?? '');
  const [acceptingBookings, setAcceptingBookings] = useState(user?.acceptingBookings ?? true);
  const [line1, setLine1] = useState(user?.clinicAddress?.line1 ?? '');
  const [city, setCity] = useState(user?.clinicAddress?.city ?? '');

  const saveMutation = useMutation({
    mutationFn: async () => {
      await api.patch('/doctors/me/profile', {
        degree,
        experienceYears,
        about,
        acceptingBookings,
        clinicAddress: { line1, line2: '', city },
      });
    },
    onSuccess: async () => {
      await refreshUser();
      toast.success('Physician profile saved');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Save failed')),
  });

  const avatarMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('avatar', file);
      await api.post('/doctors/me/avatar', fd);
    },
    onSuccess: async () => {
      await refreshUser();
      toast.success('Portrait updated');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Upload failed')),
  });

  return (
    <div className="space-y-6 max-w-[760px]">
      <div>
        <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
          Physician profile
        </h1>
        <p className="text-[14px] text-[#475569] mt-1">
          Public credentials and booking availability shown to patients.
        </p>
      </div>

      <Card className="p-6 space-y-5">
        <div className="flex items-center justify-between p-4 rounded-[10px] bg-[#F5F7FA] border border-[rgba(15,23,42,0.08)]">
          <div>
            <p className="text-[14px] font-medium text-[#0F172A]">Accepting new appointments</p>
            <p className="text-[12px] text-[#64748B]">
              Pausing temporarily hides open slots without altering your weekly schedule.
            </p>
          </div>
          <Switch checked={acceptingBookings} onCheckedChange={setAcceptingBookings} />
        </div>

        <FileDropzone
          label="Upload clinical portrait"
          previewUrl={
            user?.avatarUrl ??
            (user?.imageSlotId ? getImageSlot(user.imageSlotId).src : null)
          }
          onFileSelect={(file) => {
            if (file) avatarMutation.mutate(file);
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="doc-degree">Credentials & degree</FieldLabel>
            <Input id="doc-degree" value={degree} onChange={(e) => setDegree(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="doc-exp">Years of experience</FieldLabel>
            <Input
              id="doc-exp"
              type="number"
              value={experienceYears}
              onChange={(e) => setExperienceYears(Number(e.target.value))}
            />
          </div>
          <div>
            <FieldLabel htmlFor="doc-line1">Clinic street address</FieldLabel>
            <Input id="doc-line1" value={line1} onChange={(e) => setLine1(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="doc-city">City</FieldLabel>
            <Input id="doc-city" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="doc-about">Clinical biography</FieldLabel>
          <Textarea id="doc-about" value={about} onChange={(e) => setAbout(e.target.value)} />
        </div>

        <div className="flex justify-end pt-3 border-t border-[rgba(15,23,42,0.08)]">
          <Button disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
            {saveMutation.isPending ? 'Saving...' : 'Save profile'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
