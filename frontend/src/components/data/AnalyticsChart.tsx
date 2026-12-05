import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@/components/ui/Badge';

interface AnalyticsChartProps {
  title: string;
  subtitle: string;
  data: Array<{ date: string; visits: number; revenue: number }>;
  metric?: 'visits' | 'revenue';
}

export function AnalyticsChart({
  title,
  subtitle,
  data,
  metric = 'visits',
}: AnalyticsChartProps) {
  const formatted = data.map((d) => ({
    ...d,
    shortDate: d.date.slice(5), // MM-DD
  }));

  return (
    <Card className="p-5">
      <div className="flex items-baseline justify-between gap-4 mb-5">
        <div>
          <h2 className="text-[15px] font-medium text-[#0F172A]">{title}</h2>
          <p className="text-[12px] text-[#64748B] mt-0.5">{subtitle}</p>
        </div>
        <span className="font-mono text-[12px] text-[#64748B] tabular-nums">
          Last {data.length} days
        </span>
      </div>
      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={formatted} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="rgba(15, 23, 42, 0.07)" vertical={false} />
            <XAxis
              dataKey="shortDate"
              tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
              axisLine={{ stroke: 'rgba(15, 23, 42, 0.09)' }}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'rgba(16, 42, 92, 0.05)' }}
              contentStyle={{
                backgroundColor: '#FFFFFF',
                border: '1px solid rgba(15, 23, 42, 0.12)',
                borderRadius: '8px',
                fontSize: '12px',
                fontFamily: 'IBM Plex Mono',
                boxShadow: '0 8px 24px rgba(15, 23, 42, 0.07)',
              }}
            />
            <Bar
              dataKey={metric}
              fill="#0B1F44"
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
