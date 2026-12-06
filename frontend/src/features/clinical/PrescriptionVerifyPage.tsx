import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { api, getApiErrorMessage } from '@/lib/api';

interface RxVerificationResult {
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
  phiRedacted: boolean;
}

export function PrescriptionVerifyPage() {
  const { rxCode: paramCode } = useParams<{ rxCode?: string }>();
  const navigate = useNavigate();
  const [codeInput, setCodeInput] = useState((paramCode ?? '').toUpperCase());
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RxVerificationResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runVerification = async (rawCode: string) => {
    const cleaned = rawCode.trim().toUpperCase();
    if (!cleaned) return;
    setLoading(true);
    setErrorMsg(null);
    setResult(null);
    try {
      const res = await api.get(`/prescriptions/verify/${encodeURIComponent(cleaned)}`);
      setResult(res.data.data as RxVerificationResult);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No prescription matches that code.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (paramCode) {
      setCodeInput(paramCode.toUpperCase());
      void runVerification(paramCode);
    }
  }, [paramCode]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/verify/${encodeURIComponent(cleaned)}`, { replace: true });
    void runVerification(cleaned);
  };

  return (
    <div className="bg-[#FFFFFF] min-h-[calc(100vh-64px)] py-16 sm:py-24">
      <div className="max-w-[680px] mx-auto px-5 sm:px-8">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF6FF] text-[#2563EB] text-[12px] font-medium mb-4">
            <Icon name="ph:shield-check" size={14} />
            Public Rx authenticity check
          </span>
          <h1 className="detent-display text-[36px] sm:text-[48px] text-[#0B1F44]">
            Verify a digital prescription.
          </h1>
          <p className="text-[15.5px] text-[#526071] mt-3 leading-6">
            Confirm that a Pickdoc PDF prescription was issued by a licensed specialist. Patient
            health details remain private.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-[#F7F8FA] rounded-[18px] border border-[rgba(11,31,68,0.09)] p-2 flex flex-col sm:flex-row gap-2"
        >
          <div className="flex-1 flex items-center gap-2.5 px-4 h-12 rounded-[12px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] focus-within:border-[#2563EB]">
            <Icon name="ph:qr-code" size={18} className="text-[#737C8C] shrink-0" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Enter Rx code (e.g. RX-SEED01)"
              aria-label="Prescription verification code"
              className="w-full bg-transparent text-[14.5px] font-medium text-[#0B1F44] placeholder:text-[#737C8C] focus:outline-none uppercase tracking-[0.02em]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-12 px-6 rounded-[12px] bg-[#0B1F44] hover:bg-[#132E5E] text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 shrink-0"
          >
            <span>{loading ? 'Verifying...' : 'Verify code'}</span>
            <Icon name="ph:arrow-right" size={16} />
          </button>
        </form>

        <div className="mt-3 flex items-center justify-center gap-2 text-[13px] text-[#737C8C]">
          <span>Try sample code:</span>
          <button
            type="button"
            onClick={() => {
              setCodeInput('RX-SEED01');
              navigate('/verify/RX-SEED01', { replace: true });
              void runVerification('RX-SEED01');
            }}
            className="px-2.5 py-0.5 rounded-full bg-[#F3F5F8] hover:bg-[#E7ECF3] text-[#0B1F44] font-medium transition-colors cursor-pointer"
          >
            RX-SEED01
          </button>
        </div>

        {result && (
          <div className="mt-8 rounded-[20px] border border-[#15803D]/25 bg-[#F0FDF4]/60 p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#15803D]/15">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-[#15803D] text-white inline-flex items-center justify-center">
                  <Icon name="ph:check" size={18} />
                </span>
                <div>
                  <p className="text-[16px] font-semibold text-[#0B1F44]">
                    Authentic Pickdoc Prescription
                  </p>
                  <p className="text-[12.5px] text-[#15803D] font-medium">
                    Verified against clinical database
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#15803D]/20 text-[12.5px] font-semibold text-[#0B1F44] tabular-nums">
                {result.rxCode}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[14px]">
              <div className="rounded-[12px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] p-4">
                <p className="text-[12px] text-[#737C8C]">Prescribing physician</p>
                <p className="font-semibold text-[#0B1F44] mt-1">{result.doctor.name}</p>
                <p className="text-[13px] text-[#526071]">
                  {result.doctor.speciality} · {result.doctor.degree}
                </p>
              </div>
              <div className="rounded-[12px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.08)] p-4">
                <p className="text-[12px] text-[#737C8C]">Issuance details</p>
                <p className="font-semibold text-[#0B1F44] mt-1">
                  {new Intl.DateTimeFormat('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  }).format(new Date(result.issuedAt))}
                </p>
                <p className="text-[13px] text-[#526071] tabular-nums">
                  {result.medicationCount} prescribed item{result.medicationCount === 1 ? '' : 's'} ·
                  Visit {result.appointmentUid}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-[12.5px] text-[#526071] bg-[#FFFFFF]/80 rounded-[12px] px-4 py-3 border border-[rgba(11,31,68,0.06)]">
              <Icon name="ph:lock-key" size={16} className="text-[#0B1F44] shrink-0" />
              <span>
                Patient identity, diagnosis, and medication instructions are intentionally redacted
                on public verification.
              </span>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mt-8 rounded-[16px] border border-[#B91C1C]/20 bg-[#FEF2F2] p-5 flex items-start gap-3">
            <Icon name="ph:warning-circle" size={20} className="text-[#B91C1C] shrink-0 mt-0.5" />
            <div>
              <p className="text-[14.5px] font-semibold text-[#0B1F44]">Verification failed</p>
              <p className="text-[13.5px] text-[#526071] mt-0.5">{errorMsg}</p>
            </div>
          </div>
        )}

        <div className="mt-10 text-center">
          <Link
            to="/doctors"
            className="text-[13.5px] font-medium text-[#526071] hover:text-[#0B1F44] inline-flex items-center gap-1.5"
          >
            <span>Browse verified specialists</span>
            <Icon name="ph:arrow-right" size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
}
