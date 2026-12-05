import { Router } from 'express';
import { z } from 'zod';
import { BadRequestError, NotFoundError } from '../../shared/errors.js';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { validate } from '../../shared/middleware/validate.js';
import { DoctorModel } from '../doctors/doctor.model.js';
import { DoctorOutOfOfficeModel } from './ooo.model.js';

export const oooRouter = Router();

const createOooSchema = z.object({
  startUtc: z.string().datetime(),
  endUtc: z.string().datetime(),
  reason: z.enum(['ANNUAL_LEAVE', 'CONFERENCE', 'CLINIC_CLOSURE', 'PERSONAL']).default('ANNUAL_LEAVE'),
  publicNote: z.string().trim().max(300).default(''),
  coverDoctorId: z.string().nullable().optional().default(null),
});

oooRouter.get(
  '/doctor/out-of-office',
  requireAuth,
  requireRole('DOCTOR'),
  asyncHandler(async (req, res) => {
    const items = await DoctorOutOfOfficeModel.find({ doctorId: req.auth!.id })
      .populate('coverDoctorId', 'name slug speciality degree')
      .sort({ startUtc: 1 })
      .lean();
    res.json({ success: true, data: items });
  }),
);

oooRouter.post(
  '/doctor/out-of-office',
  requireAuth,
  requireRole('DOCTOR'),
  validate({ body: createOooSchema }),
  asyncHandler(async (req, res) => {
    const { startUtc, endUtc, reason, publicNote, coverDoctorId } = req.body as z.infer<
      typeof createOooSchema
    >;
    const start = new Date(startUtc);
    const end = new Date(endUtc);
    if (end <= start) {
      throw new BadRequestError('Out-of-office end date must be after start date');
    }
    if (coverDoctorId) {
      if (coverDoctorId === req.auth!.id) {
        throw new BadRequestError('You cannot assign yourself as the covering physician');
      }
      const cover = await DoctorModel.findById(coverDoctorId).lean();
      if (!cover) throw new NotFoundError('Covering physician not found');
    }

    const entry = await DoctorOutOfOfficeModel.create({
      doctorId: req.auth!.id,
      startUtc: start,
      endUtc: end,
      reason,
      publicNote,
      coverDoctorId: coverDoctorId || null,
    });

    const populated = await DoctorOutOfOfficeModel.findById(entry._id)
      .populate('coverDoctorId', 'name slug speciality degree')
      .lean();

    res.status(201).json({ success: true, data: populated });
  }),
);

oooRouter.delete(
  '/doctor/out-of-office/:id',
  requireAuth,
  requireRole('DOCTOR'),
  asyncHandler(async (req, res) => {
    const deleted = await DoctorOutOfOfficeModel.findOneAndDelete({
      _id: req.params.id,
      doctorId: req.auth!.id,
    }).lean();
    if (!deleted) throw new NotFoundError('Out-of-office entry not found');
    res.json({ success: true, message: 'Out-of-office entry removed' });
  }),
);
