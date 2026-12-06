import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { useAuth } from '@/features/auth/AuthContext';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatCurrency } from '@/lib/utils';
import type { AuthRole, Doctor } from '@/types/api';

interface PaletteAction {
  id: string;
  group: 'Physicians' | 'Specialties' | 'Quick actions';
  label: string;
  sublabel: string;
  icon?: `ph:${string}`;
  imageSlotId?: string;
  avatarUrl?: string;
  badge?: string;
  onSelect: () => void;
}

const QUICK_SPECIALTIES = [
  { name: 'Cardiology', hint: 'Heart & blood pressure' },
  { name: 'Dermatology', hint: 'Skin, hair & allergy' },
  { name: 'Pediatrics', hint: 'Child & family care' },
  { name: 'Neurology', hint: 'Headaches, sleep & nerves' },
  { name: 'Orthopedics', hint: 'Joints, spine & sports' },
  { name: 'General Medicine', hint: 'Primary care & checkups' },
];

export const OPEN_COMMAND_PALETTE_EVENT = 'pickdoc:open-command-palette';

export function triggerCommandPalette() {
  window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT));
}

export function CommandPalette() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    const onCustomOpen = () => setOpen(true);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, onCustomOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, onCustomOpen);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setDebouncedQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const { data: doctors = [], isFetching } = useQuery({
    queryKey: ['command-palette-doctors', debouncedQuery],
    enabled: open,
    staleTime: 30_000,
    queryFn: async () => {
      const res = await api.get('/doctors', {
        params: {
          q: debouncedQuery || undefined,
          limit: 6,
          sort: 'rating',
        },
      });
      return (res.data.data?.items ?? []) as Doctor[];
    },
  });

  const launchDemo = async (role: AuthRole) => {
    setOpen(false);
    const creds =
      role === 'DOCTOR'
        ? { email: 'nadia.farooq@clinic.local', password: 'DemoPass123!', to: '/doctor/dashboard' }
        : role === 'ADMIN'
          ? { email: 'admin@clinic.local', password: 'AdminPassword123!', to: '/admin/dashboard' }
          : { email: 'patient@clinic.local', password: 'DemoPass123!', to: '/appointments' };
    try {
      const u = await login({ email: creds.email, password: creds.password, role });
      toast.success(`Switched to ${u.name}`);
      navigate(creds.to);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to launch demo portal'));
    }
  };

  const items = useMemo<PaletteAction[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteAction[] = [];

    for (const doc of doctors.slice(0, 5)) {
      list.push({
        id: `doc-${doc._id}`,
        group: 'Physicians',
        label: doc.name,
        sublabel: `${doc.speciality} · ${doc.clinicAddress.city}`,
        imageSlotId: doc.imageSlotId,
        avatarUrl: doc.avatarUrl ?? undefined,
        badge: doc.minFee != null ? formatCurrency(doc.minFee) : undefined,
        onSelect: () => {
          setOpen(false);
          navigate(`/doctors/${doc.slug}`);
        },
      });
    }

    const matchingSpecs = QUICK_SPECIALTIES.filter(
      (s) => !q || s.name.toLowerCase().includes(q) || s.hint.toLowerCase().includes(q),
    ).slice(0, q ? 4 : 3);

    for (const spec of matchingSpecs) {
      list.push({
        id: `spec-${spec.name}`,
        group: 'Specialties',
        label: spec.name,
        sublabel: spec.hint,
        icon: 'ph:stethoscope',
        onSelect: () => {
          setOpen(false);
          navigate(`/doctors?speciality=${encodeURIComponent(spec.name)}`);
        },
      });
    }

    const staticActions: PaletteAction[] = [
      {
        id: 'action-verify',
        group: 'Quick actions',
        label: 'Verify a digital prescription',
        sublabel: 'Check Rx authenticity code (e.g. RX-SEED01)',
        icon: 'ph:shield-check',
        onSelect: () => {
          setOpen(false);
          navigate('/verify');
        },
      },
      {
        id: 'action-video',
        group: 'Quick actions',
        label: 'Browse online video doctors',
        sublabel: 'Filter specialists offering browser video visits',
        icon: 'ph:video-camera',
        onSelect: () => {
          setOpen(false);
          navigate('/doctors?mode=ONLINE');
        },
      },
      {
        id: 'action-demo-doctor',
        group: 'Quick actions',
        label: 'Launch Doctor Portal (Live Demo)',
        sublabel: 'Inspect live schedules, telehealth & PDF Rx composer',
        icon: 'ph:calendar-check',
        onSelect: () => void launchDemo('DOCTOR'),
      },
      {
        id: 'action-demo-admin',
        group: 'Quick actions',
        label: 'Launch Admin Operations (Live Demo)',
        sublabel: 'View practice analytics & immutable audit trail',
        icon: 'ph:chart-bar',
        onSelect: () => void launchDemo('ADMIN'),
      },
    ];

    for (const act of staticActions) {
      if (!q || act.label.toLowerCase().includes(q) || act.sublabel.toLowerCase().includes(q)) {
        list.push(act);
      }
    }

    return list;
  }, [doctors, query, navigate]);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length, query]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].onSelect();
    }
  };

  const groups = ['Physicians', 'Specialties', 'Quick actions'] as const;

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick search and navigation"
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-[#06112A]/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-[600px] rounded-[18px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.12)] shadow-[0_28px_80px_rgba(6,17,42,0.34)] overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 h-13 border-b border-[rgba(11,31,68,0.08)]">
              <Icon name="ph:magnifying-glass" size={18} className="text-[#737C8C] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Search physicians, specialties, or jump to a portal..."
                className="flex-1 bg-transparent text-[14.5px] text-[#0B1F44] placeholder:text-[#737C8C] focus:outline-none"
              />
              {isFetching && (
                <span className="text-[11.5px] text-[#737C8C]">Searching...</span>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-2 py-0.5 rounded-[6px] bg-[#F3F5F8] text-[11px] font-medium text-[#526071] hover:text-[#0B1F44] cursor-pointer"
              >
                Esc
              </button>
            </div>

            <div className="max-h-[380px] overflow-y-auto p-2">
              {items.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-[14px] font-medium text-[#0B1F44]">No matching results</p>
                  <p className="text-[12.5px] text-[#737C8C] mt-1">
                    Try searching a specialty like Cardiology or a doctor&apos;s name.
                  </p>
                </div>
              ) : (
                groups.map((group) => {
                  const groupItems = items
                    .map((item, idx) => ({ item, idx }))
                    .filter((entry) => entry.item.group === group);
                  if (groupItems.length === 0) return null;

                  return (
                    <div key={group} className="mb-2 last:mb-0">
                      <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#737C8C]">
                        {group}
                      </p>
                      <div className="space-y-0.5">
                        {groupItems.map(({ item, idx }) => {
                          const active = idx === activeIndex;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onMouseEnter={() => setActiveIndex(idx)}
                              onClick={item.onSelect}
                              className={cn(
                                'w-full px-3 py-2.5 rounded-[11px] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer',
                                active
                                  ? 'bg-[#EEF4FF] text-[#0B1F44]'
                                  : 'text-[#0B1F44] hover:bg-[#F7F8FA]',
                              )}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {item.imageSlotId ? (
                                  <ImagePlaceholder
                                    slotId={item.imageSlotId}
                                    src={item.avatarUrl}
                                    alt={item.label}
                                    compact
                                    className="w-9 h-9 rounded-full border-0 shrink-0"
                                  />
                                ) : (
                                  <span className="w-9 h-9 rounded-full bg-[#F3F5F8] text-[#0B1F44] inline-flex items-center justify-center shrink-0">
                                    <Icon name={item.icon ?? 'ph:arrow-right'} size={16} />
                                  </span>
                                )}
                                <div className="min-w-0">
                                  <p className="text-[13.5px] font-medium text-[#0B1F44] truncate">
                                    {item.label}
                                  </p>
                                  <p className="text-[12px] text-[#737C8C] truncate">
                                    {item.sublabel}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {item.badge && (
                                  <span className="text-[12px] font-semibold text-[#0B1F44] tabular-nums">
                                    {item.badge}
                                  </span>
                                )}
                                <Icon
                                  name="ph:arrow-right"
                                  size={14}
                                  className={cn(
                                    'transition-opacity',
                                    active ? 'opacity-100 text-[#2563EB]' : 'opacity-35',
                                  )}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-[rgba(11,31,68,0.07)] bg-[#F9FAFB] flex items-center justify-between text-[11.5px] text-[#737C8C]">
              <span>Use ↑ ↓ arrows to navigate · Enter to open</span>
              <span>⌘K anywhere</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
