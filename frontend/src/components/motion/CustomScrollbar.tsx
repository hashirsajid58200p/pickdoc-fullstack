import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';

/**
 * Custom floating overlay page scrollbar (inspired by Skiper UI & macOS overlay scrollbars).
 * Replaces the clunky native browser scrollbar with a sleek, draggable, track-clickable
 * navy/cobalt pill that stays legible over both dark silk and light sections.
 */
export function CustomScrollbar() {
  const { pathname } = useLocation();
  const trackRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const dragStartRef = useRef<{ startY: number; startScrollTop: number } | null>(null);

  const [metrics, setMetrics] = useState({
    visible: false,
    thumbHeight: 48,
    thumbTop: 0,
  });
  const [scrolling, setScrolling] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const updateMetrics = () => {
      const doc = document.documentElement;
      const scrollHeight = doc.scrollHeight;
      const clientHeight = window.innerHeight;
      const maxScroll = scrollHeight - clientHeight;

      if (maxScroll <= 8) {
        setMetrics((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }

      const trackEl = trackRef.current;
      const trackHeight = trackEl ? trackEl.clientHeight : Math.max(120, clientHeight - 92);
      const rawThumb = (clientHeight / scrollHeight) * trackHeight;
      const thumbHeight = Math.max(38, Math.min(trackHeight * 0.45, rawThumb));
      const maxThumbTop = Math.max(0, trackHeight - thumbHeight);
      const progress = Math.max(0, Math.min(1, window.scrollY / maxScroll));

      setMetrics({
        visible: true,
        thumbHeight,
        thumbTop: progress * maxThumbTop,
      });
    };

    const handleScroll = () => {
      updateMetrics();
      setScrolling(true);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = window.setTimeout(() => setScrolling(false), 900);
    };

    updateMetrics();
    const rafId = window.requestAnimationFrame(updateMetrics);

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', updateMetrics, { passive: true });

    const ro = new ResizeObserver(updateMetrics);
    ro.observe(document.body);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', updateMetrics);
      ro.disconnect();
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [pathname]);

  const handleThumbPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(true);
    dragStartRef.current = {
      startY: e.clientY,
      startScrollTop: window.scrollY,
    };

    const handleMove = (moveEvent: PointerEvent) => {
      const start = dragStartRef.current;
      const track = trackRef.current;
      if (!start || !track) return;

      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const maxThumbTop = Math.max(1, track.clientHeight - metrics.thumbHeight);
      const deltaY = moveEvent.clientY - start.startY;
      const scrollDelta = (deltaY / maxThumbTop) * maxScroll;

      window.scrollTo({
        top: Math.max(0, Math.min(maxScroll, start.startScrollTop + scrollDelta)),
        behavior: 'auto',
      });
    };

    const handleUp = () => {
      setDragging(false);
      dragStartRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleTrackPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const clickY = e.clientY - rect.top - metrics.thumbHeight / 2;
    const maxThumbTop = Math.max(1, rect.height - metrics.thumbHeight);
    const ratio = Math.max(0, Math.min(1, clickY / maxThumbTop));
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    window.scrollTo({
      top: ratio * maxScroll,
      behavior: 'smooth',
    });
  };

  if (!metrics.visible) return null;

  const active = scrolling || hovered || dragging;

  return (
    <div
      ref={trackRef}
      aria-hidden="true"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onPointerDown={handleTrackPointerDown}
      className={cn(
        'hidden md:block fixed right-1.5 top-[70px] bottom-3 z-50 w-3.5 rounded-full transition-opacity duration-300 cursor-pointer select-none',
        active ? 'opacity-100' : 'opacity-45 hover:opacity-100',
      )}
    >
      {/* Subtle rail visible on hover/drag */}
      <div
        className={cn(
          'absolute inset-y-0 right-0.5 rounded-full transition-all duration-200',
          hovered || dragging
            ? 'w-[7px] bg-[#0B1F44]/[0.08] ring-1 ring-white/40'
            : 'w-[5px] bg-transparent',
        )}
      />

      {/* Draggable pill thumb — crisp navy/cobalt with subtle white ring for universal contrast */}
      <div
        onPointerDown={handleThumbPointerDown}
        style={{
          height: `${metrics.thumbHeight}px`,
          transform: `translate3d(0, ${metrics.thumbTop}px, 0)`,
        }}
        className={cn(
          'absolute right-0.5 top-0 rounded-full ring-1 ring-white/60 shadow-[0_2px_8px_rgba(11,31,68,0.22)] transition-[width,background-color] duration-150 will-change-transform',
          dragging
            ? 'w-[8px] bg-[#2563EB] cursor-grabbing'
            : hovered
              ? 'w-[7px] bg-[#2563EB] cursor-grab'
              : 'w-[5px] bg-[#0B1F44]/65 cursor-grab',
        )}
      />
    </div>
  );
}
