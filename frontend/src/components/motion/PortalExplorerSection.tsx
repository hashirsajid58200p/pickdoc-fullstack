import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Icon } from '@/components/ui/Icon';
import { useAuth } from '@/features/auth/AuthContext';
import { getApiErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { AuthRole } from '@/types/api';

interface PortalDef {
  role: AuthRole;
  label: string;
  headline: string;
  summary: string;
  highlights: string[];
  ctaLabel: string;
  demoEmail: string;
  demoPassword: string;
  targetRoute: string;
}

const PORTALS: PortalDef[] = [
  {
    role: 'PATIENT',
    label: 'Patient portal',
    headline: 'Visits, prescriptions & labs in one timeline',
    summary:
      'Reschedule without phone calls, launch online video visits, upload lab reports, and download signed A4 prescriptions.',
    highlights: [
      'Real-time status notifications via SSE',
      '1-click .ics calendar export & browser video room',
      'Private lab vault & signed PDF prescriptions',
    ],
    ctaLabel: 'Launch Patient Demo',
    demoEmail: 'patient@clinic.local',
    demoPassword: 'DemoPass123!',
    targetRoute: '/appointments',
  },
  {
    role: 'DOCTOR',
    label: 'Physician workspace',
    headline: 'Schedule rules, telehealth & e-prescribing',
    summary:
      'Configure weekly hours, buffer times, out-of-office colleague coverage, and issue verified PDF prescriptions right after consultations.',
    highlights: [
      'Weekly availability, date overrides & OOO handoff',
      'Custom consultation types (in-clinic & video)',
      'Structured Rx composer with instant PDF export',
    ],
    ctaLabel: 'Launch Doctor Demo',
    demoEmail: 'nadia.farooq@clinic.local',
    demoPassword: 'DemoPass123!',
    targetRoute: '/doctor/dashboard',
  },
  {
    role: 'ADMIN',
    label: 'Practice operations',
    headline: 'Analytics, roster control & immutable audit log',
    summary:
      'Monitor clinic utilization, revenue trends, physician onboarding, and every timestamped booking or prescription action.',
    highlights: [
      'Live booking volume, completion & revenue charts',
      'Physician directory & availability governance',
      'Immutable appointment & prescription audit trail',
    ],
    ctaLabel: 'Launch Admin Demo',
    demoEmail: 'admin@clinic.local',
    demoPassword: 'AdminPassword123!',
    targetRoute: '/admin/dashboard',
  },
];

export function PortalExplorerSection() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [activeRole, setActiveRole] = useState<AuthRole>('DOCTOR');
  const [launchingRole, setLaunchingRole] = useState<AuthRole | null>(null);

  const current = PORTALS.find((p) => p.role === activeRole) ?? PORTALS[0];

  const handleLaunch = async (portal: PortalDef) => {
    setLaunchingRole(portal.role);
    try {
      const signedIn = await login({
        email: portal.demoEmail,
        password: portal.demoPassword,
        role: portal.role,
      });
      toast.success(`Signed in as ${signedIn.name}`);
      navigate(portal.targetRoute);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to launch demo workspace'));
    } finally {
      setLaunchingRole(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Role selector pills */}
      <div className="flex justify-center">
        <div
          role="tablist"
          aria-label="Pickdoc role portals"
          className="inline-flex flex-wrap items-center justify-center gap-1 p-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-md"
        >
          {PORTALS.map((portal) => {
            const active = portal.role === activeRole;
            return (
              <button
                key={portal.role}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveRole(portal.role)}
                className={cn(
                  'relative z-10 px-4 py-2 rounded-full text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap',
                  active ? 'text-[#0B1F44]' : 'text-white/75 hover:text-white',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="portal-explorer-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 -z-10 rounded-full bg-[#FFFFFF] shadow-[0_6px_18px_rgba(4,12,30,0.28)]"
                  />
                )}
                {portal.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main split showcase */}
      <div className="rounded-[22px] bg-white/[0.06] border border-white/12 p-6 sm:p-8 lg:p-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.role}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
          >
            {/* Left 5 cols: Explanation + 1-click Live Launch */}
            <div className="lg:col-span-5 space-y-5">
              <h3 className="text-[24px] sm:text-[28px] font-semibold text-white tracking-[-0.03em] leading-[1.2]">
                {current.headline}
              </h3>
              <p className="text-[14.5px] text-white/75 leading-6">{current.summary}</p>

              <ul className="space-y-2.5">
                {current.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[13.5px] text-white/90">
                    <Icon
                      name="ph:check-circle"
                      size={16}
                      className="text-[#60A5FA] shrink-0 mt-0.5"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={launchingRole !== null}
                  onClick={() => void handleLaunch(current)}
                  className="h-11 px-5 rounded-full bg-[#FFFFFF] hover:bg-[#EEF3FA] text-[#0B1F44] text-[13.5px] font-semibold inline-flex items-center gap-2 shadow-[0_8px_24px_rgba(4,12,30,0.3)] transition-all active:scale-[0.985] cursor-pointer disabled:opacity-60"
                >
                  <span>
                    {launchingRole === current.role ? 'Signing in...' : current.ctaLabel}
                  </span>
                  <Icon name="ph:arrow-right" size={14} />
                </button>
                <span className="text-[12px] text-white/55">1-click instant session</span>
              </div>
            </div>

            {/* Right 7 cols: Bespoke Visual Preview per Role */}
            <div className="lg:col-span-7">
              {current.role === 'PATIENT' && (
                <div className="rounded-[16px] bg-[#FFFFFF] text-[#0B1F44] p-5 sm:p-6 shadow-[0_24px_60px_rgba(4,12,30,0.4)] space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[rgba(11,31,68,0.08)]">
                    <p className="text-[14px] font-semibold">Upcoming care</p>
                    <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#15803D] bg-[#F0FDF4] px-2.5 py-0.5 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" />
                      Live sync
                    </span>
                  </div>
                  <div className="rounded-[12px] bg-[#F7F8FA] border border-[rgba(11,31,68,0.08)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src="/images/doctor-portrait-01.webp"
                        alt="Dr. Nadia Farooq"
                        className="w-11 h-11 rounded-full object-cover object-top bg-[#0B1F44] shrink-0"
                      />
                      <div>
                        <p className="text-[14px] font-semibold">Online Follow-up · Dr. Nadia Farooq</p>
                        <p className="text-[12px] text-[#526071]">Tomorrow · 15 min browser video room</p>
                      </div>
                    </div>
                    <span className="px-3 py-1.5 rounded-full bg-[#0B1F44] text-white text-[12px] font-medium w-fit shrink-0">
                      Join video
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-[12px] border border-[rgba(11,31,68,0.08)] p-3.5">
                      <p className="text-[11.5px] text-[#737C8C]">Latest prescription</p>
                      <p className="text-[14px] font-semibold mt-1">RX-SEED01 · Signed PDF</p>
                    </div>
                    <div className="rounded-[12px] border border-[rgba(11,31,68,0.08)] p-3.5">
                      <p className="text-[11.5px] text-[#737C8C]">Uploaded labs</p>
                      <p className="text-[14px] font-semibold mt-1">BP &amp; Lipid Panel.pdf</p>
                    </div>
                  </div>
                </div>
              )}

              {current.role === 'DOCTOR' && (
                <div className="rounded-[16px] bg-[#FFFFFF] text-[#0B1F44] p-5 sm:p-6 shadow-[0_24px_60px_rgba(4,12,30,0.4)] space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[rgba(11,31,68,0.08)]">
                    <p className="text-[14px] font-semibold">Weekly availability &amp; buffers</p>
                    <span className="text-[12px] text-[#2563EB] font-medium">America/New_York</span>
                  </div>
                  <div className="grid grid-cols-6 gap-2 text-center">
                    {[
                      { day: 'Mon', hours: '09–17', load: 82 },
                      { day: 'Tue', hours: '09–17', load: 68 },
                      { day: 'Wed', hours: '09–17', load: 91 },
                      { day: 'Thu', hours: '09–17', load: 74 },
                      { day: 'Fri', hours: '09–17', load: 60 },
                      { day: 'Sat', hours: '10–14', load: 45 },
                    ].map((d) => (
                      <div
                        key={d.day}
                        className="rounded-[10px] bg-[#F7F8FA] border border-[rgba(11,31,68,0.07)] p-2.5 flex flex-col items-center gap-2"
                      >
                        <span className="text-[11.5px] font-semibold text-[#0B1F44]">{d.day}</span>
                        <div className="w-full h-16 rounded-[6px] bg-[#E2E8F0] flex items-end overflow-hidden">
                          <div
                            className="w-full bg-[#2563EB] rounded-t-[4px]"
                            style={{ height: `${d.load}%` }}
                          />
                        </div>
                        <span className="text-[10.5px] text-[#737C8C] tabular-nums">{d.hours}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12.5px] text-[#526071]">
                    <span>10 min post-visit buffer enabled</span>
                    <span className="text-[#0B1F44] font-medium">OOO Cover: Dr. Daniel Cho</span>
                  </div>
                </div>
              )}

              {current.role === 'ADMIN' && (
                <div className="rounded-[16px] bg-[#FFFFFF] text-[#0B1F44] p-5 sm:p-6 shadow-[0_24px_60px_rgba(4,12,30,0.4)] space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[rgba(11,31,68,0.08)]">
                    <p className="text-[14px] font-semibold">Practice operations &amp; audit trail</p>
                    <span className="text-[12px] text-[#15803D] font-medium">All systems healthy</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-[12px] bg-[#F7F8FA] border border-[rgba(11,31,68,0.07)] p-3">
                      <p className="text-[11px] text-[#737C8C]">Completion rate</p>
                      <p className="text-[20px] font-semibold tabular-nums mt-1">96.4%</p>
                    </div>
                    <div className="rounded-[12px] bg-[#F7F8FA] border border-[rgba(11,31,68,0.07)] p-3">
                      <p className="text-[11px] text-[#737C8C]">Avg rating</p>
                      <p className="text-[20px] font-semibold tabular-nums mt-1">4.9 / 5</p>
                    </div>
                    <div className="rounded-[12px] bg-[#F7F8FA] border border-[rgba(11,31,68,0.07)] p-3">
                      <p className="text-[11px] text-[#737C8C]">Audit events</p>
                      <p className="text-[20px] font-semibold tabular-nums mt-1">Immutable</p>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-[12px]">
                    {[
                      { action: 'PRESCRIPTION_ISSUED', detail: 'RX-SEED01 · Dr. Nadia Farooq' },
                      { action: 'RECORD_ATTACHED', detail: 'Lipid Panel.pdf · Magic-byte verified' },
                      { action: 'CREATED', detail: 'APT-VID01 · Online telehealth room provisioned' },
                    ].map((log) => (
                      <div
                        key={log.action}
                        className="rounded-[9px] bg-[#F7F8FA] border border-[rgba(11,31,68,0.06)] px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="font-mono text-[11px] font-medium text-[#2563EB]">
                          {log.action}
                        </span>
                        <span className="text-[#526071] truncate">{log.detail}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
