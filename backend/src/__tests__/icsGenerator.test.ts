import { describe, expect, it } from 'vitest';
import { buildAppointmentIcs, escapeIcsText } from '../shared/calendar/icsGenerator.js';

describe('RFC 5545 .ics calendar generator', () => {
  it('generates valid CRLF VCALENDAR with UTC timestamps, escaped text, and VALARM reminders', () => {
    const ics = buildAppointmentIcs({
      uid: 'APT-ICS100',
      startUtc: new Date('2026-12-10T14:30:00.000Z'),
      endUtc: new Date('2026-12-10T15:00:00.000Z'),
      doctorName: 'Dr. Nadia Farooq',
      doctorSpeciality: 'Cardiology',
      consultationTitle: 'Follow-up, Blood Pressure; Lipids',
      durationMinutes: 30,
      visitMode: 'ONLINE',
      status: 'ACCEPTED',
      location: 'https://meet.jit.si/pickdoc-apt-ics100-abc',
      joinUrl: 'https://meet.jit.si/pickdoc-apt-ics100-abc',
      patientNotes: 'Morning readings attached\nSee lab panel',
    });

    expect(ics.includes('\r\n')).toBe(true);
    expect(ics).toContain('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Pickdoc//Clinical Scheduling//EN');
    expect(ics).toContain('METHOD:REQUEST');
    expect(ics).toContain('UID:APT-ICS100@pickdoc.vercel.app');
    expect(ics).toContain('DTSTART:20261210T143000Z');
    expect(ics).toContain('DTEND:20261210T150000Z');
    expect(ics).toContain('STATUS:CONFIRMED');
    expect(ics).toContain('TRIGGER:-PT24H');
    expect(ics).toContain('TRIGGER:-PT1H');
    expect(ics).toContain('Follow-up\\, Blood Pressure\\; Lipids');
    expect(escapeIcsText('Line 1\nLine 2; a,b\\c')).toBe('Line 1\\nLine 2\\; a\\,b\\\\c');
  });

  it('emits METHOD:CANCEL and STATUS:CANCELLED without alarms when appointment is cancelled', () => {
    const ics = buildAppointmentIcs({
      uid: 'APT-CAN999',
      startUtc: new Date('2026-12-10T14:30:00.000Z'),
      endUtc: new Date('2026-12-10T15:00:00.000Z'),
      doctorName: 'Dr. Daniel Cho',
      doctorSpeciality: 'General Medicine',
      consultationTitle: 'Standard Visit',
      durationMinutes: 30,
      visitMode: 'IN_CLINIC',
      status: 'CANCELLED',
      location: '185 Beacon Clinical Center, Boston',
    });

    expect(ics).toContain('METHOD:CANCEL');
    expect(ics).toContain('STATUS:CANCELLED');
    expect(ics).not.toContain('BEGIN:VALARM');
  });
});
