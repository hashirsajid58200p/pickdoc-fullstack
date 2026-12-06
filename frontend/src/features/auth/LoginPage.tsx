import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { DirectionAwareTabs } from '@/components/motion/DirectionAwareTabs';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { FieldError, FieldLabel, Input } from '@/components/ui/Input';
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
    <div className="bg-[#F7F8FA] min-h-[calc(100vh-68px)] py-12 sm:py-16 px-5">
      <div className="max-w-[460px] mx-auto">
        <div className="text-center mb-7">
          <h1 className="detent-display text-[38px] text-[#0B1F44]">
            Sign in to {BRAND.name}.
          </h1>
          <p className="text-[14.5px] text-[#737C8C] mt-2">
            Select your account type to view appointments and records.
          </p>
        </div>

        <div className="bg-[#FFFFFF] rounded-[20px] border border-[rgba(11,31,68,0.09)] shadow-card p-6 sm:p-8">
          <div className="mb-6">
            <DirectionAwareTabs
              value={role}
              onChange={setRole}
              layoutId="login-role-tabs"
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
                <label htmlFor="login-password" className="text-[13px] font-medium text-[#0B1F44]">
                  Password <span className="text-[#B91C1C]">*</span>
                </label>
                <button
                  type="button"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-[12.5px] text-[#737C8C] hover:text-[#0B1F44] inline-flex items-center gap-1 cursor-pointer"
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

            <Button type="submit" size="lg" className="w-full rounded-full" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in...' : `Sign in as ${role.toLowerCase()}`}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-[rgba(11,31,68,0.08)]">
            <p className="text-[12.5px] text-[#737C8C] mb-2.5">Demo accounts</p>
            <div className="grid grid-cols-3 gap-2">
              <Button
                variant="subtle"
                size="sm"
                className="rounded-full"
                onClick={() => fillDemoCredentials('PATIENT')}
              >
                Patient
              </Button>
              <Button
                variant="subtle"
                size="sm"
                className="rounded-full"
                onClick={() => fillDemoCredentials('DOCTOR')}
              >
                Doctor
              </Button>
              <Button
                variant="subtle"
                size="sm"
                className="rounded-full"
                onClick={() => fillDemoCredentials('ADMIN')}
              >
                Admin
              </Button>
            </div>
          </div>
        </div>

        {role === 'PATIENT' && (
          <p className="text-[14px] text-[#526071] text-center mt-5">
            New to {BRAND.name}?{' '}
            <Link to="/register" className="text-[#0B1F44] font-semibold hover:underline">
              Create an account
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
