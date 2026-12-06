import { motion } from 'motion/react';
import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';

export interface SlideNavItem {
  to: string;
  label: string;
}

/**
 * Hover.dev (Slide Tabs) & 21st.dev (Motion Navigation Menu) inspired
 * navigation bar with a gliding soft tint indicator pill.
 */
export function SlideNav({
  items,
  variant = 'default',
  className,
}: {
  items: SlideNavItem[];
  variant?: 'default' | 'inverted';
  className?: string;
}) {
  const { pathname } = useLocation();
  const [hoveredPath, setHoveredPath] = useState<string | null>(null);
  const inverted = variant === 'inverted';

  return (
    <nav
      aria-label="Main navigation"
      onMouseLeave={() => setHoveredPath(null)}
      className={cn('relative inline-flex items-center gap-1', className)}
    >
      {items.map((item) => {
        const isActive =
          item.to === '/'
            ? pathname === '/'
            : pathname === item.to || pathname.startsWith(`${item.to}/`);
        const showPill = hoveredPath ? hoveredPath === item.to : isActive;

        return (
          <NavLink
            key={item.to}
            to={item.to}
            onMouseEnter={() => setHoveredPath(item.to)}
            className={cn(
              'relative z-10 px-3.5 py-2 rounded-full text-[14px] font-medium transition-colors duration-150',
              inverted
                ? isActive
                  ? 'text-white'
                  : 'text-white/80 hover:text-white'
                : isActive
                  ? 'text-[#0B1F44]'
                  : 'text-[#475569] hover:text-[#0B1F44]',
            )}
          >
            {showPill && (
              <motion.span
                layoutId="pickdoc-slide-nav-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className={cn(
                  'absolute inset-0 -z-10 rounded-full',
                  inverted ? 'bg-white/14 backdrop-blur-sm' : 'bg-[#EEF3FA]',
                )}
              />
            )}
            {item.label}
          </NavLink>
        );
      })}
    </nav>
  );
}
