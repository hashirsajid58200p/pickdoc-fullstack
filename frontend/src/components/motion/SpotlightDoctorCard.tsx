import { useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { cn, formatCurrency } from '@/lib/utils';
import type { Doctor } from '@/types/api';

/**
 * Detent-bezel recessed double-frame physician card with clean 4:5 portrait,
 * restrained light pointer sheen, and sharp typographic hierarchy.
 */
export function SpotlightDoctorCard({
  doctor,
  className,
}: {
  doctor: Doctor;
  className?: string;
}) {
  const [spot, setSpot] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const handleMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setSpot({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  const hasVideo = (doctor.modes ?? []).includes('ONLINE');
  const hasClinic = (doctor.modes ?? []).includes('IN_CLINIC');
  const modeSummary =
    hasClinic && hasVideo
      ? 'In-clinic & Video'
      : hasVideo
        ? 'Video visits'
        : 'In-clinic visits';

  return (
    <div className={cn('detent-well p-1.5 h-full', className)}>
      <article
        onMouseMove={handleMove}
        onMouseLeave={() => setSpot((prev) => ({ ...prev, active: false }))}
        className="group relative h-full flex flex-col bg-[#FFFFFF] rounded-[14px] border border-[rgba(11,31,68,0.07)] overflow-hidden shadow-[0_1px_2px_rgba(11,31,68,0.04)] hover:border-[rgba(11,31,68,0.2)] hover:shadow-[0_12px_28px_rgba(11,31,68,0.08)] transition-[border-color,box-shadow,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      >
        {/* Subtle light-mode pointer sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: spot.active ? 1 : 0,
            background: `radial-gradient(300px circle at ${spot.x}px ${spot.y}px, rgba(37, 99, 235, 0.045), transparent 72%)`,
          }}
        />

        {/* Portrait frame (preserves existing doctor-portrait-*.webp via ImagePlaceholder) */}
        <Link to={`/doctors/${doctor.slug}`} className="block relative overflow-hidden bg-[#F2F3F5]">
          <ImagePlaceholder
            slotId={doctor.imageSlotId}
            src={doctor.avatarUrl}
            alt={doctor.name}
            className="w-full rounded-none border-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
          />
          {doctor.ratingCount > 0 && (
            <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFFFF]/95 backdrop-blur-sm border border-[rgba(11,31,68,0.08)] text-[12px] font-semibold text-[#0B1F44] tabular-nums shadow-sm">
              <Icon name="ph:star-fill" size={14} className="text-[#2563EB]" />
              <span>{doctor.ratingAvg.toFixed(1)}</span>
            </div>
          )}
        </Link>

        {/* Content */}
        <div className="relative flex-1 flex flex-col p-5">
          <p className="text-[12px] font-medium text-[#2563EB]">{doctor.speciality}</p>

          <Link to={`/doctors/${doctor.slug}`} className="mt-1 block">
            <h3 className="text-[17.5px] font-semibold text-[#0B1F44] tracking-[-0.02em] leading-snug group-hover:text-[#132E5E] transition-colors truncate">
              {doctor.name}
            </h3>
          </Link>

          <p className="text-[13px] text-[#737C8C] mt-0.5 truncate">{doctor.degree}</p>

          <div className="mt-3.5 space-y-1.5 text-[12.5px] text-[#526071]">
            <p className="flex items-center gap-1.5">
              <Icon name="ph:map-pin" size={14} className="text-[#737C8C] shrink-0" />
              <span className="truncate">
                {doctor.clinicAddress.city} — {doctor.experienceYears} yrs experience
              </span>
            </p>
            <p className="flex items-center gap-1.5">
              <Icon
                name={hasVideo ? 'ph:video-camera' : 'ph:hospital'}
                size={14}
                className="text-[#737C8C] shrink-0"
              />
              <span>{modeSummary}</span>
            </p>
          </div>

          <div className="mt-auto pt-4 border-t border-[rgba(11,31,68,0.07)] flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-[#737C8C]">Consultation</p>
              <p className="text-[16px] font-semibold text-[#0B1F44] tabular-nums leading-tight">
                {formatCurrency(doctor.minFee ?? 0)}
              </p>
            </div>
            <Link
              to={`/doctors/${doctor.slug}`}
              className="h-9 px-4 rounded-full bg-[#0B1F44] text-white text-[13px] font-medium inline-flex items-center gap-1.5 shadow-[0_1px_2px_rgba(11,31,68,0.2),inset_0_1px_0_rgba(255,255,255,0.14)] hover:bg-[#132E5E] transition-all"
            >
              <span>Book</span>
              <Icon
                name="ph:arrow-right"
                size={14}
                className="transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}
