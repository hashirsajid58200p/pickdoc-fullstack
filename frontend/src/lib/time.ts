import { Temporal } from 'temporal-polyfill';

export const COMMON_TIMEZONES = [
  'Asia/Karachi',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
  'UTC',
] as const;

export function detectUserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function formatUtcTimeInTz(
  isoUtc: string,
  timeZone: string,
  hour12: boolean,
): string {
  try {
    const zdt = Temporal.Instant.from(isoUtc).toZonedDateTimeISO(timeZone);
    return new Date(zdt.epochMilliseconds).toLocaleTimeString('en-US', {
      timeZone,
      hour: hour12 ? 'numeric' : '2-digit',
      minute: '2-digit',
      hour12,
    });
  } catch {
    return new Date(isoUtc).toLocaleTimeString('en-US', {
      hour: hour12 ? 'numeric' : '2-digit',
      minute: '2-digit',
      hour12,
    });
  }
}

export function formatUtcDateInTz(
  isoUtc: string,
  timeZone: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  },
): string {
  return new Date(isoUtc).toLocaleDateString('en-US', {
    timeZone,
    ...options,
  });
}

export function formatTimeZoneOffset(timeZone: string): string {
  try {
    const zdt = Temporal.Now.zonedDateTimeISO(timeZone);
    return `GMT${zdt.offset}`;
  } catch {
    return 'GMT+00:00';
  }
}

export function getMonthRangeIso(year: number, monthIndex0: number): {
  fromDate: string;
  toDate: string;
} {
  const start = Temporal.PlainDate.from({ year, month: monthIndex0 + 1, day: 1 });
  const end = start.add({ months: 1 }).subtract({ days: 1 });
  return {
    fromDate: start.toString(),
    toDate: end.toString(),
  };
}
