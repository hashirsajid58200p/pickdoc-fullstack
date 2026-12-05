import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { BRAND } from '@/config/brand.config';

export function AboutPage() {
  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-12 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-4">
          <h1 className="text-[36px] font-medium text-[#0F172A] tracking-[-0.02em] leading-tight">
            Clinical scheduling engineered for accuracy
          </h1>
          <p className="text-[15px] text-[#475569] leading-7">
            {BRAND.name} replaces fragmented clinic spreadsheets and phone queues with a unified
            scheduling engine. Physicians configure exact weekly hours, date-specific overrides,
            charting buffers, and covering colleagues during leave.
          </p>
          <p className="text-[15px] text-[#475569] leading-7">
            Patients book directly in their local timezone with 5-minute checkout holds, verified
            online payments, and a complete audit log for every appointment change.
          </p>
          <div className="pt-2">
            <Link
              to="/doctors"
              className="h-10 px-5 rounded-[8px] bg-[#102A5C] text-white text-[14px] font-medium inline-flex items-center gap-2 hover:bg-[#0B1F44]"
            >
              Browse specialists
              <Icon name="ph:arrow-right" size={16} />
            </Link>
          </div>
        </div>
        <div className="lg:col-span-6">
          <ImagePlaceholder slotId="about-facility" className="rounded-[12px] w-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          {
            title: 'Zero double bookings',
            body: 'Active slots are guarded by MongoDB partial unique constraints plus buffered overlap checks.',
          },
          {
            title: 'DST-safe global timezones',
            body: 'Every visit is stored in UTC alongside doctor and patient IANA timezones so Daylight Saving shifts never break appointments.',
          },
          {
            title: 'Verified clinical feedback',
            body: 'Reviews are tied 1-to-1 to completed appointments, preventing anonymous spam ratings.',
          },
        ].map((item) => (
          <Card key={item.title} className="p-6">
            <h2 className="text-[16px] font-medium text-[#0F172A]">{item.title}</h2>
            <p className="text-[14px] text-[#475569] mt-2 leading-6">{item.body}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
