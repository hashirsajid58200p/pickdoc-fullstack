import { Link } from 'react-router-dom';
import { BlurFade } from '@/components/motion/BlurFade';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { BRAND } from '@/config/brand.config';

const CARE_COMMITMENTS = [
  {
    icon: 'ph:shield-check' as const,
    title: 'Verified specialists',
    body: 'Every physician profile lists board credentials, clinical focus, spoken languages, and patient reviews from completed visits.',
  },
  {
    icon: 'ph:calendar-check' as const,
    title: 'Real-time open appointments',
    body: 'Availability reflects each doctor’s live clinic hours in your local timezone, so the time you select is genuinely yours.',
  },
  {
    icon: 'ph:video-camera' as const,
    title: 'In-clinic and video care',
    body: 'Book an in-person consultation or open a private browser video room directly from your patient dashboard.',
  },
  {
    icon: 'ph:file-text' as const,
    title: 'Prescriptions and records together',
    body: 'Download signed PDF prescriptions and keep your lab reports privately organized before and after every visit.',
  },
];

export function AboutPage() {
  return (
    <div className="bg-[#FFFFFF]">
      {/* Full-bleed Story Band */}
      <section className="bg-[#FFFFFF] py-16 sm:py-24">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <BlurFade inView={false} className="lg:col-span-7 space-y-5">
            <h1 className="detent-display text-[40px] sm:text-[56px] text-[#0B1F44]">
              Calm, reliable care.
              <br />
              <span className="text-[#737C8C]">Built around patients.</span>
            </h1>
            <p className="text-[16px] text-[#526071] leading-7 max-w-[480px]">
              {BRAND.name} brings live clinic schedules, video visits, and digital prescriptions
              into one simple experience.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/doctors"
                className="h-11 px-6 rounded-full bg-[#0B1F44] hover:bg-[#132E5E] text-white text-[14px] font-medium inline-flex items-center gap-2 shadow-[0_1px_2px_rgba(11,31,68,0.22),inset_0_1px_0_rgba(255,255,255,0.16)] transition-all"
              >
                <span>Find a specialist</span>
                <Icon name="ph:arrow-right" size={16} />
              </Link>
              <Link
                to="/contact"
                className="h-11 px-6 rounded-full bg-[#FFFFFF] border border-[rgba(11,31,68,0.16)] hover:border-[#0B1F44] text-[#0B1F44] text-[14px] font-medium inline-flex items-center transition-colors"
              >
                Contact support
              </Link>
            </div>
          </BlurFade>

          <BlurFade inView={false} delay={0.08} className="lg:col-span-5">
            <ImagePlaceholder slotId="about-facility" className="rounded-[20px] w-full" />
          </BlurFade>
        </div>
      </section>

      {/* Full-bleed Care Commitments Band */}
      <section className="bg-[#F7F8FA] border-t border-[rgba(11,31,68,0.06)] py-16 sm:py-24">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8">
          <BlurFade className="max-w-[580px] mb-12">
            <h2 className="detent-display text-[36px] sm:text-[48px] text-[#0B1F44]">
              What to expect.
              <br />
              <span className="text-[#737C8C]">On every single visit.</span>
            </h2>
          </BlurFade>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {CARE_COMMITMENTS.map((item) => (
              <div
                key={item.title}
                className="rounded-[18px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] p-7 space-y-3"
              >
                <Icon name={item.icon} size={24} className="text-[#2563EB]" />
                <h3 className="text-[19px] font-semibold text-[#0B1F44] tracking-[-0.02em]">
                  {item.title}
                </h3>
                <p className="text-[14.5px] text-[#526071] leading-7">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
