import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils';

interface PatientQuote {
  id: string;
  avatar: string;
  name: string;
  specialty: string;
  doctor: string;
  quote: string;
}

const PATIENT_QUOTES: PatientQuote[] = [
  {
    id: 'sarah',
    avatar: '/images/patient-avatar-01.webp',
    name: 'Sarah Rahman',
    specialty: 'Cardiology',
    doctor: 'Dr. Nadia Farooq',
    quote: 'Booked my cardiology visit in thirty seconds with zero paperwork at the desk.',
  },
  {
    id: 'daniel',
    avatar: '/images/patient-avatar-02.webp',
    name: 'Daniel Kim',
    specialty: 'Dermatology',
    doctor: 'Dr. Claire Bennett',
    quote: 'Joined my follow-up from my laptop and had my signed PDF prescription two minutes later.',
  },
  {
    id: 'ayesha',
    avatar: '/images/patient-avatar-03.webp',
    name: 'Ayesha Siddiqui',
    specialty: 'Pediatrics',
    doctor: 'Dr. Hannah Lindqvist',
    quote: 'Uploaded our lab report ahead of time — the doctor already reviewed it before we arrived.',
  },
  {
    id: 'marcus',
    avatar: '/images/patient-avatar-04.webp',
    name: 'Marcus Torres',
    specialty: 'Orthopedics',
    doctor: 'Dr. Rajesh Patel',
    quote: 'Rescheduled in two clicks when work ran late — no phone hold music.',
  },
  {
    id: 'elena',
    avatar: '/images/patient-avatar-05.webp',
    name: 'Elena Vance',
    specialty: 'Neurology',
    doctor: 'Dr. Omar Qureshi',
    quote: 'The browser video room opened right on time with nothing extra to install.',
  },
  {
    id: 'omar',
    avatar: '/images/patient-avatar-06.webp',
    name: 'Omar Hassan',
    specialty: 'General Medicine',
    doctor: 'Dr. Daniel Cho',
    quote: 'Clear doctor profiles, upfront fees, and all my prescriptions in one place.',
  },
];

/**
 * Clean editorial testimonial stage paired with a minimal circular avatar-only selector dock.
 * Zero redundant badges or duplicated names.
 */
export function InteractiveTestimonials() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = PATIENT_QUOTES[activeIndex];

  return (
    <div className="max-w-[760px] mx-auto text-center space-y-8">
      <div className="min-h-[126px] sm:min-h-[132px] flex flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            <div
              className="inline-flex items-center justify-center gap-0.5 text-[#2563EB]"
              aria-label="5 out of 5 stars"
            >
              {Array.from({ length: 5 }).map((_, i) => (
                <Icon key={i} name="ph:star-fill" size={16} />
              ))}
            </div>

            <blockquote className="text-[21px] sm:text-[26px] font-normal tracking-[-0.025em] leading-[1.35] text-[#0B1F44]">
              &ldquo;{current.quote}&rdquo;
            </blockquote>

            <p className="text-[14px] text-[#526071]">
              <strong className="font-semibold text-[#0B1F44]">{current.name}</strong>
              <span className="text-[#94A3B8] mx-2">—</span>
              <span>
                {current.specialty} with {current.doctor}
              </span>
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Pure circular avatar-only dock — click any avatar to read their visit note */}
      <div
        role="tablist"
        aria-label="Select patient review"
        className="inline-flex items-center justify-center gap-3 sm:gap-4 px-4 py-3 rounded-full bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] shadow-[0_8px_24px_rgba(11,31,68,0.05)]"
      >
        {PATIENT_QUOTES.map((item, idx) => {
          const active = idx === activeIndex;
          return (
            <motion.button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`Read review by ${item.name}`}
              title={item.name}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => setActiveIndex(idx)}
              className={cn(
                'relative rounded-full transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2',
                active
                  ? 'ring-2 ring-[#2563EB] ring-offset-2 scale-110 shadow-[0_8px_18px_rgba(37,99,235,0.24)]'
                  : 'opacity-55 hover:opacity-100',
              )}
            >
              <img
                src={item.avatar}
                alt={item.name}
                loading="lazy"
                decoding="async"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-cover block"
              />
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
