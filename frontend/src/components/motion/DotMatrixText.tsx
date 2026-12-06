import { useReducedMotion } from 'motion/react';
import { useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/utils';

interface DotPoint {
  x: number;
  y: number;
  normX: number;
  normY: number;
  phase: number;
}

/**
 * True animated dot-matrix word renderer:
 * Samples the real rendered font glyphs onto a precision dot grid and animates
 * every individual dot with a staggered assembly entrance, continuous diagonal
 * cobalt-blue LED wave shimmer, and interactive pointer ripple.
 */
export function DotMatrixWord({
  text,
  theme = 'light',
  className,
}: {
  text: string;
  theme?: 'light' | 'dark';
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    let rafId = 0;
    let dots: DotPoint[] = [];
    let cssW = 0;
    let cssH = 0;
    let baseRadius = 1.25;
    let startTime = performance.now();

    const buildDots = () => {
      const rect = wrapper.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return;

      const style = window.getComputedStyle(wrapper);
      const fontSize = parseFloat(style.fontSize) || 60;
      const fontFamily = style.fontFamily || '"Plus Jakarta Sans", sans-serif';
      const letterSpacing = style.letterSpacing || '0px';
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Measure actual rendered glyph width with identical weight & letterSpacing
      const measureCanvas = document.createElement('canvas');
      const mctx = measureCanvas.getContext('2d');
      let measuredW = rect.width;
      if (mctx) {
        mctx.font = `500 ${fontSize}px ${fontFamily}`;
        if ('letterSpacing' in mctx) {
          (mctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = letterSpacing;
        }
        measuredW = mctx.measureText(text).width;
      }

      cssW = Math.ceil(Math.max(rect.width, measuredW) + 12);
      cssH = Math.ceil(rect.height + 6);

      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;

      // Offscreen rasterization to sample real glyph pixels
      const off = document.createElement('canvas');
      off.width = cssW;
      off.height = cssH;
      const octx = off.getContext('2d');
      if (!octx) return;

      octx.clearRect(0, 0, cssW, cssH);
      octx.fillStyle = '#000000';
      octx.font = `500 ${fontSize}px ${fontFamily}`;
      if ('letterSpacing' in octx) {
        (octx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = letterSpacing;
      }
      octx.textBaseline = 'alphabetic';
      const baselineY = Math.round(rect.height * 0.82);
      octx.fillText(text, 2, baselineY);

      const img = octx.getImageData(0, 0, cssW, cssH).data;
      const step = fontSize >= 54 ? 2.9 : fontSize >= 42 ? 2.6 : 2.3;
      baseRadius = step * 0.36;

      const sampled: DotPoint[] = [];
      for (let y = 1; y < cssH - 1; y += step) {
        const py = Math.round(y);
        for (let x = 1; x < cssW - 1; x += step) {
          const px = Math.round(x);
          const alpha = img[(py * cssW + px) * 4 + 3];
          if (alpha > 90) {
            sampled.push({
              x,
              y,
              normX: x / cssW,
              normY: y / cssH,
              phase: (x * 0.045 + y * 0.03) % (Math.PI * 2),
            });
          }
        }
      }

      dots = sampled;
      startTime = performance.now();
    };

    const drawFrame = (now: number) => {
      const ctx = canvas.getContext('2d');
      if (!ctx || dots.length === 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const elapsed = (now - startTime) / 1000;
      const waveCenter = ((elapsed * 0.52) % 1.8) - 0.35; // Periodic sweeping highlight wave
      const ptr = pointerRef.current;

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];

        // Staggered left-to-right assembly entrance on initial load
        let appear = 1;
        if (!prefersReducedMotion) {
          const delay = d.normX * 0.42;
          appear = Math.max(0, Math.min(1, (elapsed - delay) / 0.28));
          // Smooth ease-out
          appear = 1 - Math.pow(1 - appear, 3);
        }
        if (appear <= 0.02) continue;

        // Traveling diagonal shimmer wave + subtle breathing per dot
        const diagPos = d.normX * 0.85 + d.normY * 0.15;
        const distToWave = Math.abs(diagPos - waveCenter);
        const waveBoost = prefersReducedMotion
          ? 0
          : Math.max(0, 1 - distToWave / 0.18);
        const twinkle = prefersReducedMotion
          ? 0
          : 0.5 + 0.5 * Math.sin(elapsed * 2.6 + d.phase);

        // Pointer proximity interactive ripple
        let pointerBoost = 0;
        if (!prefersReducedMotion && ptr.active) {
          const dx = d.x - ptr.x;
          const dy = d.y - ptr.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 42) {
            pointerBoost = 1 - dist / 42;
          }
        }

        const energy = Math.min(1, waveBoost * 0.9 + pointerBoost * 1.1);
        const radius = baseRadius * appear * (0.86 + twinkle * 0.14 + energy * 0.32);

        // Theme-adaptive dot color: cobalt on light surfaces, luminous sky-white on dark navy silk
        const r =
          theme === 'dark' ? Math.round(147 + energy * 108) : Math.round(37 + energy * 59);
        const g =
          theme === 'dark' ? Math.round(197 + energy * 58) : Math.round(99 + energy * 68);
        const b =
          theme === 'dark' ? Math.round(253 + energy * 2) : Math.round(235 + energy * 18);
        const alpha = Math.min(1, (0.82 + twinkle * 0.14 + energy * 0.2) * appear);

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const init = () => {
      buildDots();
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(drawFrame);
    };

    // Wait for webfont ready so glyph sampling uses Plus Jakarta Sans accurately
    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(init);
    } else {
      init();
    }

    const observer = new ResizeObserver(() => {
      buildDots();
      if (prefersReducedMotion) drawFrame(performance.now());
    });
    observer.observe(wrapper);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [text, theme, prefersReducedMotion]);

  return (
    <span
      ref={wrapperRef}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          active: true,
        };
      }}
      onMouseLeave={() => {
        pointerRef.current.active = false;
      }}
      className={cn('relative inline-block align-baseline select-none cursor-default', className)}
    >
      {/* Accessible real text preserving exact inline layout metrics */}
      <span className="invisible font-medium">{text}</span>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute left-0 top-0 pointer-events-none"
      />
    </span>
  );
}

/**
 * Oversized editorial stippled dot-matrix footer brand watermark.
 */
export function DotMatrixWatermark({
  text = 'Pickdoc',
  className,
}: {
  text?: string;
  className?: string;
}) {
  const id = useId().replace(/:/g, '');
  const patternId = `wm-dots-${id}`;
  const maskId = `wm-mask-${id}`;

  return (
    <div
      aria-hidden="true"
      className={cn('w-full overflow-hidden select-none pointer-events-none', className)}
    >
      <svg viewBox="0 0 1120 210" className="w-full h-auto block">
        <defs>
          <pattern id={patternId} width="7" height="7" patternUnits="userSpaceOnUse">
            <circle cx="3" cy="3" r="2.1" fill="#FFFFFF" />
          </pattern>
          <mask id={maskId}>
            <rect width="1120" height="210" fill={`url(#${patternId})`} />
          </mask>
        </defs>
        <text
          x="560"
          y="182"
          textAnchor="middle"
          fill="rgba(11, 31, 68, 0.11)"
          mask={`url(#${maskId})`}
          style={{
            fontFamily: '"Plus Jakarta Sans", ui-sans-serif, sans-serif',
            fontSize: '215px',
            fontWeight: 600,
            letterSpacing: '-0.055em',
          }}
        >
          {text}
        </text>
      </svg>
    </div>
  );
}
