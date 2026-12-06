import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { uploadMedicalRecord, validateFileMagicBytes } from '../../shared/middleware/upload.js';
import { validate } from '../../shared/middleware/validate.js';
import { recordAppointmentAudit } from '../audit/audit.service.js';
import { AppointmentModel } from '../bookings/appointment.model.js';
import { UserModel } from '../users/user.model.js';
import {
  MedicalRecordBlobModel,
  MedicalRecordModel,
  type MedicalRecordCategory,
} from './record.model.js';

export const recordRouter = Router();

const CATEGORY_VALUES = [
  'LAB_REPORT',
  'IMAGING',
  'REFERRAL',
  'CLINICAL_NOTE',
  'DISCHARGE_SUMMARY',
] as const;

const uploadMetadataSchema = z.object({
  title: z.string().trim().min(2, 'Document title is required').max(160),
  category: z.enum(CATEGORY_VALUES).default('LAB_REPORT'),
  notes: z.string().trim().max(1000).optional().default(''),
  appointmentId: z.string().trim().optional(),
  patientId: z.string().trim().optional(),
  recordedAt: z.string().datetime().optional(),
});

const listRecordsQuerySchema = z.object({
  category: z.enum(CATEGORY_VALUES).optional(),
  appointmentId: z.string().trim().optional(),
});

function sanitizeFilename(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop() ?? 'clinical-document';
  const cleaned = base.replace(/[^\w.\-() ]+/g, '_').trim();
  return cleaned.slice(0, 180) || 'clinical-document';
}

async function canDoctorAccessPatient(doctorId: string, patientId: string): Promise<boolean> {
  if (!mongoose.Types.ObjectId.isValid(doctorId) || !mongoose.Types.ObjectId.isValid(patientId)) {
    return false;
  }
  return Boolean(await AppointmentModel.exists({ doctorId, patientId }));
}

// Patient or Treating Doctor: Upload lab report, imaging, referral, or clinical note
recordRouter.post(
  '/',
  requireAuth,
  requireRole('PATIENT', 'DOCTOR'),
  uploadMedicalRecord.single('file'),
  validate({ body: uploadMetadataSchema }),
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) {
      throw new BadRequestError('Attach a PDF, JPEG, PNG, or WebP document (max 5 MB)');
    }

    if (!validateFileMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestError('Uploaded file signature does not match declared MIME type');
    }

    const input = req.body as z.infer<typeof uploadMetadataSchema>;
    const auth = req.auth!;
    let targetPatientId = auth.id;
    let linkedAppointment = null;

    if (input.appointmentId) {
      if (!mongoose.Types.ObjectId.isValid(input.appointmentId)) {
        throw new NotFoundError('Referenced appointment not found');
      }
      linkedAppointment = await AppointmentModel.findById(input.appointmentId).lean();
      if (!linkedAppointment) throw new NotFoundError('Referenced appointment not found');

      if (auth.role === 'PATIENT' && linkedAppointment.patientId.toString() !== auth.id) {
        throw new ForbiddenError('Not authorized to attach documents to this appointment');
      }
      if (auth.role === 'DOCTOR' && linkedAppointment.doctorId.toString() !== auth.id) {
        throw new ForbiddenError('Not authorized to attach documents to this appointment');
      }
      targetPatientId = linkedAppointment.patientId.toString();
    } else if (auth.role === 'DOCTOR') {
      if (!input.patientId || !mongoose.Types.ObjectId.isValid(input.patientId)) {
        throw new BadRequestError('Doctors must specify a valid patientId or appointmentId');
      }
      const hasRelation = await canDoctorAccessPatient(auth.id, input.patientId);
      if (!hasRelation) {
        throw new ForbiddenError('No treating relationship found for this patient');
      }
      targetPatientId = input.patientId;
    }

    if (auth.role === 'PATIENT') {
      targetPatientId = auth.id;
    }

    const patientExists = await UserModel.exists({ _id: targetPatientId });
    if (!patientExists) throw new NotFoundError('Patient account not found');

    const safeFilename = sanitizeFilename(file.originalname);

    const record = await MedicalRecordModel.create({
      patientId: targetPatientId,
      appointmentId: linkedAppointment ? linkedAppointment._id : null,
      uploadedById: auth.id,
      uploadedByRole: auth.role as 'PATIENT' | 'DOCTOR',
      title: input.title,
      category: input.category as MedicalRecordCategory,
      notes: input.notes,
      originalFilename: safeFilename,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      recordedAt: input.recordedAt ? new Date(input.recordedAt) : new Date(),
    });

    try {
      await MedicalRecordBlobModel.create({
        recordId: record._id,
        data: file.buffer,
      });
    } catch (err) {
      await MedicalRecordModel.deleteOne({ _id: record._id });
      throw err;
    }

    if (linkedAppointment) {
      await recordAppointmentAudit({
        appointmentId: linkedAppointment._id,
        appointmentUid: linkedAppointment.uid,
        action: 'RECORD_ATTACHED',
        actorId: auth.id,
        actorRole: auth.role,
        metadata: {
          recordId: record._id.toString(),
          title: record.title,
          category: record.category,
        },
      });
    }

    res.status(201).json({ success: true, data: record });
  }),
);

// Patient: List own uploaded medical records
recordRouter.get(
  '/my',
  requireAuth,
  requireRole('PATIENT'),
  validate({ query: listRecordsQuerySchema }),
  asyncHandler(async (req, res) => {
    const { category, appointmentId } = req.validatedQuery as z.infer<
      typeof listRecordsQuerySchema
    >;
    const filter: Record<string, unknown> = { patientId: req.auth!.id };
    if (category) filter.category = category;
    if (appointmentId && mongoose.Types.ObjectId.isValid(appointmentId)) {
      filter.appointmentId = appointmentId;
    }

    const items = await MedicalRecordModel.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: items });
  }),
);

// Treating Doctor or Admin: View a patient's medical records
recordRouter.get(
  '/patient/:patientId',
  requireAuth,
  requireRole('DOCTOR', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const patientId = String(req.params.patientId);
    if (!mongoose.Types.ObjectId.isValid(patientId)) {
      throw new NotFoundError('Patient not found');
    }

    if (req.auth!.role === 'DOCTOR') {
      const allowed = await canDoctorAccessPatient(req.auth!.id, patientId);
      if (!allowed) {
        throw new ForbiddenError('Not authorized to access medical records for this patient');
      }
    }

    const items = await MedicalRecordModel.find({ patientId }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: items });
  }),
);

// Owner, Treating Doctor, or Admin: Auth-gated file preview/download stream
recordRouter.get(
  '/:id/file',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new NotFoundError('Medical record not found');
    }

    const record = await MedicalRecordModel.findById(id).lean();
    if (!record) throw new NotFoundError('Medical record not found');

    const auth = req.auth!;
    let allowed = false;
    if (auth.role === 'ADMIN') {
      allowed = true;
    } else if (auth.role === 'PATIENT') {
      allowed = record.patientId.toString() === auth.id;
    } else if (auth.role === 'DOCTOR') {
      allowed = await canDoctorAccessPatient(auth.id, record.patientId.toString());
    }

    if (!allowed) {
      throw new ForbiddenError('Not authorized to access this medical document');
    }

    const blob = await MedicalRecordBlobModel.findOne({ recordId: record._id });
    if (!blob) throw new NotFoundError('Stored document file not found');

    const isDownload = req.query.download === '1';
    const disposition = isDownload ? 'attachment' : 'inline';
    const rawData = blob.data as Buffer | { buffer: Uint8Array };
    const fileBuf = Buffer.isBuffer(rawData)
      ? rawData
      : Buffer.from(rawData.buffer);

    res.setHeader('Content-Type', record.mimeType);
    res.setHeader('Content-Disposition', `${disposition}; filename="${record.originalFilename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(fileBuf);
  }),
);

// Owner, Uploading Doctor, or Admin: Delete medical record and stored file
recordRouter.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new NotFoundError('Medical record not found');
    }

    const record = await MedicalRecordModel.findById(id).lean();
    if (!record) throw new NotFoundError('Medical record not found');

    const auth = req.auth!;
    const isAllowed =
      auth.role === 'ADMIN' ||
      (auth.role === 'PATIENT' && record.patientId.toString() === auth.id) ||
      (auth.role === 'DOCTOR' && record.uploadedById.toString() === auth.id);

    if (!isAllowed) {
      throw new ForbiddenError('Not authorized to delete this medical record');
    }

    await Promise.all([
      MedicalRecordBlobModel.deleteOne({ recordId: record._id }),
      MedicalRecordModel.deleteOne({ _id: record._id }),
    ]);

    res.json({ success: true, message: 'Medical record deleted' });
  }),
);
