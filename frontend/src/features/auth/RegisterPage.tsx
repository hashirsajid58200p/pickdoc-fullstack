import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Card } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { FieldError, FieldLabel, Input } from '@/components/ui/Input';
import { BRAND } from '@/config/brand.config';
import { getApiErrorMessage } from '@/lib/api';
import { detectUserTimeZone } from '@/lib/time';
import { useAuth } from './AuthContext';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(120),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z.string().trim().max(30).optional().default(''),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const onSubmit = async (values: RegisterFormValues) => {
    try {
      await registerAccount({ ...values, timeZone: detectUserTimeZone() });
      toast.success('Patient account created');
      navigate('/doctors', { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Registration failed'));
    }
  };

  return (
    <div className="max-w-[460px] mx-auto px-4 py-14">
      <div className="mb-6">
        <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
          Create patient account
        </h1>
        <p className="text-[14px] text-[#475569] mt-1">
          Book verified specialists on {BRAND.name} and manage your visits in your local timezone.
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div>
            <FieldLabel htmlFor="reg-name" required>
              Full name
            </FieldLabel>
            <Input
              id="reg-name"
              autoComplete="name"
              placeholder="Ayesha Siddiqui"
              aria-invalid={Boolean(errors.name)}
              {...register('name')}
            />
            <FieldError message={errors.name?.message} />
          </div>

          <div>
            <FieldLabel htmlFor="reg-email" required>
              Email address
            </FieldLabel>
            <Input
              id="reg-email"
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
            <FieldLabel htmlFor="reg-phone">Phone number</FieldLabel>
            <Input
              id="reg-phone"
              type="tel"
              autoComplete="tel"
              placeholder="+1 (555) 014-8920"
              {...register('phone')}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="reg-password" className="text-[13px] font-medium text-[#0F172A]">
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
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              aria-describedby="reg-password-help"
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
            />
            <p id="reg-password-help" className="text-[12px] text-[#64748B] mt-1">
              Minimum 8 characters.
            </p>
            <FieldError message={errors.password?.message} />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </Button>
        </form>
      </Card>

      <p className="text-[14px] text-[#475569] text-center mt-5">
        Already registered?{' '}
        <Link to="/login" className="text-[#102A5C] font-medium hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
