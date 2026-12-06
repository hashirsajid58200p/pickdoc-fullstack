import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../../config/env.js';
import { buildAppointmentIcs } from '../../shared/calendar/icsGenerator.js';

export type BookingEmailEvent = 'BOOKED' | 'RESCHEDULED' | 'CANCELLED' | 'PRESCRIPTION_ISSUED';

export interface SendBookingNotificationParams {
  event: BookingEmailEvent;
  toEmail: string;
  patientName: string;
  doctorName: string;
  doctorSpeciality: string;
  appointmentUid: string;
  consultationTitle: string;
  durationMinutes: number;
  visitMode: 'IN_CLINIC' | 'ONLINE';
  startUtc: Date;
  endUtc: Date;
  patientTimeZone: string;
  location: string;
  joinUrl?: string | null;
  reason?: string | null;
  rxCode?: string | null;
}

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return cachedTransporter;
}

function formatInTimeZone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Sends a light-mode clinical notification email with `.ics` invite when SMTP is configured, or dry-runs cleanly. */
export async function sendBookingNotificationEmail(
  params: SendBookingNotificationParams,
): Promise<{ sent: boolean; dryRun: boolean }> {
  const localTime = formatInTimeZone(params.startUtc, params.patientTimeZone);

  const subjectByEvent: Record<BookingEmailEvent, string> = {
    BOOKED: `Pickdoc: Appointment confirmed (${params.appointmentUid})`,
    RESCHEDULED: `Pickdoc: Appointment rescheduled (${params.appointmentUid})`,
    CANCELLED: `Pickdoc: Appointment cancelled (${params.appointmentUid})`,
    PRESCRIPTION_ISSUED: `Pickdoc: Prescription ${params.rxCode ?? ''} ready (${params.appointmentUid})`.trim(),
  };

  const headlineByEvent: Record<BookingEmailEvent, string> = {
    BOOKED: 'Appointment confirmed',
    RESCHEDULED: 'Appointment rescheduled',
    CANCELLED: 'Appointment cancelled',
    PRESCRIPTION_ISSUED: 'Digital prescription issued',
  };

  const subject = subjectByEvent[params.event];
  const headline = headlineByEvent[params.event];

  const textLines = [
    `Hello ${params.patientName},`,
    '',
    `${headline} on Pickdoc (${params.appointmentUid}).`,
    `Physician: ${params.doctorName} (${params.doctorSpeciality})`,
    `Visit: ${params.consultationTitle} (${params.durationMinutes} min · ${params.visitMode === 'ONLINE' ? 'Online Video' : 'In-Clinic'})`,
    `When: ${localTime}`,
    `Location: ${params.visitMode === 'ONLINE' && params.joinUrl ? params.joinUrl : params.location}`,
  ];
  if (params.rxCode) textLines.push(`Prescription Code: ${params.rxCode}`);
  if (params.reason) textLines.push(`Note: ${params.reason}`);
  textLines.push('', 'Questions? Contact scheduling@pickdoc.org');

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#F7F9FC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0A1931;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
      <div style="background:#0B1F44;padding:18px 24px;color:#FFFFFF;font-weight:600;font-size:18px;">
        Pickdoc · ${escapeHtml(headline)}
      </div>
      <div style="padding:24px;font-size:14px;line-height:1.6;color:#0A1931;">
        <p style="margin-top:0;">Hello ${escapeHtml(params.patientName)},</p>
        <table style="width:100%;border-collapse:collapse;background:#F7F9FC;border:1px solid #E2E8F0;border-radius:8px;margin:16px 0;">
          <tr><td style="padding:10px 14px;color:#64748B;width:130px;">Booking code</td><td style="padding:10px 14px;font-family:monospace;font-weight:600;">${escapeHtml(params.appointmentUid)}</td></tr>
          <tr><td style="padding:10px 14px;color:#64748B;">Physician</td><td style="padding:10px 14px;">${escapeHtml(params.doctorName)} (${escapeHtml(params.doctorSpeciality)})</td></tr>
          <tr><td style="padding:10px 14px;color:#64748B;">Visit type</td><td style="padding:10px 14px;">${escapeHtml(params.consultationTitle)} · ${params.durationMinutes} min</td></tr>
          <tr><td style="padding:10px 14px;color:#64748B;">Time</td><td style="padding:10px 14px;">${escapeHtml(localTime)}</td></tr>
          <tr><td style="padding:10px 14px;color:#64748B;">Location</td><td style="padding:10px 14px;">${escapeHtml(params.visitMode === 'ONLINE' && params.joinUrl ? params.joinUrl : params.location)}</td></tr>
          ${params.rxCode ? `<tr><td style="padding:10px 14px;color:#64748B;">Prescription</td><td style="padding:10px 14px;font-family:monospace;font-weight:600;">${escapeHtml(params.rxCode)}</td></tr>` : ''}
        </table>
        ${params.reason ? `<p style="color:#475569;"><strong>Note:</strong> ${escapeHtml(params.reason)}</p>` : ''}
        <p style="color:#64748B;font-size:12px;margin-bottom:0;">Pickdoc Clinical Scheduling · scheduling@pickdoc.org</p>
      </div>
    </div>
  </body>
</html>`;

  const attachments: Array<{ filename: string; content: string; contentType: string }> = [];
  if (params.event === 'BOOKED' || params.event === 'RESCHEDULED' || params.event === 'CANCELLED') {
    const icsContent = buildAppointmentIcs({
      uid: params.appointmentUid,
      startUtc: params.startUtc,
      endUtc: params.endUtc,
      doctorName: params.doctorName,
      doctorSpeciality: params.doctorSpeciality,
      consultationTitle: params.consultationTitle,
      durationMinutes: params.durationMinutes,
      visitMode: params.visitMode,
      status: params.event === 'CANCELLED' ? 'CANCELLED' : 'ACCEPTED',
      location: params.location,
      joinUrl: params.joinUrl,
    });
    attachments.push({
      filename: `Pickdoc-${params.appointmentUid}.ics`,
      content: icsContent,
      contentType: 'text/calendar; charset=utf-8',
    });
  }

  const transporter = getTransporter();
  if (!transporter) {
    if (env.NODE_ENV !== 'test') {
      console.info(
        `[email dry-run] ${params.event} -> ${params.toEmail} (${params.appointmentUid})`,
      );
    }
    return { sent: false, dryRun: true };
  }

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: params.toEmail,
    subject,
    text: textLines.join('\n'),
    html,
    attachments,
  });

  return { sent: true, dryRun: false };
}
