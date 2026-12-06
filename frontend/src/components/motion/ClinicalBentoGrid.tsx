import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { api, getApiErrorMessage } from '@/lib/api';

interface LiveRxVerification {
  valid: boolean;
  rxCode: string;
  appointmentUid: string;
  issuedAt: string;
  medicationCount: number;
  doctor: {
    name: string;
    speciality: string;
    degree: string;
  };
}

export function ClinicalBentoGrid() {
  const [rxCode, setRxCode] = useState('RX-SEED01');
  const [verifying, setVerifying] = useState(false);
  const [rxResult, setRxResult] = useState<LiveRxVerification | null>(null);
  const [rxError, setRxError] = useState<string | null>(null);

  // Subtle ticking 5-minute TTL checkout lock visualization
  const [holdSeconds, setHoldSeconds] = useState(287);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setHoldSeconds((s) => (s > 12 ? s - 1 : 299));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const holdMin = String(Math.floor(holdSeconds / 60)).padStart(2, '0');
  const holdSec = String(holdSeconds % 60).padStart(2, '0');

  const handleQuickVerify = async () => {
    const cleaned = rxCode.trim().toUpperCase();
    if (!cleaned) return;
    setVerifying(true);
    setRxError(null);
    try {
      const res = await api.get(`/prescriptions/verify/${encodeURIComponent(cleaned)}`);
      setRxResult(res.data.data as LiveRxVerification);
    } catch (err) {
      setRxResult(null);
      setRxError(getApiErrorMessage(err, 'Invalid code'));
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* CARD 1 (7 cols): Embedded Telehealth Room + Side-by-Side Clinical Tools */}
      <div className="lg:col-span-7 rounded-[20px] bg-[#F7F8FA] border border-[rgba(11,31,68,0.08)] p-6 sm:p-7 flex flex-col justify-between gap-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-[440px]">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2563EB]">
              <Icon name="ph:video-camera" size={14} />
              Browser Telehealth Workspace
            </span>
            <h3 className="text-[21px] font-semibold text-[#0B1F44] tracking-[-0.025em]">
              Video room with records side by side
            </h3>
            <p className="text-[14px] text-[#526071] leading-6">
              Every online visit provisions an appointment-scoped room alongside intake notes,
              uploaded labs, and prescription tools.
            </p>
          </div>
          <Link
            to="/doctors?mode=ONLINE"
            className="h-8 px-3.5 rounded-full bg-[#FFFFFF] border border-[rgba(11,31,68,0.12)] hover:border-[#0B1F44] text-[12.5px] font-medium text-[#0B1F44] inline-flex items-center gap-1 shrink-0 transition-colors"
          >
            <span>Explore</span>
            <Icon name="ph:arrow-up-right" size={14} />
          </Link>
        </div>

        {/* Visual split-screen schematic of ConsultationRoomPage */}
        <div className="rounded-[14px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 shadow-2xs">
          <div className="sm:col-span-7 rounded-[10px] bg-[#0B1F44] text-white p-4 flex flex-col justify-between min-h-[144px]">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="inline-flex items-center gap-1.5 text-white/90">
                <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                Encrypted browser session
              </span>
              <span className="text-white/60 tabular-nums">15 min</span>
            </div>
            <div className="flex items-center gap-3 my-3">
              <img
                src="/images/doctor-portrait-01.webp"
                alt="Dr. Nadia Farooq"
                className="w-11 h-11 rounded-full object-cover object-top bg-[#132E5E] ring-2 ring-white/30 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold truncate">Dr. Nadia Farooq</p>
                <p className="text-[11.5px] text-white/65 truncate">Online Follow-up · Cardiology</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="px-2.5 py-1 rounded-full bg-white/14 text-[11px]">Camera on</span>
              <span className="px-2.5 py-1 rounded-full bg-white/14 text-[11px]">Audio on</span>
            </div>
          </div>

          <div className="sm:col-span-5 rounded-[10px] bg-[#F7F8FA] border border-[rgba(11,31,68,0.07)] p-3.5 flex flex-col justify-between gap-2.5">
            <p className="text-[11.5px] font-semibold text-[#0B1F44]">Live clinical panel</p>
            <div className="space-y-1.5 text-[12px]">
              <div className="rounded-[8px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.06)] px-2.5 py-2 flex items-center justify-between">
                <span className="text-[#526071] truncate">Lipid Panel.pdf</span>
                <Icon name="ph:file-pdf" size={14} className="text-[#2563EB] shrink-0" />
              </div>
              <div className="rounded-[8px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.06)] px-2.5 py-2 flex items-center justify-between">
                <span className="text-[#526071] truncate">Write Digital Rx</span>
                <Icon name="ph:prescription" size={14} className="text-[#0B1F44] shrink-0" />
              </div>
              <div className="rounded-[8px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.06)] px-2.5 py-2 flex items-center justify-between">
                <span className="text-[#526071] truncate">Export .ics invite</span>
                <Icon name="ph:calendar-plus" size={14} className="text-[#15803D] shrink-0" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CARD 2 (5 cols): Live Interactive Prescription Authenticity Verifier */}
      <div className="lg:col-span-5 rounded-[20px] bg-[#F7F8FA] border border-[rgba(11,31,68,0.08)] p-6 sm:p-7 flex flex-col justify-between gap-5">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2563EB]">
            <Icon name="ph:shield-check" size={14} />
            Live Rx Verification API
          </span>
          <h3 className="text-[21px] font-semibold text-[#0B1F44] tracking-[-0.025em]">
            Signed PDF prescriptions
          </h3>
          <p className="text-[14px] text-[#526071] leading-6">
            Test our public verification endpoint right here — confirms issuer while redacting
            patient PHI.
          </p>
        </div>

        <div className="rounded-[14px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] p-4 space-y-3 shadow-2xs">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={rxCode}
              onChange={(e) => setRxCode(e.target.value.toUpperCase())}
              aria-label="Prescription code to verify"
              className="flex-1 h-9 px-3 rounded-[9px] bg-[#F5F7FA] border border-[rgba(11,31,68,0.09)] text-[13px] font-semibold text-[#0B1F44] uppercase focus:outline-none focus:border-[#2563EB]"
            />
            <button
              type="button"
              onClick={() => void handleQuickVerify()}
              disabled={verifying}
              className="h-9 px-3.5 rounded-[9px] bg-[#0B1F44] hover:bg-[#132E5E] text-white text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-60 shrink-0"
            >
              {verifying ? 'Checking...' : 'Verify live'}
            </button>
          </div>

          {rxResult ? (
            <div className="rounded-[10px] bg-[#F0FDF4] border border-[#15803D]/20 px-3.5 py-2.5 text-[12.5px] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#15803D] inline-flex items-center gap-1">
                  <Icon name="ph:check-circle" size={14} />
                  Verified ({rxResult.rxCode})
                </span>
                <span className="text-[11px] text-[#526071]">PHI redacted</span>
              </div>
              <p className="text-[#0B1F44] font-medium">
                {rxResult.doctor.name} · {rxResult.doctor.speciality}
              </p>
              <p className="text-[#526071]">
                {rxResult.medicationCount} medication{rxResult.medicationCount === 1 ? '' : 's'} ·
                Visit {rxResult.appointmentUid}
              </p>
            </div>
          ) : rxError ? (
            <p className="text-[12.5px] text-[#B91C1C] px-1">{rxError}</p>
          ) : (
            <p className="text-[12px] text-[#737C8C] px-0.5">
              Click <strong className="text-[#0B1F44]">Verify live</strong> to query{' '}
              <code className="text-[11.5px] text-[#0B1F44]">/api/v1/prescriptions/verify</code>.
            </p>
          )}
        </div>

        <Link
          to="/verify"
          className="text-[13px] font-medium text-[#0B1F44] hover:text-[#2563EB] inline-flex items-center gap-1.5 transition-colors w-fit"
        >
          <span>Open full verification page</span>
          <Icon name="ph:arrow-right" size={14} />
        </Link>
      </div>

      {/* CARD 3 (5 cols): Magic-Byte Validated Medical Vault */}
      <div className="lg:col-span-5 rounded-[20px] bg-[#F7F8FA] border border-[rgba(11,31,68,0.08)] p-6 sm:p-7 flex flex-col justify-between gap-5">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2563EB]">
            <Icon name="ph:lock-key" size={14} />
            Treating-Doctor RBAC
          </span>
          <h3 className="text-[21px] font-semibold text-[#0B1F44] tracking-[-0.025em]">
            Private lab &amp; imaging vault
          </h3>
          <p className="text-[14px] text-[#526071] leading-6">
            Uploads verify binary file signatures server-side and stay scoped strictly to the
            patient and their treating physician.
          </p>
        </div>

        <div className="space-y-2">
          {[
            { name: '7-Day Ambulatory BP & Lipid Panel.pdf', tag: 'PDF Verified' },
            { name: 'Resting 12-Lead ECG Summary.webp', tag: 'Imaging' },
          ].map((doc) => (
            <div
              key={doc.name}
              className="rounded-[12px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] px-3.5 py-3 flex items-center justify-between gap-3 shadow-2xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon name="ph:file-pdf" size={16} className="text-[#0B1F44] shrink-0" />
                <span className="text-[13px] font-medium text-[#0B1F44] truncate">{doc.name}</span>
              </div>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#2563EB] shrink-0">
                {doc.tag}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* CARD 4 (7 cols): Zero-Collision Timezone Engine, 5-Min Slot Holds & OOO Handover */}
      <div className="lg:col-span-7 rounded-[20px] bg-[#F7F8FA] border border-[rgba(11,31,68,0.08)] p-6 sm:p-7 flex flex-col justify-between gap-6">
        <div className="space-y-1.5 max-w-[480px]">
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2563EB]">
            <Icon name="ph:timer" size={14} />
            Atomic Scheduling Engine
          </span>
          <h3 className="text-[21px] font-semibold text-[#0B1F44] tracking-[-0.025em]">
            Zero double bookings, even at peak traffic
          </h3>
          <p className="text-[14px] text-[#526071] leading-6">
            Selecting a slot acquires a 5-minute server-side lock, respects buffer windows and
            physician out-of-office coverage, and exports standard calendar invites.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-[12px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] p-3.5 shadow-2xs">
            <p className="text-[11.5px] text-[#737C8C]">Checkout slot lock</p>
            <p className="text-[22px] font-semibold text-[#0B1F44] tabular-nums mt-1">
              {holdMin}:{holdSec}
            </p>
            <p className="text-[11.5px] text-[#15803D] font-medium mt-0.5">Atomic hold active</p>
          </div>
          <div className="rounded-[12px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] p-3.5 shadow-2xs">
            <p className="text-[11.5px] text-[#737C8C]">Calendar export</p>
            <p className="text-[16px] font-semibold text-[#0B1F44] mt-1.5">RFC-5545 .ics</p>
            <p className="text-[11.5px] text-[#526071] mt-1">Google, Apple &amp; Outlook</p>
          </div>
          <div className="rounded-[12px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] p-3.5 shadow-2xs">
            <p className="text-[11.5px] text-[#737C8C]">Out-of-office cover</p>
            <p className="text-[16px] font-semibold text-[#0B1F44] mt-1.5">Auto handoff</p>
            <p className="text-[11.5px] text-[#526071] mt-1">Covering physician linked</p>
          </div>
        </div>
      </div>
    </div>
  );
}
