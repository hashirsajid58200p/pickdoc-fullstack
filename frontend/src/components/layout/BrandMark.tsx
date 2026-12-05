import { Link } from 'react-router-dom';
import { BRAND } from '@/config/brand.config';

export function BrandMark({ to = '/' }: { to?: string }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2.5 text-[#0F172A] hover:opacity-90 transition-opacity"
    >
      <span className="w-7 h-7 rounded-[7px] bg-[#102A5C] inline-flex items-center justify-center shrink-0">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <path d="M5.75 1.5H8.25V5.75H12.5V8.25H8.25V12.5H5.75V8.25H1.5V5.75H5.75V1.5Z" fill="#FFFFFF" />
        </svg>
      </span>
      <span className="text-[16px] font-semibold tracking-[-0.01em] text-[#0F172A]">
        {BRAND.name}
      </span>
    </Link>
  );
}
