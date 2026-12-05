import { Temporal } from 'temporal-polyfill';
import type { IDateOverride, ITimeInterval, IWeeklyDayRule } from '../../modules/schedules/schedule.model.js';

export interface BusyRange {
  startMs: number;
  endMs: number;
}

export interface SlotGenerationInput {
  fromDate: string; // YYYY-MM-DD in patientTimeZone
  toDate: string; // YYYY-MM-DD in patientTimeZone
  patientTimeZone: string;
  doctorTimeZone: string;
  weeklyHours: IWeeklyDayRule[];
  dateOverrides: IDateOverride[];
  durationMinutes: number;
  slotIntervalMinutes: number;
  beforeBufferMinutes: number;
  afterBufferMinutes: number;
  minimumBookingNoticeMinutes: number;
  bookingWindowDays: number;
  busyRanges: BusyRange[]; // Active appointments (buffered) + OOO + active holds
  nowUtc?: Date;
}

export interface GeneratedSlot {
  startUtc: string; // ISO UTC
  endUtc: string; // ISO UTC
  dateInPatientTz: string; // YYYY-MM-DD
  dateInDoctorTz: string; // YYYY-MM-DD
}

export function isValidIanaTimeZone(tz: string): boolean {
  try {
    Temporal.Now.zonedDateTimeISO(tz);
    return true;
  } catch {
    return false;
  }
}

export function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart;
}

function getIntervalsForDoctorDate(
  plainDate: Temporal.PlainDate,
  weeklyHours: IWeeklyDayRule[],
  dateOverrides: IDateOverride[],
): ITimeInterval[] {
  const dateStr = plainDate.toString();
  const override = dateOverrides.find((o) => o.date === dateStr);
  if (override) {
    return override.isUnavailable ? [] : override.intervals;
  }
  // Temporal dayOfWeek: 1 = Monday .. 7 = Sunday; convert to JS 0 = Sunday .. 6 = Saturday
  const jsDayOfWeek = plainDate.dayOfWeek === 7 ? 0 : plainDate.dayOfWeek;
  const rule = weeklyHours.find((w) => w.dayOfWeek === jsDayOfWeek);
  return rule ? rule.intervals : [];
}

function zonedDateTimeAtMinute(
  date: Temporal.PlainDate,
  totalMinutes: number,
  timeZone: string,
): Temporal.ZonedDateTime {
  if (totalMinutes >= 1440) {
    const nextDay = date.add({ days: 1 });
    return Temporal.ZonedDateTime.from(
      {
        year: nextDay.year,
        month: nextDay.month,
        day: nextDay.day,
        hour: 0,
        minute: 0,
        second: 0,
        timeZone,
      },
      { disambiguation: 'compatible' },
    );
  }
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  return Temporal.ZonedDateTime.from(
    {
      year: date.year,
      month: date.month,
      day: date.day,
      hour,
      minute,
      second: 0,
      timeZone,
    },
    { disambiguation: 'compatible' },
  );
}

/**
 * Generates DST-safe UTC slots for a doctor across [fromDate, toDate] in patientTimeZone.
 */
export function generateAvailableSlots(input: SlotGenerationInput): Record<string, GeneratedSlot[]> {
  const nowMs = (input.nowUtc ?? new Date()).getTime();
  const earliestAllowedMs = nowMs + input.minimumBookingNoticeMinutes * 60_000;
  const latestAllowedMs = nowMs + input.bookingWindowDays * 24 * 60 * 60_000;

  const startPatientDate = Temporal.PlainDate.from(input.fromDate);
  const endPatientDate = Temporal.PlainDate.from(input.toDate);

  // Convert patient date boundaries to exact UTC instants
  const rangeStartZdt = Temporal.ZonedDateTime.from(
    {
      year: startPatientDate.year,
      month: startPatientDate.month,
      day: startPatientDate.day,
      hour: 0,
      minute: 0,
      second: 0,
      timeZone: input.patientTimeZone,
    },
    { disambiguation: 'compatible' },
  );
  const rangeEndZdt = Temporal.ZonedDateTime.from(
    {
      year: endPatientDate.year,
      month: endPatientDate.month,
      day: endPatientDate.day,
      hour: 23,
      minute: 59,
      second: 59,
      timeZone: input.patientTimeZone,
    },
    { disambiguation: 'compatible' },
  );

  const rangeStartMs = rangeStartZdt.epochMilliseconds;
  const rangeEndMs = rangeEndZdt.epochMilliseconds;

  // Iterate doctor calendar days covering the patient UTC window (+/- 1 day safety margin for TZ offsets)
  let cursorDoctorDate = rangeStartZdt.withTimeZone(input.doctorTimeZone).toPlainDate().subtract({ days: 1 });
  const lastDoctorDate = rangeEndZdt.withTimeZone(input.doctorTimeZone).toPlainDate().add({ days: 1 });

  const durationMs = input.durationMinutes * 60_000;
  const stepMs = input.slotIntervalMinutes * 60_000;
  const beforeBufferMs = input.beforeBufferMinutes * 60_000;
  const afterBufferMs = input.afterBufferMinutes * 60_000;

  const grouped: Record<string, GeneratedSlot[]> = {};
  const seenStartMs = new Set<number>();

  while (Temporal.PlainDate.compare(cursorDoctorDate, lastDoctorDate) <= 0) {
    const intervals = getIntervalsForDoctorDate(
      cursorDoctorDate,
      input.weeklyHours,
      input.dateOverrides,
    );

    for (const interval of intervals) {
      if (interval.endMinute <= interval.startMinute) continue;

      const winStart = zonedDateTimeAtMinute(cursorDoctorDate, interval.startMinute, input.doctorTimeZone);
      const winEnd = zonedDateTimeAtMinute(cursorDoctorDate, interval.endMinute, input.doctorTimeZone);

      let slotStartMs = winStart.epochMilliseconds;
      const winEndMs = winEnd.epochMilliseconds;

      while (slotStartMs + durationMs <= winEndMs) {
        const slotEndMs = slotStartMs + durationMs;

        if (
          slotStartMs >= rangeStartMs &&
          slotStartMs <= rangeEndMs &&
          slotStartMs >= earliestAllowedMs &&
          slotStartMs <= latestAllowedMs &&
          !seenStartMs.has(slotStartMs)
        ) {
          const bufferedStart = slotStartMs - beforeBufferMs;
          const bufferedEnd = slotEndMs + afterBufferMs;

          const hasConflict = input.busyRanges.some((busy) =>
            rangesOverlap(bufferedStart, bufferedEnd, busy.startMs, busy.endMs),
          );

          if (!hasConflict) {
            seenStartMs.add(slotStartMs);
            const startInstant = Temporal.Instant.fromEpochMilliseconds(slotStartMs);
            const dateInPatientTz = startInstant.toZonedDateTimeISO(input.patientTimeZone).toPlainDate().toString();
            const dateInDoctorTz = cursorDoctorDate.toString();

            if (!grouped[dateInPatientTz]) {
              grouped[dateInPatientTz] = [];
            }

            grouped[dateInPatientTz].push({
              startUtc: new Date(slotStartMs).toISOString(),
              endUtc: new Date(slotEndMs).toISOString(),
              dateInPatientTz,
              dateInDoctorTz,
            });
          }
        }

        slotStartMs += stepMs;
      }
    }

    cursorDoctorDate = cursorDoctorDate.add({ days: 1 });
  }

  for (const key of Object.keys(grouped)) {
    grouped[key].sort((a, b) => (a.startUtc < b.startUtc ? -1 : 1));
  }

  return grouped;
}

/**
 * Validates that a specific proposed startUtc falls within the doctor's schedule, notice, and window.
 */
export function isSlotWithinDoctorSchedule(params: {
  startUtc: Date;
  doctorTimeZone: string;
  weeklyHours: IWeeklyDayRule[];
  dateOverrides: IDateOverride[];
  durationMinutes: number;
  minimumBookingNoticeMinutes: number;
  bookingWindowDays: number;
  nowUtc?: Date;
}): { valid: boolean; reason?: string } {
  const nowMs = (params.nowUtc ?? new Date()).getTime();
  const startMs = params.startUtc.getTime();
  const endMs = startMs + params.durationMinutes * 60_000;

  if (Number.isNaN(startMs)) {
    return { valid: false, reason: 'Invalid start time' };
  }
  if (startMs < nowMs + params.minimumBookingNoticeMinutes * 60_000) {
    return {
      valid: false,
      reason: `Bookings require at least ${params.minimumBookingNoticeMinutes} minutes advance notice`,
    };
  }
  if (startMs > nowMs + params.bookingWindowDays * 24 * 60 * 60_000) {
    return {
      valid: false,
      reason: `Bookings can only be scheduled up to ${params.bookingWindowDays} days in advance`,
    };
  }

  const doctorStartZdt = Temporal.Instant.fromEpochMilliseconds(startMs).toZonedDateTimeISO(
    params.doctorTimeZone,
  );
  const doctorDate = doctorStartZdt.toPlainDate();
  const intervals = getIntervalsForDoctorDate(doctorDate, params.weeklyHours, params.dateOverrides);

  const fitsInterval = intervals.some((interval) => {
    const winStart = zonedDateTimeAtMinute(doctorDate, interval.startMinute, params.doctorTimeZone);
    const winEnd = zonedDateTimeAtMinute(doctorDate, interval.endMinute, params.doctorTimeZone);
    return startMs >= winStart.epochMilliseconds && endMs <= winEnd.epochMilliseconds;
  });

  if (!fitsInterval) {
    return { valid: false, reason: 'Selected time falls outside the physician working schedule' };
  }

  return { valid: true };
}
