import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { FileDropzone } from '@/components/kibo/FileDropzone';
import { Card } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FieldLabel, Input, Textarea } from '@/components/ui/Input';
import { TimezoneSelect } from '@/features/booking/TimezoneSelect';
import { api, getApiErrorMessage } from '@/lib/api';

const SPECIALITIES = [
  'General Medicine',
  'Cardiology',
  'Dermatology',
  'Pediatrics',
  'Neurology',
  'Orthopedics',
  'Gynecology',
  'Gastroenterology',
];

export function AdminAddDoctorPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [speciality, setSpeciality] = useState(SPECIALITIES[0]);
  const [degree, setDegree] = useState('');
  const [experienceYears, setExperienceYears] = useState(5);
  const [defaultFee, setDefaultFee] = useState(95);
  const [languages, setLanguages] = useState('English');
  const [timeZone, setTimeZone] = useState('America/New_York');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [about, setAbout] = useState('');

  const createMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      if (avatarFile) fd.append('avatar', avatarFile);
      fd.append('name', name);
      fd.append('email', email);
      fd.append('password', password);
      fd.append('speciality', speciality);
      fd.append('degree', degree);
      fd.append('experienceYears', String(experienceYears));
      fd.append('defaultFee', String(defaultFee));
      fd.append('languages', languages);
      fd.append('timeZone', timeZone);
      fd.append('clinicAddress', JSON.stringify({ line1, line2: '', city }));
      fd.append('about', about);

      await api.post('/doctors/admin', fd);
    },
    onSuccess: () => {
      toast.success('Physician onboarded with default schedule and consultation types');
      void queryClient.invalidateQueries({ queryKey: ['admin-doctors'] });
      navigate('/admin/doctors');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to onboard physician')),
  });

  return (
    <div className="space-y-6 max-w-[800px]">
      <div>
        <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
          Onboard physician
        </h1>
        <p className="text-[14px] text-[#475569] mt-1">
          Automatically provisions a Monday–Friday schedule and two baseline consultation types.
        </p>
      </div>

      <Card className="p-6 space-y-5">
        <FileDropzone
          label="Upload portrait (optional — falls back to clinical placeholder)"
          onFileSelect={setAvatarFile}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="add-doc-name" required>
              Full name
            </FieldLabel>
            <Input
              id="add-doc-name"
              placeholder="Dr. Elena Rostova"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="add-doc-email" required>
              Work email
            </FieldLabel>
            <Input
              id="add-doc-email"
              type="email"
              placeholder="elena.rostova@clinic.local"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="add-doc-pass" required>
              Initial password
            </FieldLabel>
            <Input
              id="add-doc-pass"
              type="password"
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="add-doc-spec" required>
              Speciality
            </FieldLabel>
            <select
              id="add-doc-spec"
              value={speciality}
              onChange={(e) => setSpeciality(e.target.value)}
              className="w-full h-10 px-3 rounded-[8px] border border-[rgba(15,23,42,0.16)] bg-[#FFFFFF] text-[14px]"
            >
              {SPECIALITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="add-doc-deg" required>
              Degree & board credentials
            </FieldLabel>
            <Input
              id="add-doc-deg"
              placeholder="MD, FACC"
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="add-doc-exp">Experience (yrs)</FieldLabel>
              <Input
                id="add-doc-exp"
                type="number"
                value={experienceYears}
                onChange={(e) => setExperienceYears(Number(e.target.value))}
              />
            </div>
            <div>
              <FieldLabel htmlFor="add-doc-fee">Base fee (USD)</FieldLabel>
              <Input
                id="add-doc-fee"
                type="number"
                value={defaultFee}
                onChange={(e) => setDefaultFee(Number(e.target.value))}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="add-doc-addr" required>
              Clinic street address
            </FieldLabel>
            <Input
              id="add-doc-addr"
              placeholder="420 Medical Plaza, Suite 300"
              value={line1}
              onChange={(e) => setLine1(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="add-doc-city" required>
              City
            </FieldLabel>
            <Input
              id="add-doc-city"
              placeholder="Boston"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="add-doc-lang">Languages (comma-separated)</FieldLabel>
            <Input
              id="add-doc-lang"
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel>Clinic IANA timezone</FieldLabel>
            <div className="pt-1">
              <TimezoneSelect value={timeZone} onChange={setTimeZone} />
            </div>
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="add-doc-about" required>
            Clinical biography
          </FieldLabel>
          <Textarea
            id="add-doc-about"
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            placeholder="Describe clinical focus, hospital affiliations, and consultation approach."
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-[rgba(15,23,42,0.08)]">
          <Button variant="ghost" onClick={() => navigate('/admin/doctors')}>
            Cancel
          </Button>
          <Button
            disabled={createMutation.isPending}
            onClick={() => createMutation.mutate()}
          >
            {createMutation.isPending ? 'Onboarding...' : 'Create physician profile'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
