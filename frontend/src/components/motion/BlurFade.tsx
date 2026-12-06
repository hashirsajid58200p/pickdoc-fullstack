import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface BlurFadeProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  yOffset?: number;
  inView?: boolean;
}

/**
 * Calm directional blur-to-crisp entrance inspired by Magic UI (Blur Fade)
 * and React Bits (Animated Content). Uses clinical ease-out curve and respects reduced motion.
 */
export function BlurFade({
  children,
  className,
  delay = 0,
  duration = 0.45,
  yOffset = 12,
  inView = true,
}: BlurFadeProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const initial = { opacity: 0, y: yOffset, filter: 'blur(5px)' };
  const visible = { opacity: 1, y: 0, filter: 'blur(0px)' };

  return (
    <motion.div
      initial={initial}
      {...(inView
        ? {
            whileInView: visible,
            viewport: { once: true, amount: 0.02 },
          }
        : { animate: visible })}
      transition={{
        duration,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
}
