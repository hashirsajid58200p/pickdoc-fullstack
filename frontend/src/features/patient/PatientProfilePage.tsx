import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { FileDropzone } from '@/components/kibo/FileDropzone';
import { Card } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FieldLabel, Input } from '@/components/ui/Input';
import { useAuth } from '@/features/auth/AuthContext';
import { TimezoneSelect } from '@/features/booking/TimezoneSelect';
import { api, getApiErrorMessage } from '@/lib/api';
import { detectUserTimeZone } from '@/lib/time';

export function PatientProfilePage() {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [gender, setGender] = useState(user?.gender ?? 'Prefer not to say');
  const [dob, setDob] = useState(user?.dob ?? '');
  const [timeZone, setTimeZone] = useState(user?.timeZone ?? detectUserTimeZone());
  const [line1, setLine1] = useState(user?.address?.line1 ?? '');
  const [city, setCity] = useState(user?.address?.city ?? '');
  const [country, setCountry] = useState(user?.address?.country ?? '');

  const saveMutation = useMutation({
    mutationFn: async () => {
      await api.patch('/users/profile', {
        name,
        phone,
        gender,
        dob: dob || null,
        timeZone,
        address: { line1, line2: '', city, country },
      });
    },
    onSuccess: async () => {
      await refreshUser();
      toast.success('Profile updated');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Update failed')),
  });

  const avatarMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('avatar', file);
      await api.post('/users/profile/avatar', formData);
    },
    onSuccess: async () => {
      await refreshUser();
      toast.success('Profile photo updated');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Upload failed')),
  });

  return (
    <div className="max-w-[720px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div>
        <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
          Patient profile
        </h1>
        <p className="text-[14px] text-[#475569] mt-1">
          Keep your contact details and default timezone accurate for scheduling.
        </p>
      </div>

      <Card className="p-6 space-y-6">
        <FileDropzone
          label="Update profile photo"
          previewUrl={user?.avatarUrl}
          onFileSelect={(file) => {
            if (file) avatarMutation.mutate(file);
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="prof-name">Full name</FieldLabel>
            <Input id="prof-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="prof-phone">Phone number</FieldLabel>
            <Input id="prof-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="prof-gender">Gender</FieldLabel>
            <select
              id="prof-gender"
              value={gender}
              onChange={(e) => setGender(e.target.value as typeof gender)}
              className="w-full h-10 px-3 rounded-[8px] border border-[rgba(15,23,42,0.16)] bg-[#FFFFFF] text-[14px]"
            >
              <option value="Prefer not to say">Prefer not to say</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Non-binary">Non-binary</option>
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="prof-dob">Date of birth</FieldLabel>
            <Input
              id="prof-dob"
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="prof-address">Street address</FieldLabel>
            <Input
              id="prof-address"
              autoComplete="street-address"
              value={line1}
              onChange={(e) => setLine1(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="prof-city">City</FieldLabel>
            <Input id="prof-city" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="prof-country">Country</FieldLabel>
            <Input id="prof-country" value={country} onChange={(e) => setCountry(e.target.value)} />
          </div>
          <div>
            <FieldLabel>Default IANA timezone</FieldLabel>
            <div className="pt-1">
              <TimezoneSelect value={timeZone} onChange={setTimeZone} />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-[rgba(15,23,42,0.08)]">
          <Button disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
            {saveMutation.isPending ? 'Saving...' : 'Save changes'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
