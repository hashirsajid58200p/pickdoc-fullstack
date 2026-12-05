import { addCollection, Icon as IconifyIcon } from '@iconify/react';
import { cn } from '@/lib/utils';
import { PHOSPHOR_SUBSET } from './phosphorIcons';

// Pre-register offline Phosphor subset so icons render on first paint with zero CDN delay
addCollection(PHOSPHOR_SUBSET);

interface IconProps {
  /** Strictly Phosphor (`ph:*`) icons from Iconify */
  name: `ph:${string}`;
  size?: 14 | 16 | 18 | 20 | 24;
  className?: string;
}

export function Icon({ name, size = 16, className }: IconProps) {
  return (
    <IconifyIcon
      icon={name}
      width={size}
      height={size}
      aria-hidden="true"
      className={cn('shrink-0 inline-block', className)}
    />
  );
}
