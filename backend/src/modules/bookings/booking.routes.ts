import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors.js';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { bookingRateLimiter } from '../../shared/middleware/rateLimit.js';
import { validate } from '../../shared/middleware/validate.js';
import {
  isSlotWithinDoctorSchedule,
  isValidIanaTimeZone,
  rangesOverlap,
} from '../../shared/time/slotEngine.js';
import { recordAppointmentAudit } from '../audit/audit.service.js';
import { ConsultationTypeModel } from '../consultationTypes/consultationType.model.js';
import { DoctorModel } from '../doctors/doctor.model.js';
import { ReviewModel } from '../reviews/review.model.js';
import { DoctorScheduleModel } from '../schedules/schedule.model.js';
import { collectDoctorBusyRanges } from '../slots/slot.routes.js';
import { SlotHoldModel } from '../slots/slotHold.model.js';
import { UserModel } from '../users/user.model.js';
import { AppointmentModel, type BookingStatus } from './appointment.model.js';

export const bookingRouter = Router();

const createBookingSchema = z.object({
  doctorId: z.string().min(1),
  consultationTypeId: z.string().min(1),
  startUtc: z.string().datetime(),
  patientTimeZone: z
    .string()
    .default('UTC')
    .refine((tz) => isValidIanaTimeZone(tz), 'Invalid IANA time zone'),
  patientNotes: z.string().trim().max(1000).optional().default(''),
  paymentChoice: z.enum(['STRIPE', 'PAY_AT_CLINIC']).default('PAY_AT_CLINIC'),
  holdToken: z.string().optional(),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

const cancelBookingSchema = z.object({
  reason: z.string().trim().min(3, 'Please provide a brief cancellation reason').max(500),
});

const rescheduleBookingSchema = z.object({
  newStartUtc: z.string().datetime(),
  patientTimeZone: z
    .string()
    .optional()
    .refine((tz) => !tz || isValidIanaTimeZone(tz), 'Invalid IANA time zone'),
  holdToken: z.string().optional(),
  reason: z.string().trim().max(500).optional().default('Rescheduled by participant'),
});

const doctorStatusUpdateSchema = z.object({
  status: z.enum(['ACCEPTED', 'REJECTED', 'COMPLETED', 'NO_SHOW']),
  reason: z.string().trim().max(500).optional(),
});

const listBookingsQuerySchema = z.object({
  status: z.string().optional(),
  tab: z.enum(['upcoming', 'past', 'cancelled', 'all']).optional().default('all'),
  doctorId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

function generateBookingUid(): string {
  return `APT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

// Patient: Create atomic appointment
bookingRouter.post(
  '/',
  requireAuth,
  requireRole('PATIENT'),
  bookingRateLimiter,
  validate({ body: createBookingSchema }),
  asyncHandler(async (req, res) => {
    const input = req.body as z.infer<typeof createBookingSchema>;
    const patientId = req.auth!.id;

    // Idempotency return if client retried exact request
    if (input.idempotencyKey) {
      const existingIdempotent = await AppointmentModel.findOne({
        idempotencyKey: input.idempotencyKey,
        patientId,
      }).lean();
      if (existingIdempotent) {
        res.status(200).json({ success: true, data: existingIdempotent, idempotentReplay: true });
        return;
      }
    }

    const [patient, doctor, schedule, consultationType] = await Promise.all([
      UserModel.findById(patientId).lean(),
      DoctorModel.findById(input.doctorId).lean(),
      DoctorScheduleModel.findOne({ doctorId: input.doctorId }).lean(),
      ConsultationTypeModel.findOne({
        _id: input.consultationTypeId,
        doctorId: input.doctorId,
        isActive: true,
      }).lean(),
    ]);

    if (!patient) throw new NotFoundError('Patient account not found');
    if (!doctor || !doctor.acceptingBookings) {
      throw new BadRequestError('Physician is not currently accepting bookings');
    }
    if (!schedule || !consultationType) {
      throw new NotFoundError('Doctor schedule or consultation type not found');
    }
    if (input.paymentChoice === 'PAY_AT_CLINIC' && !consultationType.allowPayAtClinic) {
      throw new BadRequestError('This consultation type requires online payment');
    }

    const startUtc = new Date(input.startUtc);
    const scheduleCheck = isSlotWithinDoctorSchedule({
      startUtc,
      doctorTimeZone: schedule.timeZone,
      weeklyHours: schedule.weeklyHours,
      dateOverrides: schedule.dateOverrides,
      durationMinutes: consultationType.durationMinutes,
      minimumBookingNoticeMinutes: consultationType.minimumBookingNoticeMinutes,
      bookingWindowDays: consultationType.bookingWindowDays,
    });
    if (!scheduleCheck.valid) {
      throw new BadRequestError(scheduleCheck.reason ?? 'Slot outside physician schedule');
    }

    const endUtc = new Date(startUtc.getTime() + consultationType.durationMinutes * 60_000);
    const bufferedStartUtc = new Date(
      startUtc.getTime() - consultationType.beforeBufferMinutes * 60_000,
    );
    const bufferedEndUtc = new Date(
      endUtc.getTime() + consultationType.afterBufferMinutes * 60_000,
    );

    // Check overlap against buffered active appointments, OOO, and OTHER users' holds
    const busyRanges = await collectDoctorBusyRanges({
      doctorId: doctor._id.toString(),
      windowStartUtc: new Date(bufferedStartUtc.getTime() - 60_000),
      windowEndUtc: new Date(bufferedEndUtc.getTime() + 60_000),
      excludeHoldToken: input.holdToken,
    });

    const overlaps = busyRanges.some((busy) =>
      rangesOverlap(bufferedStartUtc.getTime(), bufferedEndUtc.getTime(), busy.startMs, busy.endMs),
    );
    if (overlaps) {
      throw new ConflictError('This time slot has already been reserved');
    }

    const initialStatus: BookingStatus = consultationType.requiresConfirmation
      ? 'PENDING'
      : 'ACCEPTED';
    const initialPaymentStatus =
      consultationType.price === 0
        ? 'PAID'
        : input.paymentChoice === 'PAY_AT_CLINIC'
          ? 'PAY_AT_CLINIC'
          : 'UNPAID';

    const uid = generateBookingUid();

    // Atomic insert guarded by MongoDB partial unique index uniq_active_doctor_slot
    const appointment = await AppointmentModel.create({
      uid,
      ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
      patientId: patient._id,
      doctorId: doctor._id,
      consultationTypeId: consultationType._id,
      startUtc,
      endUtc,
      bufferedStartUtc,
      bufferedEndUtc,
      patientTimeZone: input.patientTimeZone,
      doctorTimeZone: schedule.timeZone,
      status: initialStatus,
      visitMode: consultationType.visitMode,
      amount: consultationType.price,
      currency: consultationType.currency,
      paymentStatus: initialPaymentStatus,
      patientNotes: input.patientNotes,
      doctorSnapshot: {
        name: doctor.name,
        slug: doctor.slug,
        speciality: doctor.speciality,
        degree: doctor.degree,
        imageSlotId: doctor.imageSlotId,
        avatarUrl: doctor.avatarUrl,
      },
      consultationSnapshot: {
        title: consultationType.title,
        durationMinutes: consultationType.durationMinutes,
        visitMode: consultationType.visitMode,
      },
      patientSnapshot: {
        name: patient.name,
        email: patient.email,
        phone: patient.phone,
      },
    });

    // Clean up consumed hold + write immutable audit record
    await Promise.all([
      input.holdToken
        ? SlotHoldModel.deleteOne({ holdToken: input.holdToken, heldByUserId: patientId })
        : Promise.resolve(),
      recordAppointmentAudit({
        appointmentId: appointment._id,
        appointmentUid: appointment.uid,
        action: 'CREATED',
        actorId: patientId,
        actorRole: 'PATIENT',
        metadata: {
          startUtc: startUtc.toISOString(),
          consultationType: consultationType.title,
          paymentChoice: input.paymentChoice,
        },
      }),
    ]);

    res.status(201).json({ success: true, data: appointment });
  }),
);

// Patient: List own appointments (with reviewed flag)
bookingRouter.get(
  '/my',
  requireAuth,
  requireRole('PATIENT'),
  validate({ query: listBookingsQuerySchema }),
  asyncHandler(async (req, res) => {
    const { tab, page, limit } = req.validatedQuery as z.infer<typeof listBookingsQuerySchema>;
    const now = new Date();
    const filter: Record<string, unknown> = { patientId: req.auth!.id };

    if (tab === 'upcoming') {
      filter.status = { $in: ['PENDING', 'ACCEPTED'] };
      filter.endUtc = { $gte: now };
    } else if (tab === 'past') {
      filter.$or = [
        { status: { $in: ['COMPLETED', 'NO_SHOW'] } },
        { status: { $in: ['PENDING', 'ACCEPTED'] }, endUtc: { $lt: now } },
      ];
    } else if (tab === 'cancelled') {
      filter.status = { $in: ['CANCELLED', 'REJECTED'] };
    }

    const [items, total] = await Promise.all([
      AppointmentModel.find(filter)
        .sort({ startUtc: tab === 'upcoming' ? 1 : -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AppointmentModel.countDocuments(filter),
    ]);

    const appointmentIds = items.map((a) => a._id);
    const reviews = await ReviewModel.find(
      { appointmentId: { $in: appointmentIds } },
      { appointmentId: 1, rating: 1 },
    ).lean();
    const reviewedMap = new Map(reviews.map((r) => [r.appointmentId.toString(), r.rating]));

    const enriched = items.map((item) => ({
      ...item,
      hasReview: reviewedMap.has(item._id.toString()),
      reviewRating: reviewedMap.get(item._id.toString()) ?? null,
    }));

    res.json({
      success: true,
      data: {
        items: enriched,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  }),
);

// Reschedule appointment (Patient or Doctor) -> links fromRescheduleId + preserves payment
bookingRouter.post(
  '/:id/reschedule',
  requireAuth,
  requireRole('PATIENT', 'DOCTOR'),
  validate({ body: rescheduleBookingSchema }),
  asyncHandler(async (req, res) => {
    const { newStartUtc, patientTimeZone, holdToken, reason } = req.body as z.infer<
      typeof rescheduleBookingSchema
    >;
    const auth = req.auth!;

    const original = await AppointmentModel.findById(req.params.id);
    if (!original) throw new NotFoundError('Appointment not found');

    const isAllowed =
      (auth.role === 'PATIENT' && original.patientId.toString() === auth.id) ||
      (auth.role === 'DOCTOR' && original.doctorId.toString() === auth.id);
    if (!isAllowed) throw new ForbiddenError('Not authorized to reschedule this appointment');

    if (!['PENDING', 'ACCEPTED'].includes(original.status)) {
      throw new BadRequestError(`Cannot reschedule an appointment with status ${original.status}`);
    }

    const [schedule, consultationType] = await Promise.all([
      DoctorScheduleModel.findOne({ doctorId: original.doctorId }).lean(),
      ConsultationTypeModel.findById(original.consultationTypeId).lean(),
    ]);
    if (!schedule || !consultationType) {
      throw new NotFoundError('Schedule or consultation type no longer exists');
    }

    // Enforce minimumRescheduleNotice for patients
    const noticeMs = consultationType.minimumRescheduleNoticeMinutes * 60_000;
    if (auth.role === 'PATIENT' && original.startUtc.getTime() - Date.now() < noticeMs) {
      throw new BadRequestError(
        `Rescheduling requires at least ${consultationType.minimumRescheduleNoticeMinutes} minutes notice before the visit`,
      );
    }

    const nextStart = new Date(newStartUtc);
    const scheduleCheck = isSlotWithinDoctorSchedule({
      startUtc: nextStart,
      doctorTimeZone: schedule.timeZone,
      weeklyHours: schedule.weeklyHours,
      dateOverrides: schedule.dateOverrides,
      durationMinutes: consultationType.durationMinutes,
      minimumBookingNoticeMinutes: consultationType.minimumBookingNoticeMinutes,
      bookingWindowDays: consultationType.bookingWindowDays,
    });
    if (!scheduleCheck.valid) {
      throw new BadRequestError(scheduleCheck.reason ?? 'Requested slot is outside working hours');
    }

    const nextEnd = new Date(nextStart.getTime() + consultationType.durationMinutes * 60_000);
    const nextBufStart = new Date(
      nextStart.getTime() - consultationType.beforeBufferMinutes * 60_000,
    );
    const nextBufEnd = new Date(nextEnd.getTime() + consultationType.afterBufferMinutes * 60_000);

    const busyRanges = await collectDoctorBusyRanges({
      doctorId: original.doctorId.toString(),
      windowStartUtc: new Date(nextBufStart.getTime() - 60_000),
      windowEndUtc: new Date(nextBufEnd.getTime() + 60_000),
      excludeHoldToken: holdToken,
      excludeAppointmentId: original._id.toString(),
    });
    if (
      busyRanges.some((busy) =>
        rangesOverlap(nextBufStart.getTime(), nextBufEnd.getTime(), busy.startMs, busy.endMs),
      )
    ) {
      throw new ConflictError('The requested reschedule time slot is already booked');
    }

    // Mark original appointment cancelled+rescheduled first so its own slot unlocks if adjacent
    original.status = 'CANCELLED';
    original.rescheduled = true;
    original.cancellationReason = reason;
    original.cancelledByRole = auth.role as 'PATIENT' | 'DOCTOR';
    await original.save();

    try {
      const replacement = await AppointmentModel.create({
        uid: generateBookingUid(),
        patientId: original.patientId,
        doctorId: original.doctorId,
        consultationTypeId: original.consultationTypeId,
        startUtc: nextStart,
        endUtc: nextEnd,
        bufferedStartUtc: nextBufStart,
        bufferedEndUtc: nextBufEnd,
        patientTimeZone: patientTimeZone ?? original.patientTimeZone,
        doctorTimeZone: schedule.timeZone,
        status: consultationType.requiresConfirmation ? 'PENDING' : 'ACCEPTED',
        visitMode: original.visitMode,
        amount: original.amount,
        currency: original.currency,
        paymentStatus: original.paymentStatus, // Preserves PAID status!
        patientNotes: original.patientNotes,
        fromRescheduleId: original._id,
        doctorSnapshot: original.doctorSnapshot,
        consultationSnapshot: original.consultationSnapshot,
        patientSnapshot: original.patientSnapshot,
      });

      await Promise.all([
        holdToken ? SlotHoldModel.deleteOne({ holdToken }) : Promise.resolve(),
        recordAppointmentAudit({
          appointmentId: original._id,
          appointmentUid: original.uid,
          action: 'RESCHEDULED',
          actorId: auth.id,
          actorRole: auth.role,
          reason,
          metadata: { replacementUid: replacement.uid, newStartUtc: nextStart.toISOString() },
        }),
        recordAppointmentAudit({
          appointmentId: replacement._id,
          appointmentUid: replacement.uid,
          action: 'CREATED',
          actorId: auth.id,
          actorRole: auth.role,
          reason: `Rescheduled from ${original.uid}`,
          metadata: { fromRescheduleUid: original.uid },
        }),
      ]);

      res.status(201).json({ success: true, data: replacement });
    } catch (err) {
      // Compensating rollback if replacement insert conflicts concurrently
      original.status = 'ACCEPTED';
      original.rescheduled = false;
      original.cancellationReason = null;
      original.cancelledByRole = null;
      await original.save();
      throw err;
    }
  }),
);

// Cancel appointment (Patient, Doctor, or Admin) -> mandatory reason + frees slot automatically
bookingRouter.post(
  '/:id/cancel',
  requireAuth,
  validate({ body: cancelBookingSchema }),
  asyncHandler(async (req, res) => {
    const { reason } = req.body as z.infer<typeof cancelBookingSchema>;
    const auth = req.auth!;

    const appointment = await AppointmentModel.findById(req.params.id);
    if (!appointment) throw new NotFoundError('Appointment not found');

    const isAllowed =
      auth.role === 'ADMIN' ||
      (auth.role === 'PATIENT' && appointment.patientId.toString() === auth.id) ||
      (auth.role === 'DOCTOR' && appointment.doctorId.toString() === auth.id);
    if (!isAllowed) throw new ForbiddenError('Not authorized to cancel this appointment');

    if (!['PENDING', 'ACCEPTED'].includes(appointment.status)) {
      throw new BadRequestError(`Cannot cancel an appointment with status ${appointment.status}`);
    }

    appointment.status = 'CANCELLED';
    appointment.cancellationReason = reason;
    appointment.cancelledByRole = auth.role;
    await appointment.save();

    await recordAppointmentAudit({
      appointmentId: appointment._id,
      appointmentUid: appointment.uid,
      action: 'CANCELLED',
      actorId: auth.id,
      actorRole: auth.role,
      reason,
    });

    res.json({ success: true, data: appointment });
  }),
);

// Doctor: List doctor's appointments
bookingRouter.get(
  '/doctor',
  requireAuth,
  requireRole('DOCTOR'),
  validate({ query: listBookingsQuerySchema }),
  asyncHandler(async (req, res) => {
    const { status, tab, page, limit } = req.validatedQuery as z.infer<
      typeof listBookingsQuerySchema
    >;
    const now = new Date();
    const filter: Record<string, unknown> = { doctorId: req.auth!.id };
    if (status) {
      filter.status = status;
    } else if (tab === 'upcoming') {
      filter.status = { $in: ['PENDING', 'ACCEPTED'] };
      filter.endUtc = { $gte: now };
    } else if (tab === 'past') {
      filter.status = { $in: ['COMPLETED', 'NO_SHOW'] };
    } else if (tab === 'cancelled') {
      filter.status = { $in: ['CANCELLED', 'REJECTED'] };
    }

    const [items, total] = await Promise.all([
      AppointmentModel.find(filter)
        .sort({ startUtc: tab === 'upcoming' ? 1 : -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AppointmentModel.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  }),
);

// Doctor: Transition status (Accept / Reject / Complete / No-Show)
bookingRouter.post(
  '/doctor/:id/status',
  requireAuth,
  requireRole('DOCTOR'),
  validate({ body: doctorStatusUpdateSchema }),
  asyncHandler(async (req, res) => {
    const { status, reason } = req.body as z.infer<typeof doctorStatusUpdateSchema>;
    const appointment = await AppointmentModel.findOne({
      _id: req.params.id,
      doctorId: req.auth!.id,
    });
    if (!appointment) throw new NotFoundError('Appointment not found');

    const allowedTransitions: Record<BookingStatus, BookingStatus[]> = {
      PENDING: ['ACCEPTED', 'REJECTED'],
      ACCEPTED: ['COMPLETED', 'NO_SHOW'],
      COMPLETED: [],
      CANCELLED: [],
      REJECTED: [],
      NO_SHOW: [],
    };

    if (!allowedTransitions[appointment.status].includes(status)) {
      throw new BadRequestError(`Cannot transition appointment from ${appointment.status} to ${status}`);
    }

    appointment.status = status;
    if (status === 'REJECTED') {
      appointment.rejectionReason = reason ?? 'Declined by physician';
    }
    await appointment.save();

    await recordAppointmentAudit({
      appointmentId: appointment._id,
      appointmentUid: appointment.uid,
      action: status,
      actorId: req.auth!.id,
      actorRole: 'DOCTOR',
      reason: reason ?? null,
    });

    res.json({ success: true, data: appointment });
  }),
);

// Admin: Platform-wide appointments listing
bookingRouter.get(
  '/admin',
  requireAuth,
  requireRole('ADMIN'),
  validate({ query: listBookingsQuerySchema }),
  asyncHandler(async (req, res) => {
    const { status, doctorId, page, limit } = req.validatedQuery as z.infer<
      typeof listBookingsQuerySchema
    >;
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (doctorId) filter.doctorId = doctorId;

    const [items, total] = await Promise.all([
      AppointmentModel.find(filter)
        .sort({ startUtc: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AppointmentModel.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  }),
);
