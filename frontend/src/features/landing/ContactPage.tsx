import { Card } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { BRAND } from '@/config/brand.config';

export function ContactPage() {
  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-12">
      <div className="mb-8">
        <h1 className="text-[32px] font-medium text-[#0F172A] tracking-[-0.02em]">
          Clinic support
        </h1>
        <p className="text-[15px] text-[#475569] mt-1">
          Reach our scheduling desk for clinic onboarding, rescheduling assistance, or billing
          inquiries.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6">
          <ImagePlaceholder slotId="contact-clinic" className="rounded-[12px] w-full" />
        </div>

        <Card className="lg:col-span-6 p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-[8px] bg-[#EBF1FA] text-[#102A5C] flex items-center justify-center shrink-0">
              <Icon name="ph:envelope-simple" size={18} />
            </div>
            <div>
              <p className="text-[13px] text-[#64748B]">Scheduling desk email</p>
              <p className="text-[15px] font-medium text-[#0F172A] mt-0.5">{BRAND.supportEmail}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-[8px] bg-[#EBF1FA] text-[#102A5C] flex items-center justify-center shrink-0">
              <Icon name="ph:phone" size={18} />
            </div>
            <div>
              <p className="text-[13px] text-[#64748B]">Direct line</p>
              <p className="font-mono text-[15px] font-medium text-[#0F172A] mt-0.5 tabular-nums">
                {BRAND.supportPhone}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-[8px] bg-[#EBF1FA] text-[#102A5C] flex items-center justify-center shrink-0">
              <Icon name="ph:clock" size={18} />
            </div>
            <div>
              <p className="text-[13px] text-[#64748B]">Support hours</p>
              <p className="font-mono text-[14px] text-[#0F172A] mt-0.5 tabular-nums">
                {BRAND.clinicHours}
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
