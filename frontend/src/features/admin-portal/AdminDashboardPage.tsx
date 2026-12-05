import { useQuery } from '@tanstack/react-query';
import { AnalyticsChart } from '@/components/data/AnalyticsChart';
import { StatCard } from '@/components/data/StatCard';
import { Card, Skeleton } from '@/components/ui/Badge';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

interface AdminAnalyticsResponse {
  kpis: {
    activeDoctors: number;
    totalDoctors: number;
    totalPatients: number;
    scheduled30d: number;
    confirmedRevenue30d: number;
    cancellationRate: number;
  };
  series: Array<{ date: string; visits: number; revenue: number }>;
  bySpeciality: Array<{ speciality: string; visits: number; revenue: number }>;
}

export function AdminDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: async () => {
      const res = await api.get('/admin/analytics');
      return res.data.data as AdminAnalyticsResponse;
    },
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-52" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-[12px]" />
          ))}
        </div>
        <Skeleton className="h-80 w-full rounded-[12px]" />
      </div>
    );
  }

  const maxSpecVisits = Math.max(1, ...data.bySpeciality.map((s) => s.visits));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
          Operations overview
        </h1>
        <p className="text-[14px] text-[#475569] mt-1">
          Server-aggregated clinic utilization, revenue, and speciality demand.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active physicians"
          value={`${data.kpis.activeDoctors} / ${data.kpis.totalDoctors}`}
          meta="Currently accepting bookings"
        />
        <StatCard
          label="Scheduled visits"
          value={data.kpis.scheduled30d}
          meta="Created in last 30 days"
        />
        <StatCard
          label="Confirmed revenue"
          value={formatCurrency(data.kpis.confirmedRevenue30d)}
          meta="Paid or completed (30d)"
        />
        <StatCard
          label="Cancellation rate"
          value={`${data.kpis.cancellationRate}%`}
          meta={`${data.kpis.totalPatients} registered patients`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <AnalyticsChart
            title="Platform visit volume"
            subtitle="Non-cancelled appointments across all departments"
            data={data.series}
            metric="visits"
          />
        </div>

        <Card className="lg:col-span-4 p-5 space-y-4">
          <div>
            <h2 className="text-[15px] font-medium text-[#0F172A]">Visits by speciality</h2>
            <p className="text-[12px] text-[#64748B]">Active and completed demand share</p>
          </div>
          {data.bySpeciality.length === 0 ? (
            <p className="text-[13px] text-[#64748B] py-6 text-center">No visit data recorded yet.</p>
          ) : (
            <div className="space-y-3.5">
              {data.bySpeciality.map((row) => (
                <div key={row.speciality} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="text-[#0F172A] font-medium">{row.speciality}</span>
                    <span className="font-mono text-[12px] text-[#475569] tabular-nums">
                      {row.visits} · {formatCurrency(row.revenue)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#ECEFF4] overflow-hidden">
                    <div
                      className="h-full bg-[#102A5C] rounded-full"
                      style={{ width: `${Math.round((row.visits / maxSpecVisits) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
