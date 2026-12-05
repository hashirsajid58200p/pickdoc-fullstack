import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Card } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { Appointment } from '@/types/api';

export function BookingVerifyPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const sessionId = searchParams.get('session_id');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['verify-stripe-session', sessionId],
    enabled: Boolean(sessionId),
    queryFn: async () => {
      const res = await api.get(`/payments/stripe/session/${sessionId}`);
      return res.data.data as {
        payment: { status: string; amount: number; currency: string };
        appointment: Appointment;
      };
    },
  });

  if (!sessionId) {
    return (
      <div className="max-w-[480px] mx-auto px-4 py-16 text-center">
        <Card className="p-8">
          <p className="text-[16px] font-medium text-[#0F172A]">Missing payment session ID</p>
          <Button className="mt-4" onClick={() => navigate('/appointments')}>
            Go to appointments
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-[520px] mx-auto px-4 py-16">
      <Card className="p-8 text-center space-y-4">
        {isLoading ? (
          <p className="text-[14px] text-[#475569]">Verifying payment status with Stripe...</p>
        ) : isError || !data ? (
          <>
            <Icon name="ph:warning-circle" size={24} className="text-[#B91C1C] mx-auto" />
            <h1 className="text-[20px] font-medium text-[#0F172A]">
              Unable to verify payment session
            </h1>
            <p className="text-[14px] text-[#475569]">
              Check your appointments page to confirm payment status or retry checkout.
            </p>
          </>
        ) : (
          <>
            <div className="w-11 h-11 rounded-full bg-[#ECFDF3] text-[#15803D] inline-flex items-center justify-center mx-auto">
              <Icon name="ph:check" size={20} />
            </div>
            <h1 className="text-[22px] font-medium text-[#0F172A]">
              {data.payment.status === 'PAID' ? 'Payment verified' : 'Payment pending'}
            </h1>
            <p className="text-[14px] text-[#475569]">
              Appointment{' '}
              <span className="font-mono text-[#0F172A]">{data.appointment.uid}</span> with{' '}
              <span className="font-medium text-[#0F172A]">
                {data.appointment.doctorSnapshot.name}
              </span>
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <Badge tone={data.payment.status === 'PAID' ? 'open' : 'pending'}>
                {data.payment.status}
              </Badge>
              <span className="font-mono text-[14px] font-medium text-[#0F172A] tabular-nums">
                {formatCurrency(data.payment.amount, data.payment.currency)}
              </span>
            </div>
          </>
        )}

        <div className="pt-4">
          <Button onClick={() => navigate('/appointments')}>View my appointments</Button>
        </div>
      </Card>
    </div>
  );
}
