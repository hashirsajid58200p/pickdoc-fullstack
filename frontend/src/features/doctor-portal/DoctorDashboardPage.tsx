import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AnalyticsChart } from '@/components/data/AnalyticsChart';
import { StatCard } from '@/components/data/StatCard';
import { Badge, Card, Skeleton } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { api } from '@/lib/api';
import { detectUserTimeZone, formatUtcDateInTz, formatUtcTimeInTz } from '@/lib/time';
import { formatCurrency } from '@/lib/utils';
import type { Appointment } from '@/types/api';

interface DoctorAnalyticsResponse {
  kpis: {
    upcomingVisits: number;
    completed30d: number;
    netRevenue30d: number;
    noShowRate: number;
  };
  series: Array<{ date: string; visits: number; revenue: number }>;
  nextQueue: Appointment[];
}

export function DoctorDashboardPage() {
  const tz = detectUserTimeZone();
  const { data, isLoading } = useQuery({
    queryKey: ['doctor-analytics'],
    queryFn: async () => {
      const res = await api.get('/doctor/analytics');
      return res.data.data as DoctorAnalyticsResponse;
    },
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-[12px]" />
          ))}
        </div>
        <Skeleton className="h-80 w-full rounded-[12px]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
          Practice overview
        </h1>
        <p className="text-[14px] text-[#475569] mt-1">
          Rolling 30-day scheduling performance and upcoming patient queue.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Upcoming visits"
          value={data.kpis.upcomingVisits}
          meta="Confirmed and pending"
        />
        <StatCard
          label="Completed visits"
          value={data.kpis.completed30d}
          meta="Last 30 days"
        />
        <StatCard
          label="Confirmed revenue"
          value={formatCurrency(data.kpis.netRevenue30d)}
          meta="Excludes cancelled visits"
        />
        <StatCard
          label="No-show rate"
          value={`${data.kpis.noShowRate}%`}
          meta="Of resolved visits (30d)"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <AnalyticsChart
            title="Scheduled visits"
            subtitle="Daily non-cancelled appointment volume"
            data={data.series}
            metric="visits"
          />
        </div>

        <Card className="lg:col-span-4 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[15px] font-medium text-[#0F172A]">Upcoming queue</h2>
            <Link
              to="/doctor/appointments"
              className="text-[12px] text-[#102A5C] hover:underline inline-flex items-center gap-1"
            >
              All visits
              <Icon name="ph:arrow-right" size={14} />
            </Link>
          </div>

          {data.nextQueue.length === 0 ? (
            <p className="text-[13px] text-[#64748B] py-8 text-center">
              No upcoming visits in queue.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.nextQueue.map((appt) => (
                <div
                  key={appt._id}
                  className="p-3 rounded-[8px] bg-[#F5F7FA] border border-[rgba(15,23,42,0.07)] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[14px] font-medium text-[#0F172A] truncate">
                      {appt.patientSnapshot.name}
                    </p>
                    <Badge tone={appt.status === 'PENDING' ? 'pending' : 'open'}>
                      {appt.status}
                    </Badge>
                  </div>
                  <p className="text-[12px] text-[#475569]">{appt.consultationSnapshot.title}</p>
                  <p className="font-mono text-[12px] text-[#64748B] tabular-nums">
                    {formatUtcDateInTz(appt.startUtc, tz)} ·{' '}
                    {formatUtcTimeInTz(appt.startUtc, tz, true)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
