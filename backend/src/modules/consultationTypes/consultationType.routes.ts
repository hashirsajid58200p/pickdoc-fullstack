import { Router } from 'express';
import { z } from 'zod';
import { ConflictError, NotFoundError } from '../../shared/errors.js';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { validate } from '../../shared/middleware/validate.js';
import { ConsultationTypeModel } from './consultationType.model.js';

export const consultationTypeRouter = Router();

const createConsultationTypeSchema = z.object({
  title: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens')
    .min(2)
    .max(80),
  description: z.string().trim().max(500).default(''),
  durationMinutes: z.coerce.number().int().min(10).max(180),
  slotIntervalMinutes: z.coerce.number().int().min(10).max(120).optional(),
  price: z.coerce.number().min(0).max(10000),
  currency: z.string().trim().length(3).default('USD'),
  visitMode: z.enum(['IN_CLINIC', 'ONLINE']).default('IN_CLINIC'),
  beforeBufferMinutes: z.coerce.number().int().min(0).max(60).default(0),
  afterBufferMinutes: z.coerce.number().int().min(0).max(60).default(10),
  minimumBookingNoticeMinutes: z.coerce.number().int().min(0).max(10080).default(120),
  minimumRescheduleNoticeMinutes: z.coerce.number().int().min(0).max(10080).default(120),
  bookingWindowDays: z.coerce.number().int().min(1).max(180).default(30),
  requiresConfirmation: z.boolean().default(false),
  allowPayAtClinic: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

const updateConsultationTypeSchema = createConsultationTypeSchema.partial();

consultationTypeRouter.get(
  '/doctor/consultation-types',
  requireAuth,
  requireRole('DOCTOR'),
  asyncHandler(async (req, res) => {
    const items = await ConsultationTypeModel.find({ doctorId: req.auth!.id })
      .sort({ createdAt: 1 })
      .lean();
    res.json({ success: true, data: items });
  }),
);

consultationTypeRouter.post(
  '/doctor/consultation-types',
  requireAuth,
  requireRole('DOCTOR'),
  validate({ body: createConsultationTypeSchema }),
  asyncHandler(async (req, res) => {
    const input = req.body as z.infer<typeof createConsultationTypeSchema>;
    const existing = await ConsultationTypeModel.findOne({
      doctorId: req.auth!.id,
      slug: input.slug,
    }).lean();
    if (existing) {
      throw new ConflictError('A consultation type with this slug already exists');
    }

    const created = await ConsultationTypeModel.create({
      ...input,
      slotIntervalMinutes: input.slotIntervalMinutes ?? input.durationMinutes,
      doctorId: req.auth!.id,
    });
    res.status(201).json({ success: true, data: created });
  }),
);

consultationTypeRouter.patch(
  '/doctor/consultation-types/:id',
  requireAuth,
  requireRole('DOCTOR'),
  validate({ body: updateConsultationTypeSchema }),
  asyncHandler(async (req, res) => {
    const updated = await ConsultationTypeModel.findOneAndUpdate(
      { _id: req.params.id, doctorId: req.auth!.id },
      { $set: req.body },
      { new: true, runValidators: true },
    ).lean();
    if (!updated) throw new NotFoundError('Consultation type not found');
    res.json({ success: true, data: updated });
  }),
);

consultationTypeRouter.delete(
  '/doctor/consultation-types/:id',
  requireAuth,
  requireRole('DOCTOR'),
  asyncHandler(async (req, res) => {
    const deleted = await ConsultationTypeModel.findOneAndDelete({
      _id: req.params.id,
      doctorId: req.auth!.id,
    }).lean();
    if (!deleted) throw new NotFoundError('Consultation type not found');
    res.json({ success: true, message: 'Consultation type deleted' });
  }),
);
