import { useQuery } from '@tanstack/react-query';
import { useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { BlurFade } from '@/components/motion/BlurFade';
import { ClinicalAccordion, type AccordionEntry } from '@/components/motion/ClinicalAccordion';
import { ClinicalBentoGrid } from '@/components/motion/ClinicalBentoGrid';
import { DotMatrixWord } from '@/components/motion/DotMatrixText';
import { HeroAmbientCanvas } from '@/components/motion/HeroAmbientCanvas';
import { HeroInstantSearch } from '@/components/motion/HeroInstantSearch';
import { InteractiveTestimonials } from '@/components/motion/InteractiveTestimonials';
import { LiveCareTriageSection } from '@/components/motion/LiveCareTriageSection';
import { PortalExplorerSection } from '@/components/motion/PortalExplorerSection';
import { SpotlightDoctorCard } from '@/components/motion/SpotlightDoctorCard';
import { Skeleton } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { api } from '@/lib/api';
import type { Doctor } from '@/types/api';

const FAQ_ITEMS: AccordionEntry[] = [
  {
    id: 'video-visits',
    question: 'How do browser video consultations work?',
    answer:
      'Choose any specialist offering online visits. An appointment-scoped video room opens directly inside Pickdoc alongside your visit notes, lab reports, and prescriptions.',
  },
  {
    id: 'reschedule',
    question: 'Can I reschedule or export appointments to my calendar?',
    answer:
      'Yes. Reschedule or cancel directly from My Appointments within the physician’s notice window, and download standard .ics invites for Google, Apple, or Outlook Calendar.',
  },
  {
    id: 'payment',
    question: 'Are consultation fees shown upfront?',
    answer:
      'Every consultation type displays its duration and exact price before you confirm. Pay securely by card through Stripe or choose pay-at-clinic where supported.',
  },
  {
    id: 'prescriptions',
    question: 'How do digital prescriptions and lab uploads work?',
    answer:
      'Physicians issue structured, signed A4 PDF prescriptions immediately after visits with a public verification code. Lab reports you upload stay privately scoped to your treating doctor.',
  },
];

const FALLBACK_AVATARS = [
  { _id: '1', slug: 'dr-nadia-farooq', name: 'Dr. Nadia Farooq', imageSlotId: 'doctor-portrait-01' },
  { _id: '2', slug: 'dr-claire-bennett', name: 'Dr. Claire Bennett', imageSlotId: 'doctor-portrait-03' },
  { _id: '3', slug: 'dr-omar-qureshi', name: 'Dr. Omar Qureshi', imageSlotId: 'doctor-portrait-04' },
  { _id: '4', slug: 'dr-hannah-lindqvist', name: 'Dr. Hannah Lindqvist', imageSlotId: 'doctor-portrait-05' },
  { _id: '5', slug: 'dr-marcus-reed', name: 'Dr. Marcus Reed', imageSlotId: 'doctor-portrait-08' },
];

export function HomePage() {
  const [heroPointer, setHeroPointer] = useState({ x: 0, y: 0, active: false });

  const handleHeroPointerMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setHeroPointer({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  const { data: doctorsData, isLoading: doctorsLoading } = useQuery({
    queryKey: ['home-all-doctors'],
    retry: 0,
    queryFn: async () => {
      const res = await api.get('/doctors', { params: { sort: 'rating', limit: 12 } });
      return res.data.data as {
        items: Doctor[];
        pagination: { total: number };
      };
    },
  });

  const allDoctors = doctorsData?.items ?? [];
  const featuredDoctors = allDoctors.slice(0, 4);
  const avatarStripDoctors = allDoctors.length > 0 ? allDoctors.slice(0, 5) : FALLBACK_AVATARS;

  return (
    <div className="bg-[#FFFFFF]">
      {/* SECTION 1: FULL-VIEWPORT 100svh WEBGL SILK HERO — Seamless behind transparent navbar */}
      <section
        onMouseMove={handleHeroPointerMove}
        onMouseLeave={() => setHeroPointer((p) => ({ ...p, active: false }))}
        className="relative bg-[#07152E] text-white overflow-hidden min-h-[100svh] flex flex-col justify-center"
      >
        <HeroAmbientCanvas pointer={heroPointer} />

        <div className="relative z-10 w-full max-w-[1240px] mx-auto px-5 sm:px-8 pt-20 pb-12">
          <div className="max-w-[780px] mx-auto text-center">
            <BlurFade inView={false} duration={0.35}>
              <Link
                to="/verify"
                className="group inline-flex items-center gap-2 px-2 py-1 pr-3.5 rounded-full bg-white/10 hover:bg-white/16 border border-white/18 backdrop-blur-md text-[12.5px] text-white/90 transition-colors mb-6"
              >
                <span className="px-2 py-0.5 rounded-full bg-white text-[#0B1F44] text-[10.5px] font-semibold whitespace-nowrap shrink-0">
                  Live
                </span>
                <span>Video visits, signed PDF prescriptions &amp; public Rx verification</span>
                <Icon
                  name="ph:arrow-up-right"
                  size={14}
                  className="text-white/70 group-hover:text-white transition-colors shrink-0"
                />
              </Link>
            </BlurFade>

            <BlurFade inView={false} delay={0.04} duration={0.4}>
              <h1 className="detent-display text-[44px] sm:text-[60px] lg:text-[70px] text-white drop-shadow-[0_2px_18px_rgba(6,17,42,0.35)]">
                Healthcare that feels
                <br />
                <span className="text-white/65">truly </span>
                <DotMatrixWord text="effortless." theme="dark" />
              </h1>
            </BlurFade>

            <BlurFade inView={false} delay={0.08} duration={0.45}>
              <p className="text-[16px] sm:text-[18px] text-white/80 mt-4">
                Board-certified care in your local timezone — online or in clinic.
              </p>
            </BlurFade>

            {/* Single Clean Instant Live Search Bar + Quick Jumps */}
            <BlurFade inView={false} delay={0.12} duration={0.45} className="relative z-30 mt-8">
              <HeroInstantSearch doctors={allDoctors} />
            </BlurFade>

            {/* Clean Circular Physician Trust Strip — Zero Toy Counts */}
            <BlurFade inView={false} delay={0.18} duration={0.45}>
              <div className="mt-8 flex items-center justify-center gap-3">
                <div className="flex items-center -space-x-2">
                  {avatarStripDoctors.map((doc) => (
                    <Link
                      key={doc._id}
                      to={`/doctors/${doc.slug}`}
                      title={doc.name}
                      className="block rounded-full ring-2 ring-white/80 hover:z-10 hover:scale-105 transition-transform"
                    >
                      <ImagePlaceholder
                        slotId={doc.imageSlotId}
                        alt={doc.name}
                        compact
                        priority
                        className="w-9 h-9 rounded-full border-0"
                      />
                    </Link>
                  ))}
                </div>
                <p className="text-[13.5px] text-white/80">
                  Board-certified specialists accepting visits this week
                </p>
              </div>
            </BlurFade>
          </div>
        </div>
      </section>

      {/* SECTION 2: INTERACTIVE CARE TRIAGE & REAL-TIME SLOT EXPLORER */}
      <section className="bg-[#FFFFFF] py-16 sm:py-24">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8">
          <BlurFade className="max-w-[620px] mb-10 sm:mb-12">
            <h2 className="detent-display text-[32px] sm:text-[44px] text-[#0B1F44]">
              Pick what brings you in.{' '}
              <span className="text-[#737C8C]">See real open times.</span>
            </h2>
          </BlurFade>

          <LiveCareTriageSection doctors={allDoctors} />
        </div>
      </section>

      {/* SECTION 3: FEATURED SPECIALISTS DIRECTORY STRIP */}
      <section className="bg-[#F7F8FA] border-y border-[rgba(11,31,68,0.06)] py-16 sm:py-24">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-10 sm:mb-12">
            <BlurFade className="max-w-[600px]">
              <h2 className="detent-display text-[32px] sm:text-[44px] text-[#0B1F44]">
                Meet our specialists.{' '}
                <span className="text-[#737C8C]">Upfront fees, verified profiles.</span>
              </h2>
            </BlurFade>

            <Link
              to="/doctors"
              className="h-10 px-5 rounded-full bg-[#FFFFFF] border border-[rgba(11,31,68,0.16)] hover:border-[#0B1F44] text-[13.5px] font-medium text-[#0B1F44] inline-flex items-center gap-2 transition-colors w-fit shrink-0"
            >
              <span>Browse all specialists</span>
              <Icon name="ph:arrow-right" size={14} />
            </Link>
          </div>

          {doctorsLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="detent-well p-1.5">
                  <div className="bg-[#FFFFFF] rounded-[14px] p-4 space-y-3">
                    <Skeleton className="w-full aspect-[4/5]" />
                    <Skeleton className="w-1/2 h-4" />
                    <Skeleton className="w-3/4 h-5" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {featuredDoctors.map((doc) => (
                <SpotlightDoctorCard key={doc._id} doctor={doc} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 4: CLINICAL INFRASTRUCTURE BENTO GRID */}
      <section className="bg-[#FFFFFF] py-16 sm:py-24">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8">
          <BlurFade className="max-w-[640px] mb-10 sm:mb-12">
            <h2 className="detent-display text-[32px] sm:text-[44px] text-[#0B1F44]">
              Built for real clinical care.{' '}
              <span className="text-[#737C8C]">Not just a booking form.</span>
            </h2>
          </BlurFade>

          <ClinicalBentoGrid />
        </div>
      </section>

      {/* SECTION 5: THREE PORTALS, ONE LIVE PLATFORM (DARK CONTRAST BAND) */}
      <section className="bg-[#0B1F44] text-white py-16 sm:py-24">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8">
          <BlurFade className="text-center max-w-[640px] mx-auto mb-10 sm:mb-12">
            <h2 className="detent-display text-[32px] sm:text-[44px] text-white">
              Three portals. One platform.
              <br />
              <span className="text-white/60">Explore every role live.</span>
            </h2>
          </BlurFade>

          <PortalExplorerSection />
        </div>
      </section>

      {/* SECTION 6: CLEAN PATIENT STORIES — AVATAR-ONLY DOCK */}
      <section className="bg-[#F7F8FA] border-b border-[rgba(11,31,68,0.06)] py-16 sm:py-24">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8">
          <BlurFade className="text-center max-w-[600px] mx-auto mb-10 sm:mb-12">
            <h2 className="detent-display text-[32px] sm:text-[44px] text-[#0B1F44]">
              Patients write about their visits.
              <br />
              <span className="text-[#737C8C]">We kept a few.</span>
            </h2>
          </BlurFade>

          <InteractiveTestimonials />
        </div>
      </section>

      {/* SECTION 7: CONCISE ACCURATE FAQ */}
      <section className="bg-[#FFFFFF] py-16 sm:py-24">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8">
          <BlurFade className="text-center max-w-[520px] mx-auto mb-10 sm:mb-12">
            <h2 className="detent-display text-[32px] sm:text-[44px] text-[#0B1F44]">
              Questions. <span className="text-[#737C8C]">Before you book.</span>
            </h2>
          </BlurFade>

          <div className="max-w-[740px] mx-auto">
            <ClinicalAccordion items={FAQ_ITEMS} />
          </div>
        </div>
      </section>

      {/* CLOSING CONVERSION BAND */}
      <section className="bg-[#0B1F44] text-white py-16 sm:py-20">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 text-center">
          <div className="max-w-[560px] mx-auto">
            <h2 className="detent-display text-[32px] sm:text-[44px] text-white">
              Book your visit this week.
              <br />
              <span className="text-white/60">Skip the waiting room.</span>
            </h2>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/doctors"
                className="h-11 px-6 rounded-full bg-[#FFFFFF] hover:bg-[#EEF2F7] text-[#0B1F44] text-[14px] font-medium inline-flex items-center gap-2 transition-colors"
              >
                <span>Find a doctor</span>
                <Icon name="ph:arrow-right" size={16} />
              </Link>
              <Link
                to="/verify"
                className="h-11 px-6 rounded-full border border-white/25 hover:bg-white/10 text-white text-[14px] font-medium inline-flex items-center transition-colors"
              >
                Verify a prescription
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
