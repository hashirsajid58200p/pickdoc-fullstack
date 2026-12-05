import { Router } from 'express';
import { z } from 'zod';
import { uploadImageBuffer } from '../../config/cloudinary.js';
import { NotFoundError } from '../../shared/errors.js';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { uploadAvatar } from '../../shared/middleware/upload.js';
import { validate } from '../../shared/middleware/validate.js';
import { isValidIanaTimeZone } from '../../shared/time/slotEngine.js';
import { UserModel } from './user.model.js';

export const userRouter = Router();

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  gender: z.enum(['Female', 'Male', 'Non-binary', 'Prefer not to say']).optional(),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  timeZone: z
    .string()
    .refine((tz) => isValidIanaTimeZone(tz), 'Invalid IANA time zone')
    .optional(),
  address: z
    .object({
      line1: z.string().trim().max(200).default(''),
      line2: z.string().trim().max(200).default(''),
      city: z.string().trim().max(100).default(''),
      country: z.string().trim().max(100).default(''),
    })
    .optional(),
});

userRouter.get(
  '/profile',
  requireAuth,
  requireRole('PATIENT', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const user = await UserModel.findById(req.auth!.id).lean();
    if (!user) throw new NotFoundError('User not found');
    res.json({ success: true, data: user });
  }),
);

userRouter.patch(
  '/profile',
  requireAuth,
  requireRole('PATIENT', 'ADMIN'),
  validate({ body: updateProfileSchema }),
  asyncHandler(async (req, res) => {
    const updated = await UserModel.findByIdAndUpdate(
      req.auth!.id,
      { $set: req.body },
      { new: true, runValidators: true },
    ).lean();
    if (!updated) throw new NotFoundError('User not found');
    res.json({ success: true, data: updated });
  }),
);

// Auth runs BEFORE multer upload (fixes legacy security flaw)
userRouter.post(
  '/profile/avatar',
  requireAuth,
  requireRole('PATIENT', 'ADMIN'),
  uploadAvatar.single('avatar'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      res.status(400).json({ success: false, message: 'No image file provided' });
      return;
    }
    const avatarUrl = await uploadImageBuffer(req.file.buffer, 'clinical-platform/patients');
    const updated = await UserModel.findByIdAndUpdate(
      req.auth!.id,
      { $set: { avatarUrl } },
      { new: true },
    ).lean();
    res.json({ success: true, data: updated });
  }),
);
