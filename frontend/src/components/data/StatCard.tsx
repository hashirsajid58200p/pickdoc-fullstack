import { Card } from '@/components/ui/Badge';

interface StatCardProps {
  label: string;
  value: string | number;
  meta: string;
}

/** Anti-slop metric card: strictly label, tabular figure, and concrete comparison/context */
export function StatCard({ label, value, meta }: StatCardProps) {
  return (
    <Card className="p-5 flex flex-col justify-between min-h-[112px]">
      <p className="text-[13px] font-normal text-[#475569]">{label}</p>
      <p className="text-[28px] font-medium text-[#0F172A] leading-none tracking-[-0.02em] font-mono tabular-nums mt-3">
        {value}
      </p>
      <p className="text-[12px] text-[#64748B] mt-2">{meta}</p>
    </Card>
  );
}
