export interface AppointmentIcsParams {
  uid: string;
  startUtc: Date;
  endUtc: Date;
  doctorName: string;
  doctorSpeciality: string;
  consultationTitle: string;
  durationMinutes: number;
  visitMode: 'IN_CLINIC' | 'ONLINE';
  status: string;
  location: string;
  joinUrl?: string | null;
  patientNotes?: string;
}

function formatIcsUtc(date: Date): string {
  const iso = date.toISOString(); // YYYY-MM-DDTHH:mm:ss.sssZ
  return iso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/** Escapes RFC 5545 text property values (`\`, `;`, `,`, newlines). */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/** Folds long iCalendar content lines at 75 octets per RFC 5545 Section 3.1. */
function foldIcsLine(line: string): string {
  if (line.length <= 75) return line;
  const parts: string[] = [];
  let remaining = line;
  parts.push(remaining.slice(0, 75));
  remaining = remaining.slice(75);
  while (remaining.length > 0) {
    parts.push(' ' + remaining.slice(0, 74));
    remaining = remaining.slice(74);
  }
  return parts.join('\r\n');
}

/** Builds a CRLF RFC 5545 calendar invite for clinical appointments. */
export function buildAppointmentIcs(params: AppointmentIcsParams): string {
  const isCancelled = params.status === 'CANCELLED' || params.status === 'REJECTED';
  const method = isCancelled ? 'CANCEL' : 'REQUEST';
  const veventStatus = isCancelled ? 'CANCELLED' : 'CONFIRMED';

  const summary = `${params.consultationTitle} — ${params.doctorName} (${params.uid})`;
  const descriptionParts = [
    `Pickdoc Clinical Appointment (${params.uid})`,
    `Physician: ${params.doctorName} (${params.doctorSpeciality})`,
    `Consultation: ${params.consultationTitle} (${params.durationMinutes} min)`,
    `Mode: ${params.visitMode === 'ONLINE' ? 'Online Video Consultation' : 'In-Clinic Visit'}`,
  ];
  if (params.joinUrl) {
    descriptionParts.push(`Video Room: ${params.joinUrl}`);
  }
  if (params.patientNotes && params.patientNotes.trim()) {
    descriptionParts.push(`Patient Notes: ${params.patientNotes.trim()}`);
  }

  const location =
    params.visitMode === 'ONLINE' && params.joinUrl ? params.joinUrl : params.location;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pickdoc//Clinical Scheduling//EN',
    'CALSCALE:GREGORIAN',
    `METHOD:${method}`,
    'BEGIN:VEVENT',
    `UID:${params.uid}@pickdoc.vercel.app`,
    `DTSTAMP:${formatIcsUtc(new Date())}`,
    `DTSTART:${formatIcsUtc(params.startUtc)}`,
    `DTEND:${formatIcsUtc(params.endUtc)}`,
    foldIcsLine(`SUMMARY:${escapeIcsText(summary)}`),
    foldIcsLine(`DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`),
    foldIcsLine(`LOCATION:${escapeIcsText(location)}`),
    `STATUS:${veventStatus}`,
  ];

  if (!isCancelled) {
    lines.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      foldIcsLine(`DESCRIPTION:Reminder: ${escapeIcsText(summary)} in 24 hours`),
      'TRIGGER:-PT24H',
      'END:VALARM',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      foldIcsLine(`DESCRIPTION:Reminder: ${escapeIcsText(summary)} in 1 hour`),
      'TRIGGER:-PT1H',
      'END:VALARM',
    );
  }

  lines.push('END:VEVENT', 'END:VCALENDAR', '');
  return lines.join('\r\n');
}
