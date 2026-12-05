import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Card } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { FieldError, FieldLabel, Input } from '@/components/ui/Input';
import { SegmentedTabs } from '@/components/ui/Tabs';
import { BRAND } from '@/config/brand.config';
import { getApiErrorMessage } from '@/lib/api';
import type { AuthRole } from '@/types/api';
import { useAuth } from './AuthContext';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const initialRole = (['PATIENT', 'DOCTOR', 'ADMIN'].includes(
    (searchParams.get('role') ?? '').toUpperCase(),
  )
    ? (searchParams.get('role') ?? 'PATIENT').toUpperCase()
    : 'PATIENT') as AuthRole;

  const [role, setRole] = useState<AuthRole>(initialRole);
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = (location.state as { from?: string } | null)?.from;

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const user = await login({ ...values, role });
      toast.success(`Signed in as ${user.name}`);
      if (returnTo && user.role === 'PATIENT') {
        navigate(returnTo, { replace: true });
        return;
      }
      if (user.role === 'ADMIN') navigate('/admin/dashboard', { replace: true });
      else if (user.role === 'DOCTOR') navigate('/doctor/dashboard', { replace: true });
      else navigate('/appointments', { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to sign in'));
    }
  };

  const fillDemoCredentials = (targetRole: AuthRole) => {
    setRole(targetRole);
    if (targetRole === 'PATIENT') {
      setValue('email', 'patient@clinic.local');
      setValue('password', 'DemoPass123!');
    } else if (targetRole === 'DOCTOR') {
      setValue('email', 'nadia.farooq@clinic.local');
      setValue('password', 'DemoPass123!');
    } else {
      setValue('email', 'admin@clinic.local');
      setValue('password', 'AdminPassword123!');
    }
  };

  return (
    <div className="max-w-[460px] mx-auto px-4 py-14">
      <div className="mb-6">
        <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
          Sign in to {BRAND.name}
        </h1>
        <p className="text-[14px] text-[#475569] mt-1">
          Select your account type to access your scheduling portal.
        </p>
      </div>

      <Card className="p-6">
        <div className="mb-5">
          <SegmentedTabs
            value={role}
            onChange={setRole}
            className="w-full grid grid-cols-3"
            items={[
              { value: 'PATIENT', label: 'Patient' },
              { value: 'DOCTOR', label: 'Physician' },
              { value: 'ADMIN', label: 'Admin' },
            ]}
          />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div>
            <FieldLabel htmlFor="login-email" required>
              Email address
            </FieldLabel>
            <Input
              id="login-email"
              type="email"
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="name@example.com"
              aria-invalid={Boolean(errors.email)}
              {...register('email')}
            />
            <FieldError message={errors.email?.message} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="text-[13px] font-medium text-[#0F172A]">
                Password <span className="text-[#B91C1C]">*</span>
              </label>
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-[12px] text-[#475569] hover:text-[#0F172A] inline-flex items-center gap-1 cursor-pointer"
              >
                <Icon name={showPassword ? 'ph:eye-slash' : 'ph:eye'} size={14} />
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
            />
            <FieldError message={errors.password?.message} />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : `Sign in as ${role.toLowerCase()}`}
          </Button>
        </form>

        <div className="mt-6 pt-5 border-t border-[rgba(15,23,42,0.08)]">
          <p className="text-[12px] text-[#64748B] mb-2.5">Quick-fill seeded local demo accounts</p>
          <div className="grid grid-cols-3 gap-2">
            <Button variant="subtle" size="sm" onClick={() => fillDemoCredentials('PATIENT')}>
              Patient demo
            </Button>
            <Button variant="subtle" size="sm" onClick={() => fillDemoCredentials('DOCTOR')}>
              Doctor demo
            </Button>
            <Button variant="subtle" size="sm" onClick={() => fillDemoCredentials('ADMIN')}>
              Admin demo
            </Button>
          </div>
        </div>
      </Card>

      {role === 'PATIENT' && (
        <p className="text-[14px] text-[#475569] text-center mt-5">
          New patient?{' '}
          <Link to="/register" className="text-[#102A5C] font-medium hover:underline">
            Create an account
          </Link>
        </p>
      )}
    </div>
  );
}
