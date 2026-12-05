import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { BRAND } from '@/config/brand.config';

const ARCHITECTURE_PILLARS = [
  {
    step: '01',
    title: 'IANA timezone & DST slot resolution',
    body: 'Physician hours are stored in local clinic schedules and projected into exact UTC instants with Daylight Saving Time awareness before rendering in the patient’s timezone.',
  },
  {
    step: '02',
    title: '5-minute holds & atomic lock',
    body: 'Selecting a slot creates a TTL-indexed temporary reservation and enforces a partial unique constraint on active bookings so concurrent checkouts never collide.',
  },
  {
    step: '03',
    title: 'Server-verified Stripe checkout',
    body: 'Payment state transitions happen strictly through signed Stripe webhooks and server-side session verification, preventing client-side tampering.',
  },
  {
    step: '04',
    title: 'Append-only compliance audit trail',
    body: 'Every creation, reschedule, payment confirmation, no-show, and cancellation writes an immutable audit event inspectable by participants and clinic admins.',
  },
];

export function AboutPage() {
  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-10 space-y-12">
      <div className="rounded-[20px] bg-[#0B1F44] text-white p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-float">
        <div className="lg:col-span-7 space-y-4">
          <span className="font-mono text-[12px] text-[#BFDBFE] bg-white/10 px-2.5 py-1 rounded-[6px] inline-block">
            How scheduling works
          </span>
          <h1 className="text-[32px] sm:text-[42px] font-semibold tracking-[-0.025em] leading-[1.1]">
            Clinical scheduling engineered for zero double-bookings
          </h1>
          <p className="text-[15px] text-white/75 leading-7 max-w-[540px]">
            {BRAND.name} connects outpatient clinics and patients through real weekly physician
            schedules, date-specific overrides, charting buffers, and covering-colleague handoffs.
          </p>
          <div className="pt-2">
            <Link
              to="/doctors"
              className="h-10 px-5 rounded-[10px] bg-white text-[#0B1F44] text-[14px] font-medium inline-flex items-center gap-2 hover:bg-[#E8F0FC] transition-colors"
            >
              Browse specialists
              <Icon name="ph:arrow-right" size={16} />
            </Link>
          </div>
        </div>
        <div className="lg:col-span-5">
          <ImagePlaceholder slotId="about-facility" className="rounded-[12px] w-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {ARCHITECTURE_PILLARS.map((item) => (
          <Card key={item.step} className="p-6 space-y-2.5">
            <span className="font-mono text-[12px] font-medium text-[#0B1F44] bg-[#E8F0FC] px-2 py-0.5 rounded-[5px] inline-block">
              {item.step}
            </span>
            <h2 className="text-[17px] font-medium text-[#0A1931]">{item.title}</h2>
            <p className="text-[14px] text-[#475569] leading-6">{item.body}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
