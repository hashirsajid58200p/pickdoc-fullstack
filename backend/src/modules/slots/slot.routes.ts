import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { BadRequestError, ConflictError, NotFoundError } from '../../shared/errors.js';
import { optionalAuth, requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { bookingRateLimiter } from '../../shared/middleware/rateLimit.js';
import { validate } from '../../shared/middleware/validate.js';
import {
  type BusyRange,
  generateAvailableSlots,
  isSlotWithinDoctorSchedule,
  isValidIanaTimeZone,
  rangesOverlap,
} from '../../shared/time/slotEngine.js';
import { AppointmentModel } from '../bookings/appointment.model.js';
import { ConsultationTypeModel } from '../consultationTypes/consultationType.model.js';
import { DoctorModel } from '../doctors/doctor.model.js';
import { DoctorOutOfOfficeModel } from '../ooo/ooo.model.js';
import { DoctorScheduleModel } from '../schedules/schedule.model.js';
import { SlotHoldModel } from './slotHold.model.js';

export const slotRouter = Router();

const HOLD_TTL_MS = 5 * 60 * 1000; // 5-minute checkout lock

const getSlotsQuerySchema = z.object({
  doctorId: z.string().min(1),
  consultationTypeId: z.string().min(1),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeZone: z
    .string()
    .default('UTC')
    .refine((tz) => isValidIanaTimeZone(tz), 'Invalid IANA time zone'),
  excludeHoldToken: z.string().optional(),
  excludeAppointmentId: z.string().optional(),
});

const createHoldSchema = z.object({
  doctorId: z.string().min(1),
  consultationTypeId: z.string().min(1),
  startUtc: z.string().datetime(),
  excludeAppointmentId: z.string().optional(),
});

export async function collectDoctorBusyRanges(params: {
  doctorId: string;
  windowStartUtc: Date;
  windowEndUtc: Date;
  excludeHoldToken?: string;
  excludeAppointmentId?: string;
}): Promise<BusyRange[]> {
  const now = new Date();

  const appointmentFilter: Record<string, unknown> = {
    doctorId: params.doctorId,
    status: { $in: ['PENDING', 'ACCEPTED'] },
    bufferedStartUtc: { $lt: params.windowEndUtc },
    bufferedEndUtc: { $gt: params.windowStartUtc },
  };
  if (params.excludeAppointmentId) {
    appointmentFilter._id = { $ne: params.excludeAppointmentId };
  }

  const holdFilter: Record<string, unknown> = {
    doctorId: params.doctorId,
    expiresAt: { $gt: now },
    bufferedStartUtc: { $lt: params.windowEndUtc },
    bufferedEndUtc: { $gt: params.windowStartUtc },
  };
  if (params.excludeHoldToken) {
    holdFilter.holdToken = { $ne: params.excludeHoldToken };
  }

  const [appointments, oooEntries, activeHolds] = await Promise.all([
    AppointmentModel.find(appointmentFilter, { bufferedStartUtc: 1, bufferedEndUtc: 1 }).lean(),
    DoctorOutOfOfficeModel.find(
      {
        doctorId: params.doctorId,
        startUtc: { $lt: params.windowEndUtc },
        endUtc: { $gt: params.windowStartUtc },
      },
      { startUtc: 1, endUtc: 1 },
    ).lean(),
    SlotHoldModel.find(holdFilter, { bufferedStartUtc: 1, bufferedEndUtc: 1 }).lean(),
  ]);

  const ranges: BusyRange[] = [];
  for (const appt of appointments) {
    ranges.push({
      startMs: new Date(appt.bufferedStartUtc).getTime(),
      endMs: new Date(appt.bufferedEndUtc).getTime(),
    });
  }
  for (const ooo of oooEntries) {
    ranges.push({
      startMs: new Date(ooo.startUtc).getTime(),
      endMs: new Date(ooo.endUtc).getTime(),
    });
  }
  for (const hold of activeHolds) {
    ranges.push({
      startMs: new Date(hold.bufferedStartUtc).getTime(),
      endMs: new Date(hold.bufferedEndUtc).getTime(),
    });
  }
  return ranges;
}

slotRouter.get(
  '/',
  optionalAuth,
  validate({ query: getSlotsQuerySchema }),
  asyncHandler(async (req, res) => {
    const {
      doctorId,
      consultationTypeId,
      fromDate,
      toDate,
      timeZone,
      excludeHoldToken,
      excludeAppointmentId,
    } = req.validatedQuery as z.infer<typeof getSlotsQuerySchema>;

    const [doctor, schedule, consultationType] = await Promise.all([
      DoctorModel.findById(doctorId).lean(),
      DoctorScheduleModel.findOne({ doctorId }).lean(),
      ConsultationTypeModel.findOne({
        _id: consultationTypeId,
        doctorId,
        isActive: true,
      }).lean(),
    ]);

    if (!doctor) throw new NotFoundError('Physician not found');
    if (!doctor.acceptingBookings) {
      res.json({
        success: true,
        data: {
          slots: {},
          doctorTimeZone: schedule?.timeZone ?? 'America/New_York',
          acceptingBookings: false,
        },
      });
      return;
    }
    if (!consultationType) throw new NotFoundError('Consultation type not found or inactive');
    if (!schedule) {
      res.json({
        success: true,
        data: { slots: {}, doctorTimeZone: 'America/New_York', acceptingBookings: true },
      });
      return;
    }

    // Clamp range to max 45 days per request to protect server resources
    const fromMs = new Date(`${fromDate}T00:00:00Z`).getTime();
    const toMs = new Date(`${toDate}T23:59:59Z`).getTime();
    if (toMs < fromMs || toMs - fromMs > 46 * 24 * 60 * 60 * 1000) {
      throw new BadRequestError('Date range must be between 1 and 45 days');
    }

    const paddedStart = new Date(fromMs - 48 * 60 * 60 * 1000);
    const paddedEnd = new Date(toMs + 48 * 60 * 60 * 1000);

    const busyRanges = await collectDoctorBusyRanges({
      doctorId,
      windowStartUtc: paddedStart,
      windowEndUtc: paddedEnd,
      excludeHoldToken,
      excludeAppointmentId,
    });

    const slots = generateAvailableSlots({
      fromDate,
      toDate,
      patientTimeZone: timeZone,
      doctorTimeZone: schedule.timeZone,
      weeklyHours: schedule.weeklyHours,
      dateOverrides: schedule.dateOverrides,
      durationMinutes: consultationType.durationMinutes,
      slotIntervalMinutes: consultationType.slotIntervalMinutes,
      beforeBufferMinutes: consultationType.beforeBufferMinutes,
      afterBufferMinutes: consultationType.afterBufferMinutes,
      minimumBookingNoticeMinutes: consultationType.minimumBookingNoticeMinutes,
      bookingWindowDays: consultationType.bookingWindowDays,
      busyRanges,
    });

    res.json({
      success: true,
      data: {
        slots,
        doctorTimeZone: schedule.timeZone,
        patientTimeZone: timeZone,
        acceptingBookings: true,
      },
    });
  }),
);

// Acquire 5-minute temporary checkout slot hold
slotRouter.post(
  '/hold',
  requireAuth,
  requireRole('PATIENT'),
  bookingRateLimiter,
  validate({ body: createHoldSchema }),
  asyncHandler(async (req, res) => {
    const { doctorId, consultationTypeId, startUtc, excludeAppointmentId } = req.body as z.infer<
      typeof createHoldSchema
    >;

    const [doctor, schedule, consultationType] = await Promise.all([
      DoctorModel.findById(doctorId).lean(),
      DoctorScheduleModel.findOne({ doctorId }).lean(),
      ConsultationTypeModel.findOne({
        _id: consultationTypeId,
        doctorId,
        isActive: true,
      }).lean(),
    ]);

    if (!doctor || !doctor.acceptingBookings) {
      throw new NotFoundError('Physician is not currently accepting bookings');
    }
    if (!schedule || !consultationType) {
      throw new NotFoundError('Schedule or consultation type not found');
    }

    const start = new Date(startUtc);
    const check = isSlotWithinDoctorSchedule({
      startUtc: start,
      doctorTimeZone: schedule.timeZone,
      weeklyHours: schedule.weeklyHours,
      dateOverrides: schedule.dateOverrides,
      durationMinutes: consultationType.durationMinutes,
      minimumBookingNoticeMinutes: consultationType.minimumBookingNoticeMinutes,
      bookingWindowDays: consultationType.bookingWindowDays,
    });
    if (!check.valid) {
      throw new BadRequestError(check.reason ?? 'Invalid slot');
    }

    const end = new Date(start.getTime() + consultationType.durationMinutes * 60_000);
    const bufferedStart = new Date(
      start.getTime() - consultationType.beforeBufferMinutes * 60_000,
    );
    const bufferedEnd = new Date(end.getTime() + consultationType.afterBufferMinutes * 60_000);

    // Release any previous active hold held by this same patient for this doctor
    await SlotHoldModel.deleteMany({ doctorId, heldByUserId: req.auth!.id });

    const busyRanges = await collectDoctorBusyRanges({
      doctorId,
      windowStartUtc: new Date(bufferedStart.getTime() - 60_000),
      windowEndUtc: new Date(bufferedEnd.getTime() + 60_000),
      excludeAppointmentId,
    });

    const hasConflict = busyRanges.some((busy) =>
      rangesOverlap(bufferedStart.getTime(), bufferedEnd.getTime(), busy.startMs, busy.endMs),
    );
    if (hasConflict) {
      throw new ConflictError('This time slot is no longer available');
    }

    const holdToken = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + HOLD_TTL_MS);

    await SlotHoldModel.create({
      doctorId,
      consultationTypeId,
      heldByUserId: req.auth!.id,
      holdToken,
      startUtc: start,
      endUtc: end,
      bufferedStartUtc: bufferedStart,
      bufferedEndUtc: bufferedEnd,
      expiresAt,
    });

    res.status(201).json({
      success: true,
      data: {
        holdToken,
        startUtc: start.toISOString(),
        endUtc: end.toISOString(),
        expiresAt: expiresAt.toISOString(),
      },
    });
  }),
);

slotRouter.delete(
  '/hold/:holdToken',
  requireAuth,
  requireRole('PATIENT'),
  asyncHandler(async (req, res) => {
    await SlotHoldModel.deleteOne({
      holdToken: req.params.holdToken,
      heldByUserId: req.auth!.id,
    });
    res.json({ success: true, message: 'Slot hold released' });
  }),
);
