import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { triggerCommandPalette } from '@/components/motion/CommandPalette';
import { SearchBorderBeam } from '@/components/motion/HeroAmbientCanvas';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { formatCurrency } from '@/lib/utils';
import type { Doctor } from '@/types/api';

const QUICK_JUMPS = [
  { label: 'Cardiology', to: '/doctors?speciality=Cardiology' },
  { label: 'Dermatology', to: '/doctors?speciality=Dermatology' },
  { label: 'Pediatrics', to: '/doctors?speciality=Pediatrics' },
  { label: 'Video visits', to: '/doctors?mode=ONLINE' },
];

interface HeroInstantSearchProps {
  doctors: Doctor[];
}

export function HeroInstantSearch({ doctors }: HeroInstantSearchProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const trimmed = query.trim().toLowerCase();

  const matches = useMemo(() => {
    if (!trimmed) return [];
    return doctors
      .filter(
        (doc) =>
          doc.name.toLowerCase().includes(trimmed) ||
          doc.speciality.toLowerCase().includes(trimmed) ||
          doc.clinicAddress.city.toLowerCase().includes(trimmed) ||
          doc.about.toLowerCase().includes(trimmed),
      )
      .slice(0, 4);
  }, [doctors, trimmed]);

  const showPopover = focused && trimmed.length > 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFocused(false);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    const qs = params.toString();
    navigate(qs ? `/doctors?${qs}` : '/doctors');
  };

  return (
    <div ref={containerRef} className="relative max-w-[660px] mx-auto">
      <div className="relative">
        <SearchBorderBeam />
        <form
          onSubmit={handleSubmit}
          role="search"
          aria-label="Search physicians and specialties"
          className="relative bg-[#FFFFFF] rounded-[16px] border border-white/25 shadow-[0_24px_60px_rgba(4,12,30,0.45)] p-1.5 text-left flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <div className="flex-1 flex items-center gap-2.5 px-3.5 h-11 rounded-[11px] bg-[#F5F7FA] focus-within:bg-[#FFFFFF] focus-within:ring-2 focus-within:ring-[#2563EB]/25 transition-all min-w-0">
            <Icon name="ph:magnifying-glass" size={16} className="text-[#737C8C] shrink-0" />
            <input
              type="search"
              value={query}
              onFocus={() => setFocused(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setFocused(true);
              }}
              placeholder="Search doctor, specialty, or city..."
              aria-label="Search doctor, specialty, or city"
              className="w-full bg-transparent text-[14.5px] text-[#0B1F44] placeholder:text-[#737C8C] focus:outline-none clinical-caret"
            />
            <button
              type="button"
              onClick={triggerCommandPalette}
              title="Open command palette (⌘K)"
              className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-[6px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.1)] text-[11px] font-medium text-[#737C8C] hover:text-[#0B1F44] shrink-0 cursor-pointer"
            >
              ⌘K
            </button>
          </div>

          <button
            type="submit"
            className="h-11 px-5 rounded-[11px] bg-[#0B1F44] hover:bg-[#132E5E] text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 shadow-[0_1px_2px_rgba(11,31,68,0.28),inset_0_1px_0_rgba(255,255,255,0.16)] transition-all active:scale-[0.985] cursor-pointer shrink-0"
          >
            <span>Find doctors</span>
            <Icon name="ph:arrow-right" size={16} />
          </button>
        </form>
      </div>

      {/* Live Instant Results Dropdown */}
      <AnimatePresence>
        {showPopover && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 right-0 mt-2 rounded-[16px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.12)] shadow-[0_24px_64px_rgba(4,12,30,0.36)] overflow-hidden z-40 text-left"
          >
            {matches.length === 0 ? (
              <div className="px-4 py-5 flex items-center justify-between gap-3">
                <p className="text-[13.5px] text-[#526071]">
                  No direct match for &ldquo;{query.trim()}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => navigate(`/doctors?q=${encodeURIComponent(query.trim())}`)}
                  className="text-[13px] font-medium text-[#2563EB] hover:underline cursor-pointer shrink-0"
                >
                  Search full directory →
                </button>
              </div>
            ) : (
              <div className="p-1.5 divide-y divide-[rgba(11,31,68,0.05)]">
                {matches.map((doc) => (
                  <Link
                    key={doc._id}
                    to={`/doctors/${doc.slug}`}
                    onClick={() => setFocused(false)}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[11px] hover:bg-[#F5F7FA] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ImagePlaceholder
                        slotId={doc.imageSlotId}
                        src={doc.avatarUrl}
                        alt={doc.name}
                        compact
                        className="w-10 h-10 rounded-full border-0 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[#0B1F44] truncate">
                          {doc.name}
                        </p>
                        <p className="text-[12.5px] text-[#737C8C] truncate">
                          {doc.speciality} · {doc.clinicAddress.city}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {doc.minFee != null && (
                        <span className="text-[13px] font-semibold text-[#0B1F44] tabular-nums">
                          {formatCurrency(doc.minFee)}
                        </span>
                      )}
                      <span className="text-[12px] font-medium text-[#2563EB]">Book →</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clean one-click specialty shortcuts */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {QUICK_JUMPS.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/16 backdrop-blur-md text-[12.5px] font-medium text-white/90 hover:text-white transition-colors"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
