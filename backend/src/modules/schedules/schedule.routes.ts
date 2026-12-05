import { Router } from 'express';
import { z } from 'zod';
import { BadRequestError } from '../../shared/errors.js';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { validate } from '../../shared/middleware/validate.js';
import { isValidIanaTimeZone } from '../../shared/time/slotEngine.js';
import { DoctorScheduleModel } from './schedule.model.js';

export const scheduleRouter = Router();

const intervalSchema = z
  .object({
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
  })
  .refine((v) => v.endMinute > v.startMinute, 'End time must be after start time');

const updateScheduleSchema = z.object({
  timeZone: z.string().refine((tz) => isValidIanaTimeZone(tz), 'Invalid IANA time zone'),
  weeklyHours: z.array(
    z.object({
      dayOfWeek: z.number().int().min(0).max(6),
      intervals: z.array(intervalSchema),
    }),
  ),
  dateOverrides: z
    .array(
      z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
        isUnavailable: z.boolean().default(false),
        intervals: z.array(intervalSchema).default([]),
      }),
    )
    .default([]),
});

scheduleRouter.get(
  '/doctor/schedule',
  requireAuth,
  requireRole('DOCTOR'),
  asyncHandler(async (req, res) => {
    const existing = await DoctorScheduleModel.findOne({ doctorId: req.auth!.id }).lean();
    if (existing) {
      res.json({ success: true, data: existing });
      return;
    }
    const created = await DoctorScheduleModel.create({
      doctorId: req.auth!.id,
      timeZone: 'America/New_York',
      weeklyHours: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
        dayOfWeek,
        intervals: [{ startMinute: 540, endMinute: 1020 }],
      })),
      dateOverrides: [],
    });
    res.json({ success: true, data: created.toObject() });
  }),
);

scheduleRouter.put(
  '/doctor/schedule',
  requireAuth,
  requireRole('DOCTOR'),
  validate({ body: updateScheduleSchema }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof updateScheduleSchema>;
    // Ensure no overlapping intervals within the same weekday
    for (const day of body.weeklyHours) {
      const sorted = [...day.intervals].sort((a, b) => a.startMinute - b.startMinute);
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].startMinute < sorted[i - 1].endMinute) {
          throw new BadRequestError(`Overlapping time windows on day ${day.dayOfWeek}`);
        }
      }
    }

    const updated = await DoctorScheduleModel.findOneAndUpdate(
      { doctorId: req.auth!.id },
      { $set: body },
      { new: true, upsert: true, runValidators: true },
    ).lean();

    res.json({ success: true, data: updated });
  }),
);
