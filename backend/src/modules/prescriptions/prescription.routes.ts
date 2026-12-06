import crypto from 'node:crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors.js';
import { realtimeBus } from '../../shared/events/realtimeBus.js';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { publicVerifyRateLimiter } from '../../shared/middleware/rateLimit.js';
import { validate } from '../../shared/middleware/validate.js';
import { recordAppointmentAudit } from '../audit/audit.service.js';
import { AppointmentModel } from '../bookings/appointment.model.js';
import { DoctorModel } from '../doctors/doctor.model.js';
import { sendBookingNotificationEmail } from '../notifications/email.service.js';
import { UserModel } from '../users/user.model.js';
import { PrescriptionModel } from './prescription.model.js';
import { buildPrescriptionPdfBuffer } from './prescriptionPdf.js';

export const prescriptionRouter = Router();

const medicationInputSchema = z.object({
  name: z.string().trim().min(1, 'Medication name is required').max(140),
  dosage: z.string().trim().min(1, 'Dosage is required').max(80),
  frequency: z.string().trim().min(1, 'Frequency is required').max(100),
  duration: z.string().trim().min(1, 'Duration is required').max(80),
  instructions: z.string().trim().max(300).optional().default(''),
});

const createPrescriptionSchema = z.object({
  appointmentId: z.string().min(1),
  diagnosis: z.string().trim().min(2, 'Diagnosis is required').max(400),
  clinicalNotes: z.string().trim().max(2000).optional().default(''),
  medications: z
    .array(medicationInputSchema)
    .min(1, 'At least one medication is required')
    .max(20, 'Maximum 20 medications per prescription'),
  advice: z.string().trim().max(1500).optional().default(''),
  followUpDate: z.string().datetime().nullable().optional(),
});

function generateRxCode(): string {
  return `RX-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function canReadPrescription(
  auth: { id: string; role: 'PATIENT' | 'DOCTOR' | 'ADMIN' },
  rx: { patientId: { toString(): string }; doctorId: { toString(): string } },
): boolean {
  if (auth.role === 'ADMIN') return true;
  if (auth.role === 'PATIENT') return rx.patientId.toString() === auth.id;
  if (auth.role === 'DOCTOR') return rx.doctorId.toString() === auth.id;
  return false;
}

// Doctor: Issue a structured digital prescription for an accepted/completed appointment
prescriptionRouter.post(
  '/',
  requireAuth,
  requireRole('DOCTOR'),
  validate({ body: createPrescriptionSchema }),
  asyncHandler(async (req, res) => {
    const input = req.body as z.infer<typeof createPrescriptionSchema>;
    if (!mongoose.Types.ObjectId.isValid(input.appointmentId)) {
      throw new NotFoundError('Appointment not found');
    }

    const appointment = await AppointmentModel.findById(input.appointmentId).lean();
    if (!appointment) throw new NotFoundError('Appointment not found');

    if (appointment.doctorId.toString() !== req.auth!.id) {
      throw new ForbiddenError('Not authorized to issue a prescription for this appointment');
    }

    if (!['ACCEPTED', 'COMPLETED'].includes(appointment.status)) {
      throw new BadRequestError(
        `Prescriptions can only be issued for ACCEPTED or COMPLETED visits (current: ${appointment.status})`,
      );
    }

    const existing = await PrescriptionModel.findOne({ appointmentId: appointment._id }).lean();
    if (existing) {
      throw new ConflictError('A prescription has already been issued for this appointment');
    }

    const [doctor, patient] = await Promise.all([
      DoctorModel.findById(appointment.doctorId).lean(),
      UserModel.findById(appointment.patientId).lean(),
    ]);
    if (!doctor || !patient) {
      throw new NotFoundError('Associated physician or patient record no longer exists');
    }

    const clinicAddress = [
      doctor.clinicAddress.line1,
      doctor.clinicAddress.line2,
      doctor.clinicAddress.city,
    ]
      .filter(Boolean)
      .join(', ');

    const rx = await PrescriptionModel.create({
      rxCode: generateRxCode(),
      appointmentId: appointment._id,
      appointmentUid: appointment.uid,
      doctorId: doctor._id,
      patientId: patient._id,
      diagnosis: input.diagnosis,
      clinicalNotes: input.clinicalNotes,
      medications: input.medications,
      advice: input.advice,
      followUpDate: input.followUpDate ? new Date(input.followUpDate) : null,
      doctorSnapshot: {
        name: doctor.name,
        speciality: doctor.speciality,
        degree: doctor.degree,
        clinicAddress,
      },
      patientSnapshot: {
        name: patient.name,
        email: patient.email,
        phone: patient.phone,
        dob: patient.dob,
        gender: patient.gender,
      },
      issuedAt: new Date(),
    });

    await recordAppointmentAudit({
      appointmentId: appointment._id,
      appointmentUid: appointment.uid,
      action: 'PRESCRIPTION_ISSUED',
      actorId: req.auth!.id,
      actorRole: 'DOCTOR',
      metadata: {
        rxCode: rx.rxCode,
        medicationCount: rx.medications.length,
      },
    });

    void sendBookingNotificationEmail({
      event: 'PRESCRIPTION_ISSUED',
      toEmail: patient.email,
      patientName: patient.name,
      doctorName: doctor.name,
      doctorSpeciality: doctor.speciality,
      appointmentUid: appointment.uid,
      consultationTitle: appointment.consultationSnapshot.title,
      durationMinutes: appointment.consultationSnapshot.durationMinutes,
      visitMode: appointment.visitMode,
      startUtc: appointment.startUtc,
      endUtc: appointment.endUtc,
      patientTimeZone: appointment.patientTimeZone,
      location: clinicAddress,
      joinUrl: appointment.meetingRoom?.joinUrl ?? null,
      rxCode: rx.rxCode,
    }).catch(() => {});

    realtimeBus.emitToTargets(
      { userIds: [patient._id.toString()], includeAdmins: true },
      {
        type: 'PRESCRIPTION_ISSUED',
        title: 'Digital prescription ready',
        message: `${doctor.name} issued ${rx.rxCode} for visit ${appointment.uid}.`,
        meta: { rxCode: rx.rxCode, appointmentUid: appointment.uid },
      },
    );

    res.status(201).json({ success: true, data: rx });
  }),
);

// Public (Rate-limited, strictly PHI-redacted): Verify prescription authenticity by Rx code
prescriptionRouter.get(
  '/verify/:rxCode',
  publicVerifyRateLimiter,
  asyncHandler(async (req, res) => {
    const normalized = String(req.params.rxCode ?? '')
      .trim()
      .toUpperCase();
    if (!/^RX-[A-Z0-9]{4,16}$/.test(normalized)) {
      throw new NotFoundError('No prescription matches that verification code');
    }

    const rx = await PrescriptionModel.findOne({ rxCode: normalized })
      .select('rxCode appointmentUid issuedAt medications doctorSnapshot')
      .lean();
    if (!rx) {
      throw new NotFoundError('No prescription matches that verification code');
    }

    res.json({
      success: true,
      data: {
        valid: true,
        rxCode: rx.rxCode,
        appointmentUid: rx.appointmentUid,
        issuedAt: rx.issuedAt,
        medicationCount: rx.medications.length,
        doctor: {
          name: rx.doctorSnapshot.name,
          speciality: rx.doctorSnapshot.speciality,
          degree: rx.doctorSnapshot.degree,
        },
        phiRedacted: true,
      },
    });
  }),
);

// Patient: List own prescriptions
prescriptionRouter.get(
  '/my',
  requireAuth,
  requireRole('PATIENT'),
  asyncHandler(async (req, res) => {
    const items = await PrescriptionModel.find({ patientId: req.auth!.id })
      .sort({ issuedAt: -1 })
      .lean();
    res.json({ success: true, data: items });
  }),
);

// Doctor: List issued prescriptions
prescriptionRouter.get(
  '/doctor',
  requireAuth,
  requireRole('DOCTOR'),
  asyncHandler(async (req, res) => {
    const items = await PrescriptionModel.find({ doctorId: req.auth!.id })
      .sort({ issuedAt: -1 })
      .lean();
    res.json({ success: true, data: items });
  }),
);

// Participant / Admin: Fetch prescription linked to a specific appointment
prescriptionRouter.get(
  '/appointment/:appointmentId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const appointmentId = String(req.params.appointmentId);
    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      throw new NotFoundError('Prescription not found');
    }

    const rx = await PrescriptionModel.findOne({
      appointmentId,
    }).lean();
    if (!rx) throw new NotFoundError('No prescription issued for this appointment');

    if (!canReadPrescription(req.auth!, rx)) {
      throw new ForbiddenError('Not authorized to view this prescription');
    }

    res.json({ success: true, data: rx });
  }),
);

// Participant / Admin: Download clinical A4 PDF for prescription
prescriptionRouter.get(
  '/:id/pdf',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new NotFoundError('Prescription not found');
    }

    const rx = await PrescriptionModel.findById(id).lean();
    if (!rx) throw new NotFoundError('Prescription not found');

    if (!canReadPrescription(req.auth!, rx)) {
      throw new ForbiddenError('Not authorized to download this prescription');
    }

    const pdfBuffer = await buildPrescriptionPdfBuffer(rx);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Pickdoc-${rx.rxCode}.pdf"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(pdfBuffer);
  }),
);
