import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Card, Skeleton } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { useAuth } from '@/features/auth/AuthContext';
import { PatientRecordsDrawer } from '@/features/clinical/PatientRecordsDrawer';
import { PrescriptionComposerDialog } from '@/features/clinical/PrescriptionComposerDialog';
import { PrescriptionViewerDialog } from '@/features/clinical/PrescriptionViewerDialog';
import { api, getApiErrorMessage } from '@/lib/api';
import { downloadAuthenticatedFile } from '@/lib/downloads';
import { detectUserTimeZone, formatUtcDateInTz, formatUtcTimeInTz } from '@/lib/time';
import type { Prescription, TelehealthRoomResponse } from '@/types/api';

export function ConsultationRoomPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tz = detectUserTimeZone();

  const [inCall, setInCall] = useState(false);
  const [viewerRx, setViewerRx] = useState<Prescription | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [recordsOpen, setRecordsOpen] = useState(false);

  const backPath = user?.role === 'DOCTOR' ? '/doctor/appointments' : '/appointments';

  const { data, isLoading, error } = useQuery({
    queryKey: ['telehealth-room', id],
    enabled: Boolean(id),
    retry: false,
    queryFn: async () => {
      const res = await api.get(`/bookings/${id}/room`);
      return res.data.data as TelehealthRoomResponse;
    },
  });

  const handleOpenRx = async (appointmentId: string) => {
    try {
      const res = await api.get(`/prescriptions/appointment/${appointmentId}`);
      setViewerRx(res.data.data as Prescription);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to load prescription'));
    }
  };

  const handleDownloadIcs = async (appointmentId: string, uid: string) => {
    try {
      await downloadAuthenticatedFile(`/bookings/${appointmentId}/ics`, `Pickdoc-${uid}.ics`);
      toast.success('Calendar invite (.ics) downloaded');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to download calendar invite'));
    }
  };

  const handleCopyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Consultation room link copied');
    } catch {
      toast.error('Copy failed');
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 py-10 space-y-6">
        <Skeleton className="h-16 w-full rounded-[12px]" />
        <Skeleton className="h-[540px] w-full rounded-[12px]" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-[600px] mx-auto px-4 py-16">
        <Card className="p-8 text-center space-y-4">
          <Icon name="ph:warning-circle" size={24} className="text-[#B91C1C] mx-auto" />
          <h1 className="text-[20px] font-medium text-[#0A1931]">
            Telehealth room unavailable
          </h1>
          <p className="text-[14px] text-[#475569]">
            {getApiErrorMessage(error, 'This consultation is not an active online visit.')}
          </p>
          <Button variant="secondary" onClick={() => navigate(backPath)}>
            Return to appointments
          </Button>
        </Card>
      </div>
    );
  }

  const { appointment, room, participant } = data;
  const counterpart =
    participant.role === 'DOCTOR'
      ? appointment.patientSnapshot.name
      : appointment.doctorSnapshot.name;
  const iframeSrc = `${room.joinUrl}#userInfo.displayName=${encodeURIComponent(
    participant.displayName,
  )}&config.prejoinPageEnabled=false`;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top consultation header */}
      <Card className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={backPath}
              className="text-[13px] text-[#475569] hover:text-[#0B1F44] inline-flex items-center gap-1"
            >
              <Icon name="ph:caret-left" size={14} />
              Appointments
            </Link>
            <span className="text-[#CBD5E1]">/</span>
            <span className="font-mono text-[12px] text-[#0B1F44] font-medium">
              {appointment.uid}
            </span>
            <Badge tone="open" dot>
              Online video
            </Badge>
          </div>
          <h1 className="text-[20px] font-medium text-[#0A1931]">
            {appointment.consultationSnapshot.title} · {counterpart}
          </h1>
          <p className="font-mono text-[12px] text-[#64748B] tabular-nums">
            {formatUtcDateInTz(appointment.startUtc, tz)} ·{' '}
            {formatUtcTimeInTz(appointment.startUtc, tz, true)} –{' '}
            {formatUtcTimeInTz(appointment.endUtc, tz, true)} ({tz})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleDownloadIcs(appointment._id, appointment.uid)}
          >
            <Icon name="ph:calendar-plus" size={14} />
            Add .ics
          </Button>
          <a
            href={room.joinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="h-8 px-3 rounded-[8px] border border-[rgba(11,31,68,0.16)] bg-[#FFFFFF] hover:bg-[#EDF2F8] text-[13px] font-medium text-[#0A1931] inline-flex items-center gap-1.5 transition-colors"
          >
            <Icon name="ph:arrow-up-right" size={14} />
            Open externally
          </a>
          <Button
            variant={inCall ? 'danger-outline' : 'ghost'}
            size="sm"
            onClick={() => {
              if (inCall) {
                setInCall(false);
                toast.info('Left embedded consultation stream');
              } else {
                navigate(backPath);
              }
            }}
          >
            {inCall ? 'Disconnect video' : 'Leave room'}
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 2/3: Pre-join checklist or Live Embedded Room */}
        <div className="lg:col-span-8">
          <Card className="overflow-hidden">
            {inCall ? (
              <div className="bg-[#FFFFFF]">
                <div className="px-4 py-2.5 border-b border-[rgba(11,31,68,0.08)] flex items-center justify-between text-[12px] text-[#475569]">
                  <span className="inline-flex items-center gap-2 font-mono">
                    <span className="w-2 h-2 rounded-full bg-[#15803D]" />
                    Connected as {participant.displayName}
                  </span>
                  <span className="font-mono text-[#64748B] truncate max-w-[260px]">
                    {room.roomName}
                  </span>
                </div>
                <iframe
                  title={`Pickdoc Telehealth Room ${appointment.uid}`}
                  src={iframeSrc}
                  allow="camera; microphone; fullscreen; display-capture; autoplay"
                  className="w-full h-[540px] border-0 bg-[#F7F9FC]"
                />
              </div>
            ) : (
              <div className="p-8 sm:p-12 space-y-6">
                <div className="w-12 h-12 rounded-[12px] bg-[#E8F0FC] text-[#0B1F44] inline-flex items-center justify-center">
                  <Icon name="ph:video-camera" size={24} />
                </div>

                <div className="space-y-2 max-w-[540px]">
                  <h2 className="text-[22px] font-medium text-[#0A1931]">
                    Ready to start your video consultation
                  </h2>
                  <p className="text-[14px] text-[#475569] leading-6">
                    Your dedicated room is provisioned for{' '}
                    <span className="font-medium text-[#0A1931]">{counterpart}</span> and yourself.
                    Joining embeds the live encrypted video session directly inside this workspace.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                  <div className="p-3.5 rounded-[10px] bg-[#F7F9FC] border border-[rgba(11,31,68,0.08)] flex items-start gap-2.5">
                    <Icon name="ph:check-circle" size={18} className="text-[#15803D] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-[#0A1931]">Display name configured</p>
                      <p className="text-[#64748B] mt-0.5">{participant.displayName}</p>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-[10px] bg-[#F7F9FC] border border-[rgba(11,31,68,0.08)] flex items-start gap-2.5">
                    <Icon name="ph:lock-key" size={18} className="text-[#0B1F44] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-[#0A1931]">Appointment-scoped room</p>
                      <p className="font-mono text-[11px] text-[#64748B] mt-0.5 truncate">
                        {room.roomName}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button
                    size="lg"
                    className="bg-[#0B1F44] hover:bg-[#07152E]"
                    onClick={() => setInCall(true)}
                  >
                    <Icon name="ph:video-camera" size={18} />
                    Join video consultation
                  </Button>
                  <Button variant="secondary" size="lg" onClick={() => handleCopyLink(room.joinUrl)}>
                    <Icon name="ph:copy" size={16} />
                    Copy room URL
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Right 1/3: Clinical context, Rx & Records */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="p-5 space-y-4">
            <h2 className="text-[15px] font-medium text-[#0A1931]">Visit briefing</h2>
            <div className="space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Booking code</span>
                <span className="font-mono text-[#0A1931]">{appointment.uid}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Duration</span>
                <span className="font-mono tabular-nums text-[#0A1931]">
                  {appointment.consultationSnapshot.durationMinutes} min
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Status</span>
                <Badge tone="open">{appointment.status}</Badge>
              </div>
            </div>

            {appointment.patientNotes && (
              <div className="p-3 rounded-[10px] bg-[#F7F9FC] border border-[rgba(11,31,68,0.08)]">
                <p className="text-[11px] font-medium text-[#64748B]">Patient intake notes</p>
                <p className="text-[13px] text-[#0A1931] mt-1 leading-5">
                  {appointment.patientNotes}
                </p>
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-[15px] font-medium text-[#0A1931]">Clinical tools</h2>

            {appointment.prescriptionId ? (
              <Button
                className="w-full"
                variant="secondary"
                onClick={() => handleOpenRx(appointment._id)}
              >
                <Icon name="ph:prescription" size={16} />
                View / Download Rx ({appointment.rxCode})
              </Button>
            ) : participant.role === 'DOCTOR' ? (
              <Button className="w-full" onClick={() => setComposerOpen(true)}>
                <Icon name="ph:prescription" size={16} />
                Write digital prescription
              </Button>
            ) : (
              <p className="text-[12px] text-[#64748B] p-3 rounded-[8px] bg-[#F7F9FC] border border-[rgba(11,31,68,0.07)]">
                No prescription has been issued for this visit yet. Once issued, it appears here for PDF export.
              </p>
            )}

            {participant.role === 'DOCTOR' ? (
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => setRecordsOpen(true)}
              >
                <Icon name="ph:clipboard-text" size={16} />
                Patient medical records
              </Button>
            ) : (
              <Link
                to="/records"
                className="w-full h-10 px-4 rounded-[8px] border border-[rgba(11,31,68,0.16)] bg-[#FFFFFF] hover:bg-[#EDF2F8] text-[14px] font-medium text-[#0A1931] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Icon name="ph:paperclip" size={16} />
                Manage lab reports & Rx
              </Link>
            )}
          </Card>
        </div>
      </div>

      <PrescriptionViewerDialog
        prescription={viewerRx}
        open={Boolean(viewerRx)}
        onOpenChange={(open) => !open && setViewerRx(null)}
      />

      <PrescriptionComposerDialog
        appointment={appointment}
        open={composerOpen}
        onOpenChange={setComposerOpen}
        onCreated={() => {
          void queryClient.invalidateQueries({ queryKey: ['telehealth-room', id] });
        }}
      />

      <PatientRecordsDrawer
        patientId={appointment.patientId}
        patientName={appointment.patientSnapshot.name}
        appointmentId={appointment._id}
        open={recordsOpen}
        onOpenChange={setRecordsOpen}
      />
    </div>
  );
}
