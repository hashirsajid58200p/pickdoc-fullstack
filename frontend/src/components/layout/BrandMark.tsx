import { Link } from 'react-router-dom';
import { BRAND } from '@/config/brand.config';
import { cn } from '@/lib/utils';

interface BrandMarkProps {
  to?: string;
  size?: 'sm' | 'md';
  variant?: 'default' | 'inverted';
  className?: string;
}

export function BrandMark({
  to = '/',
  size = 'md',
  variant = 'default',
  className,
}: BrandMarkProps) {
  const inverted = variant === 'inverted';

  return (
    <Link
      to={to}
      aria-label={BRAND.name}
      className={cn(
        'inline-flex items-center select-none hover:opacity-90 transition-opacity shrink-0',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex items-baseline font-semibold leading-none tracking-[-0.035em] transition-colors duration-200',
          inverted ? 'text-white' : 'text-[#0A1931]',
          size === 'sm' ? 'text-[19px]' : 'text-[21px]',
        )}
      >
        <span>P</span>
        <svg
          viewBox="0 0 11 20"
          className="inline-block w-[0.52em] h-[0.96em] align-baseline mx-[0.015em] shrink-0"
          fill="none"
          aria-hidden="true"
        >
          {/* Flat Swiss clinical cross crowning the accented i-stem */}
          <rect
            x="4.3"
            y="0.4"
            width="2.4"
            height="7.0"
            rx="0.45"
            fill={inverted ? '#FFFFFF' : '#0B1F44'}
          />
          <rect
            x="2.0"
            y="2.7"
            width="7.0"
            height="2.4"
            rx="0.45"
            fill={inverted ? '#FFFFFF' : '#0B1F44'}
          />
          {/* Clinical blue i-stem aligned flush to text baseline */}
          <rect
            x="4.15"
            y="9.1"
            width="2.7"
            height="10.9"
            rx="0.55"
            fill={inverted ? '#93C5FD' : '#1D4ED8'}
          />
        </svg>
        <span>ck</span>
        <span className={inverted ? 'text-white/90' : 'text-[#102A5C]'}>doc</span>
      </span>
    </Link>
  );
}
