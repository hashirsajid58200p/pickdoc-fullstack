import { Router } from 'express';
import { z } from 'zod';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { validate } from '../../shared/middleware/validate.js';
import { AppointmentModel } from '../bookings/appointment.model.js';
import { DoctorModel } from '../doctors/doctor.model.js';
import { ReviewModel } from './review.model.js';

export const reviewRouter = Router();

const createReviewSchema = z.object({
  appointmentId: z.string().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(5).max(1000),
});

reviewRouter.post(
  '/',
  requireAuth,
  requireRole('PATIENT'),
  validate({ body: createReviewSchema }),
  asyncHandler(async (req, res) => {
    const { appointmentId, rating, comment } = req.body as z.infer<typeof createReviewSchema>;
    const appointment = await AppointmentModel.findById(appointmentId).lean();
    if (!appointment) throw new NotFoundError('Appointment not found');

    if (appointment.patientId.toString() !== req.auth!.id) {
      throw new ForbiddenError('You can only review your own completed visits');
    }
    if (appointment.status !== 'COMPLETED') {
      throw new BadRequestError('Reviews can only be submitted after a visit is completed');
    }

    const existing = await ReviewModel.findOne({ appointmentId: appointment._id }).lean();
    if (existing) {
      throw new ConflictError('A review has already been submitted for this appointment');
    }

    const review = await ReviewModel.create({
      appointmentId: appointment._id,
      doctorId: appointment.doctorId,
      patientId: appointment.patientId,
      patientName: appointment.patientSnapshot.name,
      rating,
      comment,
    });

    // Recompute physician aggregate rating accurately via MongoDB aggregation
    const [stats] = await ReviewModel.aggregate([
      { $match: { doctorId: appointment.doctorId } },
      {
        $group: {
          _id: '$doctorId',
          avg: { $avg: '$rating' },
          count: { $sum: 1 },
        },
      },
    ]);

    if (stats) {
      await DoctorModel.findByIdAndUpdate(appointment.doctorId, {
        $set: {
          ratingAvg: Math.round(stats.avg * 10) / 10,
          ratingCount: stats.count,
        },
      });
    }

    res.status(201).json({ success: true, data: review });
  }),
);

reviewRouter.get(
  '/doctor/:doctorId',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 10)));

    const [items, total] = await Promise.all([
      ReviewModel.find({ doctorId: req.params.doctorId })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ReviewModel.countDocuments({ doctorId: req.params.doctorId }),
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
