import crypto from 'node:crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { buildAppointmentIcs } from '../../shared/calendar/icsGenerator.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors.js';
import { realtimeBus } from '../../shared/events/realtimeBus.js';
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
import { sendBookingNotificationEmail } from '../notifications/email.service.js';
import { PrescriptionModel } from '../prescriptions/prescription.model.js';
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

function buildMeetingRoom(uid: string): {
  provider: 'JITSI';
  roomName: string;
  joinUrl: string;
} {
  const roomName = `pickdoc-${uid.toLowerCase()}-${crypto.randomBytes(6).toString('hex')}`;
  const baseUrl = env.TELEHEALTH_BASE_URL.replace(/\/$/, '');
  return {
    provider: 'JITSI',
    roomName,
    joinUrl: `${baseUrl}/${roomName}`,
  };
}

function formatClinicLocation(clinicAddress?: {
  line1?: string;
  line2?: string;
  city?: string;
}): string {
  if (!clinicAddress) return 'Pickdoc Outpatient Clinic';
  return (
    [clinicAddress.line1, clinicAddress.line2, clinicAddress.city].filter(Boolean).join(', ') ||
    'Pickdoc Outpatient Clinic'
  );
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
    const meetingRoom =
      consultationType.visitMode === 'ONLINE' ? buildMeetingRoom(uid) : null;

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
      meetingRoom,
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
          visitMode: consultationType.visitMode,
        },
      }),
    ]);

    void sendBookingNotificationEmail({
      event: 'BOOKED',
      toEmail: patient.email,
      patientName: patient.name,
      doctorName: doctor.name,
      doctorSpeciality: doctor.speciality,
      appointmentUid: appointment.uid,
      consultationTitle: consultationType.title,
      durationMinutes: consultationType.durationMinutes,
      visitMode: consultationType.visitMode,
      startUtc,
      endUtc,
      patientTimeZone: input.patientTimeZone,
      location: formatClinicLocation(doctor.clinicAddress),
      joinUrl: meetingRoom?.joinUrl ?? null,
    }).catch(() => {});

    realtimeBus.emitToTargets(
      { userIds: [doctor._id.toString(), patientId], includeAdmins: true },
      {
        type: 'BOOKING_CREATED',
        title: 'New appointment booked',
        message: `${patient.name} booked ${consultationType.title} with ${doctor.name} (${appointment.uid}).`,
        meta: { appointmentUid: appointment.uid, visitMode: consultationType.visitMode },
      },
    );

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
    const [reviews, prescriptions] = await Promise.all([
      ReviewModel.find(
        { appointmentId: { $in: appointmentIds } },
        { appointmentId: 1, rating: 1 },
      ).lean(),
      PrescriptionModel.find(
        { appointmentId: { $in: appointmentIds } },
        { appointmentId: 1, rxCode: 1 },
      ).lean(),
    ]);
    const reviewedMap = new Map(reviews.map((r) => [r.appointmentId.toString(), r.rating]));
    const rxMap = new Map(
      prescriptions.map((p) => [
        p.appointmentId.toString(),
        { id: p._id.toString(), rxCode: p.rxCode },
      ]),
    );

    const enriched = items.map((item) => {
      const idKey = item._id.toString();
      const rxInfo = rxMap.get(idKey);
      return {
        ...item,
        hasReview: reviewedMap.has(idKey),
        reviewRating: reviewedMap.get(idKey) ?? null,
        prescriptionId: rxInfo?.id ?? null,
        rxCode: rxInfo?.rxCode ?? null,
      };
    });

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

    const [schedule, consultationType, doctor] = await Promise.all([
      DoctorScheduleModel.findOne({ doctorId: original.doctorId }).lean(),
      ConsultationTypeModel.findById(original.consultationTypeId).lean(),
      DoctorModel.findById(original.doctorId, { clinicAddress: 1 }).lean(),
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
      const replacementUid = generateBookingUid();
      const nextRoom =
        original.visitMode === 'ONLINE'
          ? (original.meetingRoom ?? buildMeetingRoom(replacementUid))
          : null;

      const replacement = await AppointmentModel.create({
        uid: replacementUid,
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
        meetingRoom: nextRoom,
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

      void sendBookingNotificationEmail({
        event: 'RESCHEDULED',
        toEmail: original.patientSnapshot.email,
        patientName: original.patientSnapshot.name,
        doctorName: original.doctorSnapshot.name,
        doctorSpeciality: original.doctorSnapshot.speciality,
        appointmentUid: replacement.uid,
        consultationTitle: original.consultationSnapshot.title,
        durationMinutes: original.consultationSnapshot.durationMinutes,
        visitMode: original.visitMode,
        startUtc: nextStart,
        endUtc: nextEnd,
        patientTimeZone: replacement.patientTimeZone,
        location: formatClinicLocation(doctor?.clinicAddress),
        joinUrl: nextRoom?.joinUrl ?? null,
        reason,
      }).catch(() => {});

      realtimeBus.emitToTargets(
        {
          userIds: [original.patientId.toString(), original.doctorId.toString()],
          includeAdmins: true,
        },
        {
          type: 'BOOKING_RESCHEDULED',
          title: 'Appointment rescheduled',
          message: `Visit ${original.uid} was moved to ${replacement.uid}.`,
          meta: { appointmentUid: replacement.uid, fromUid: original.uid },
        },
      );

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

    void sendBookingNotificationEmail({
      event: 'CANCELLED',
      toEmail: appointment.patientSnapshot.email,
      patientName: appointment.patientSnapshot.name,
      doctorName: appointment.doctorSnapshot.name,
      doctorSpeciality: appointment.doctorSnapshot.speciality,
      appointmentUid: appointment.uid,
      consultationTitle: appointment.consultationSnapshot.title,
      durationMinutes: appointment.consultationSnapshot.durationMinutes,
      visitMode: appointment.visitMode,
      startUtc: appointment.startUtc,
      endUtc: appointment.endUtc,
      patientTimeZone: appointment.patientTimeZone,
      location: 'Pickdoc Outpatient Clinic',
      joinUrl: appointment.meetingRoom?.joinUrl ?? null,
      reason,
    }).catch(() => {});

    realtimeBus.emitToTargets(
      {
        userIds: [appointment.patientId.toString(), appointment.doctorId.toString()],
        includeAdmins: true,
      },
      {
        type: 'BOOKING_CANCELLED',
        title: 'Appointment cancelled',
        message: `Visit ${appointment.uid} was cancelled (${auth.role.toLowerCase()}).`,
        meta: { appointmentUid: appointment.uid, cancelledBy: auth.role },
      },
    );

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

    const prescriptions = await PrescriptionModel.find(
      { appointmentId: { $in: items.map((a) => a._id) } },
      { appointmentId: 1, rxCode: 1 },
    ).lean();
    const rxMap = new Map(
      prescriptions.map((p) => [
        p.appointmentId.toString(),
        { id: p._id.toString(), rxCode: p.rxCode },
      ]),
    );
    const enriched = items.map((item) => {
      const rxInfo = rxMap.get(item._id.toString());
      return {
        ...item,
        prescriptionId: rxInfo?.id ?? null,
        rxCode: rxInfo?.rxCode ?? null,
      };
    });

    res.json({
      success: true,
      data: {
        items: enriched,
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

    realtimeBus.emitToTargets(
      {
        userIds: [appointment.patientId.toString()],
        includeAdmins: true,
      },
      {
        type: 'BOOKING_STATUS_UPDATED',
        title: `Appointment ${status.toLowerCase()}`,
        message: `${appointment.doctorSnapshot.name} marked visit ${appointment.uid} as ${status.toLowerCase()}.`,
        meta: { appointmentUid: appointment.uid, status },
      },
    );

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

// Participant / Admin: Download RFC 5545 .ics calendar invite for appointment
bookingRouter.get(
  '/:id/ics',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new NotFoundError('Appointment not found');
    }

    const appointment = await AppointmentModel.findById(id).lean();
    if (!appointment) throw new NotFoundError('Appointment not found');

    const auth = req.auth!;
    const isAllowed =
      auth.role === 'ADMIN' ||
      (auth.role === 'PATIENT' && appointment.patientId.toString() === auth.id) ||
      (auth.role === 'DOCTOR' && appointment.doctorId.toString() === auth.id);
    if (!isAllowed) {
      throw new ForbiddenError('Not authorized to download calendar invite for this appointment');
    }

    const doctor = await DoctorModel.findById(appointment.doctorId, { clinicAddress: 1 }).lean();
    const location =
      appointment.visitMode === 'ONLINE'
        ? (appointment.meetingRoom?.joinUrl ?? 'Pickdoc Online Video Room')
        : formatClinicLocation(doctor?.clinicAddress);

    const ics = buildAppointmentIcs({
      uid: appointment.uid,
      startUtc: appointment.startUtc,
      endUtc: appointment.endUtc,
      doctorName: appointment.doctorSnapshot.name,
      doctorSpeciality: appointment.doctorSnapshot.speciality,
      consultationTitle: appointment.consultationSnapshot.title,
      durationMinutes: appointment.consultationSnapshot.durationMinutes,
      visitMode: appointment.visitMode,
      status: appointment.status,
      location,
      joinUrl: appointment.meetingRoom?.joinUrl ?? null,
      patientNotes: appointment.patientNotes,
    });

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="Pickdoc-${appointment.uid}.ics"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(ics);
  }),
);

// Patient / Doctor: Access Telehealth Online Video Consultation Room
bookingRouter.get(
  '/:id/room',
  requireAuth,
  requireRole('PATIENT', 'DOCTOR'),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new NotFoundError('Appointment not found');
    }

    const appointment = await AppointmentModel.findById(id);
    if (!appointment) throw new NotFoundError('Appointment not found');

    const auth = req.auth!;
    const isAllowed =
      (auth.role === 'PATIENT' && appointment.patientId.toString() === auth.id) ||
      (auth.role === 'DOCTOR' && appointment.doctorId.toString() === auth.id);
    if (!isAllowed) {
      throw new ForbiddenError('Not authorized to access this consultation room');
    }

    if (appointment.visitMode !== 'ONLINE') {
      throw new BadRequestError('Video consultation rooms are only available for ONLINE visits');
    }

    if (['CANCELLED', 'REJECTED'].includes(appointment.status)) {
      throw new BadRequestError(
        `Cannot open consultation room for a ${appointment.status.toLowerCase()} appointment`,
      );
    }

    if (!appointment.meetingRoom) {
      appointment.meetingRoom = buildMeetingRoom(appointment.uid);
      await appointment.save();
    }

    const existingRx = await PrescriptionModel.findOne(
      { appointmentId: appointment._id },
      { _id: 1, rxCode: 1 },
    ).lean();

    const obj = appointment.toObject();
    res.json({
      success: true,
      data: {
        appointment: {
          ...obj,
          prescriptionId: existingRx?._id.toString() ?? null,
          rxCode: existingRx?.rxCode ?? null,
        },
        room: appointment.meetingRoom,
        participant: {
          displayName:
            auth.role === 'DOCTOR'
              ? appointment.doctorSnapshot.name
              : appointment.patientSnapshot.name,
          role: auth.role,
        },
      },
    });
  }),
);
