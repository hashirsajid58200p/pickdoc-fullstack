import bcrypt from 'bcryptjs';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { uploadImageBuffer } from '../../config/cloudinary.js';
import { ConflictError, NotFoundError } from '../../shared/errors.js';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { uploadAvatar } from '../../shared/middleware/upload.js';
import { validate } from '../../shared/middleware/validate.js';
import { isValidIanaTimeZone } from '../../shared/time/slotEngine.js';
import { ConsultationTypeModel } from '../consultationTypes/consultationType.model.js';
import { DoctorOutOfOfficeModel } from '../ooo/ooo.model.js';
import { DoctorScheduleModel } from '../schedules/schedule.model.js';
import { DoctorModel, SPECIALITIES } from './doctor.model.js';

export const doctorRouter = Router();

const listDoctorsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  speciality: z.string().trim().optional(),
  mode: z.enum(['IN_CLINIC', 'ONLINE']).optional(),
  maxFee: z.coerce.number().min(0).optional(),
  acceptingOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  sort: z.enum(['rating', 'fee_asc', 'fee_desc', 'experience']).default('rating'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const createDoctorSchema = z.object({
  name: z.string().trim().min(3).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  speciality: z.string().trim().min(2).max(80),
  degree: z.string().trim().min(2).max(120),
  experienceYears: z.coerce.number().int().min(0).max(60),
  about: z.string().trim().min(10).max(2000),
  languages: z.array(z.string().trim().min(1)).default(['English']),
  timeZone: z
    .string()
    .default('America/New_York')
    .refine((tz) => isValidIanaTimeZone(tz), 'Invalid IANA time zone'),
  defaultFee: z.coerce.number().min(0).max(5000).default(85),
  imageSlotId: z.string().trim().default('doctor-portrait-01'),
  clinicAddress: z.object({
    line1: z.string().trim().min(2).max(200),
    line2: z.string().trim().max(200).optional().default(''),
    city: z.string().trim().min(2).max(100),
  }),
});

const updateDoctorProfileSchema = z.object({
  about: z.string().trim().min(10).max(2000).optional(),
  degree: z.string().trim().min(2).max(120).optional(),
  experienceYears: z.coerce.number().int().min(0).max(60).optional(),
  languages: z.array(z.string().trim().min(1)).optional(),
  acceptingBookings: z.boolean().optional(),
  clinicAddress: z
    .object({
      line1: z.string().trim().min(2).max(200),
      line2: z.string().trim().max(200).optional().default(''),
      city: z.string().trim().min(2).max(100),
    })
    .optional(),
});

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Public: Distinct specialities with live physician counts
doctorRouter.get(
  '/specialities',
  asyncHandler(async (_req, res) => {
    const counts = await DoctorModel.aggregate([
      { $match: { acceptingBookings: true } },
      { $group: { _id: '$speciality', count: { $sum: 1 } } },
    ]);
    const countMap = new Map<string, number>(counts.map((c) => [c._id as string, c.count as number]));

    const result = SPECIALITIES.map((name) => ({
      name,
      count: countMap.get(name) ?? 0,
    }));

    res.json({ success: true, data: result });
  }),
);

// Public: Searchable, filterable, paginated doctors directory (strictly read-only!)
doctorRouter.get(
  '/',
  validate({ query: listDoctorsQuerySchema }),
  asyncHandler(async (req, res) => {
    const { q, speciality, mode, maxFee, acceptingOnly, sort, page, limit } =
      req.validatedQuery as z.infer<typeof listDoctorsQuerySchema>;

    const match: Record<string, unknown> = {};
    if (speciality) match.speciality = speciality;
    if (acceptingOnly) match.acceptingBookings = true;
    if (q) {
      match.$or = [
        { name: { $regex: q, $options: 'i' } },
        { speciality: { $regex: q, $options: 'i' } },
        { about: { $regex: q, $options: 'i' } },
        { 'clinicAddress.city': { $regex: q, $options: 'i' } },
      ];
    }

    const doctors = await DoctorModel.find(match).lean();
    const doctorIds = doctors.map((d) => d._id);

    const [types, schedules] = await Promise.all([
      ConsultationTypeModel.find({ doctorId: { $in: doctorIds }, isActive: true }).lean(),
      DoctorScheduleModel.find({ doctorId: { $in: doctorIds } }).lean(),
    ]);

    const typesByDoc = new Map<string, typeof types>();
    for (const t of types) {
      const k = t.doctorId.toString();
      const arr = typesByDoc.get(k) ?? [];
      arr.push(t);
      typesByDoc.set(k, arr);
    }

    const tzByDoc = new Map<string, string>(
      schedules.map((s) => [s.doctorId.toString(), s.timeZone]),
    );

    let enriched = doctors
      .map((doc) => {
        const docTypes = typesByDoc.get(doc._id.toString()) ?? [];
        const minFee = docTypes.length > 0 ? Math.min(...docTypes.map((t) => t.price)) : 0;
        const modes = Array.from(new Set(docTypes.map((t) => t.visitMode)));
        return {
          ...doc,
          minFee,
          modes,
          timeZone: tzByDoc.get(doc._id.toString()) ?? 'America/New_York',
          consultationTypes: docTypes,
        };
      })
      .filter((doc) => {
        if (mode && !doc.modes.includes(mode)) return false;
        if (maxFee !== undefined && doc.minFee > maxFee) return false;
        return true;
      });

    enriched.sort((a, b) => {
      switch (sort) {
        case 'fee_asc':
          return a.minFee - b.minFee;
        case 'fee_desc':
          return b.minFee - a.minFee;
        case 'experience':
          return b.experienceYears - a.experienceYears;
        case 'rating':
        default:
          return b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount;
      }
    });

    const total = enriched.length;
    const items = enriched.slice((page - 1) * limit, page * limit);

    res.json({
      success: true,
      data: {
        items,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  }),
);

// Public: Single doctor profile + active consultation types + active/upcoming OOO with cover doctor
doctorRouter.get(
  '/:slugOrId',
  asyncHandler(async (req, res) => {
    const param = String(req.params.slugOrId);
    const query = mongoose.isValidObjectId(param) ? { _id: param } : { slug: param.toLowerCase() };
    const doctor = await DoctorModel.findOne(query).lean();
    if (!doctor) {
      throw new NotFoundError('Physician not found');
    }

    const now = new Date();
    const [schedule, consultationTypes, outOfOffice] = await Promise.all([
      DoctorScheduleModel.findOne({ doctorId: doctor._id }).lean(),
      ConsultationTypeModel.find({ doctorId: doctor._id, isActive: true })
        .sort({ durationMinutes: 1 })
        .lean(),
      DoctorOutOfOfficeModel.find({ doctorId: doctor._id, endUtc: { $gte: now } })
        .populate('coverDoctorId', 'name slug speciality degree imageSlotId avatarUrl')
        .sort({ startUtc: 1 })
        .lean(),
    ]);

    res.json({
      success: true,
      data: {
        ...doctor,
        timeZone: schedule?.timeZone ?? 'America/New_York',
        consultationTypes,
        outOfOffice,
      },
    });
  }),
);

// Doctor self profile update
doctorRouter.patch(
  '/me/profile',
  requireAuth,
  requireRole('DOCTOR'),
  validate({ body: updateDoctorProfileSchema }),
  asyncHandler(async (req, res) => {
    const updated = await DoctorModel.findByIdAndUpdate(
      req.auth!.id,
      { $set: req.body },
      { new: true, runValidators: true },
    ).lean();
    if (!updated) throw new NotFoundError('Doctor profile not found');
    res.json({ success: true, data: updated });
  }),
);

doctorRouter.post(
  '/me/avatar',
  requireAuth,
  requireRole('DOCTOR'),
  uploadAvatar.single('avatar'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      res.status(400).json({ success: false, message: 'No image file provided' });
      return;
    }
    const avatarUrl = await uploadImageBuffer(req.file.buffer, 'clinical-platform/doctors');
    const updated = await DoctorModel.findByIdAndUpdate(
      req.auth!.id,
      { $set: { avatarUrl } },
      { new: true },
    ).lean();
    res.json({ success: true, data: updated });
  }),
);

// Admin: Onboard a new doctor (auto-provisions default Mon-Fri schedule & 2 consultation types)
doctorRouter.post(
  '/admin',
  requireAuth,
  requireRole('ADMIN'),
  uploadAvatar.single('avatar'),
  asyncHandler(async (req, res) => {
    const rawBody = { ...req.body };
    if (typeof rawBody.clinicAddress === 'string') {
      try {
        rawBody.clinicAddress = JSON.parse(rawBody.clinicAddress);
      } catch {
        res.status(400).json({ success: false, message: 'Invalid clinicAddress JSON' });
        return;
      }
    }
    if (typeof rawBody.languages === 'string') {
      rawBody.languages = rawBody.languages
        .split(',')
        .map((s: string) => s.trim())
        .filter(Boolean);
    }

    const input = createDoctorSchema.parse(rawBody);
    const existing = await DoctorModel.findOne({ email: input.email }).lean();
    if (existing) {
      throw new ConflictError('A physician with this email already exists');
    }

    let slug = slugify(input.name);
    const slugExists = await DoctorModel.findOne({ slug }).lean();
    if (slugExists) {
      slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
    }

    const avatarUrl = req.file
      ? await uploadImageBuffer(req.file.buffer, 'clinical-platform/doctors')
      : null;

    const passwordHash = await bcrypt.hash(input.password, 12);
    const doctor = await DoctorModel.create({
      slug,
      name: input.name,
      email: input.email,
      passwordHash,
      avatarUrl,
      imageSlotId: input.imageSlotId,
      speciality: input.speciality,
      degree: input.degree,
      experienceYears: input.experienceYears,
      about: input.about,
      languages: input.languages,
      clinicAddress: input.clinicAddress,
      acceptingBookings: true,
    });

    // Provision default Mon-Fri 09:00-17:00 schedule
    await DoctorScheduleModel.create({
      doctorId: doctor._id,
      timeZone: input.timeZone,
      weeklyHours: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
        dayOfWeek,
        intervals: [
          { startMinute: 9 * 60, endMinute: 12 * 60 + 30 },
          { startMinute: 13 * 60 + 30, endMinute: 17 * 60 },
        ],
      })),
      dateOverrides: [],
    });

    // Provision 2 standard consultation types
    await ConsultationTypeModel.insertMany([
      {
        doctorId: doctor._id,
        title: 'Standard Consultation',
        slug: 'standard-consultation',
        description: 'Comprehensive in-clinic diagnostic visit and care plan.',
        durationMinutes: 30,
        slotIntervalMinutes: 30,
        price: input.defaultFee,
        visitMode: 'IN_CLINIC',
        afterBufferMinutes: 10,
      },
      {
        doctorId: doctor._id,
        title: 'Quick Follow-up',
        slug: 'quick-followup',
        description: 'Focused follow-up review of labs, symptoms, or ongoing treatment.',
        durationMinutes: 15,
        slotIntervalMinutes: 15,
        price: Math.max(25, Math.round(input.defaultFee * 0.6)),
        visitMode: 'ONLINE',
        afterBufferMinutes: 5,
      },
    ]);

    res.status(201).json({
      success: true,
      data: {
        id: doctor._id.toString(),
        slug: doctor.slug,
        name: doctor.name,
        email: doctor.email,
        speciality: doctor.speciality,
        acceptingBookings: doctor.acceptingBookings,
      },
    });
  }),
);

// Admin: Toggle doctor acceptingBookings
doctorRouter.patch(
  '/admin/:id/availability',
  requireAuth,
  requireRole('ADMIN'),
  validate({ body: z.object({ acceptingBookings: z.boolean() }) }),
  asyncHandler(async (req, res) => {
    const doctor = await DoctorModel.findByIdAndUpdate(
      req.params.id,
      { $set: { acceptingBookings: req.body.acceptingBookings } },
      { new: true },
    ).lean();
    if (!doctor) throw new NotFoundError('Physician not found');
    res.json({ success: true, data: doctor });
  }),
);
