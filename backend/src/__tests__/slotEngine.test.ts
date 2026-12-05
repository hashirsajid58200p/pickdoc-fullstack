import { describe, expect, it } from 'vitest';
import { generateAvailableSlots, isSlotWithinDoctorSchedule } from '../shared/time/slotEngine.js';

describe('slotEngine (DST-safe Temporal scheduling)', () => {
  const weekdaySchedule = [1, 2, 3, 4, 5].map((dayOfWeek) => ({
    dayOfWeek,
    intervals: [{ startMinute: 9 * 60, endMinute: 12 * 60 }], // 09:00 - 12:00
  }));

  it('generates slots across weekly hours and subtracts buffered busy ranges', () => {
    // Monday 2027-01-11 in America/New_York (EST = UTC-5) -> 09:00 NY = 14:00 UTC
    const slots = generateAvailableSlots({
      fromDate: '2027-01-11',
      toDate: '2027-01-11',
      patientTimeZone: 'America/New_York',
      doctorTimeZone: 'America/New_York',
      weeklyHours: weekdaySchedule,
      dateOverrides: [],
      durationMinutes: 30,
      slotIntervalMinutes: 30,
      beforeBufferMinutes: 0,
      afterBufferMinutes: 10,
      minimumBookingNoticeMinutes: 60,
      bookingWindowDays: 30,
      busyRanges: [
        {
          // Booked 10:00-10:30 EST (+10m buffer -> 10:40 EST) = 15:00-15:40 UTC
          startMs: Date.parse('2027-01-11T15:00:00Z'),
          endMs: Date.parse('2027-01-11T15:40:00Z'),
        },
      ],
      nowUtc: new Date('2027-01-10T12:00:00Z'),
    });

    const daySlots = slots['2027-01-11'] ?? [];
    const starts = daySlots.map((s) => s.startUtc);
    // 09:00 (14:00Z) ok; 09:30 (14:30Z) buffered end 15:10Z overlaps 15:00Z -> blocked!
    // 10:00 (15:00Z) blocked; 10:30 (15:30Z) overlaps 15:40Z -> blocked!
    // 11:00 (16:00Z) ok; 11:30 (16:30Z) ok
    expect(starts).toEqual([
      '2027-01-11T14:00:00.000Z',
      '2027-01-11T16:00:00.000Z',
      '2027-01-11T16:30:00.000Z',
    ]);
  });

  it('respects date overrides (both full-day unavailable and custom hours)', () => {
    const slots = generateAvailableSlots({
      fromDate: '2027-01-11',
      toDate: '2027-01-12',
      patientTimeZone: 'America/New_York',
      doctorTimeZone: 'America/New_York',
      weeklyHours: weekdaySchedule,
      dateOverrides: [
        { date: '2027-01-11', isUnavailable: true, intervals: [] },
        { date: '2027-01-12', isUnavailable: false, intervals: [{ startMinute: 15 * 60, endMinute: 16 * 60 }] },
      ],
      durationMinutes: 30,
      slotIntervalMinutes: 30,
      beforeBufferMinutes: 0,
      afterBufferMinutes: 0,
      minimumBookingNoticeMinutes: 0,
      bookingWindowDays: 30,
      busyRanges: [],
      nowUtc: new Date('2027-01-10T12:00:00Z'),
    });

    expect(slots['2027-01-11']).toBeUndefined();
    expect(slots['2027-01-12']?.map((s) => s.startUtc)).toEqual([
      '2027-01-12T20:00:00.000Z',
      '2027-01-12T20:30:00.000Z',
    ]);
  });

  it('handles US Spring Forward DST transition accurately without UTC drift', () => {
    // 2027-03-14 is Spring Forward in America/New_York (EST UTC-5 -> EDT UTC-4 at 02:00)
    // Monday 2027-03-15 09:00 NY MUST be 13:00 UTC (EDT), whereas Friday 2027-03-12 09:00 NY is 14:00 UTC (EST)
    const slots = generateAvailableSlots({
      fromDate: '2027-03-12',
      toDate: '2027-03-15',
      patientTimeZone: 'America/New_York',
      doctorTimeZone: 'America/New_York',
      weeklyHours: weekdaySchedule,
      dateOverrides: [],
      durationMinutes: 60,
      slotIntervalMinutes: 60,
      beforeBufferMinutes: 0,
      afterBufferMinutes: 0,
      minimumBookingNoticeMinutes: 0,
      bookingWindowDays: 30,
      busyRanges: [],
      nowUtc: new Date('2027-03-10T00:00:00Z'),
    });

    expect(slots['2027-03-12']?.[0].startUtc).toBe('2027-03-12T14:00:00.000Z');
    expect(slots['2027-03-15']?.[0].startUtc).toBe('2027-03-15T13:00:00.000Z');
  });

  it('buckets slots under patient IANA timezone date when crossing midnight', () => {
    // 2027-01-11 16:00 NY (EST) = 21:00 UTC = 2027-01-12 02:00 Asia/Karachi (UTC+5)
    const slots = generateAvailableSlots({
      fromDate: '2027-01-12',
      toDate: '2027-01-12',
      patientTimeZone: 'Asia/Karachi',
      doctorTimeZone: 'America/New_York',
      weeklyHours: [{ dayOfWeek: 1, intervals: [{ startMinute: 16 * 60, endMinute: 17 * 60 }] }],
      dateOverrides: [],
      durationMinutes: 30,
      slotIntervalMinutes: 30,
      beforeBufferMinutes: 0,
      afterBufferMinutes: 0,
      minimumBookingNoticeMinutes: 0,
      bookingWindowDays: 30,
      busyRanges: [],
      nowUtc: new Date('2027-01-10T00:00:00Z'),
    });

    expect(slots['2027-01-12']?.map((s) => s.startUtc)).toEqual([
      '2027-01-11T21:00:00.000Z',
      '2027-01-11T21:30:00.000Z',
    ]);
  });

  it('enforces minimum booking notice in isSlotWithinDoctorSchedule', () => {
    const check = isSlotWithinDoctorSchedule({
      startUtc: new Date('2027-01-11T14:00:00Z'),
      doctorTimeZone: 'America/New_York',
      weeklyHours: weekdaySchedule,
      dateOverrides: [],
      durationMinutes: 30,
      minimumBookingNoticeMinutes: 120,
      bookingWindowDays: 30,
      nowUtc: new Date('2027-01-11T13:00:00Z'), // only 60 min before
    });

    expect(check.valid).toBe(false);
    expect(check.reason).toMatch(/120 minutes/i);
  });
});
