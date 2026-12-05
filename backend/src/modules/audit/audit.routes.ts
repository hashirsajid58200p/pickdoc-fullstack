import { Router } from 'express';
import { z } from 'zod';
import { ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { validate } from '../../shared/middleware/validate.js';
import { AppointmentModel } from '../bookings/appointment.model.js';
import { AppointmentAuditModel } from './audit.model.js';

export const auditRouter = Router();

const listAuditQuerySchema = z.object({
  action: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

// Admin global audit stream
auditRouter.get(
  '/admin/audit-logs',
  requireAuth,
  requireRole('ADMIN'),
  validate({ query: listAuditQuerySchema }),
  asyncHandler(async (req, res) => {
    const { action, page, limit } = req.validatedQuery as z.infer<typeof listAuditQuerySchema>;
    const filter: Record<string, unknown> = {};
    if (action) filter.action = action;

    const [items, total] = await Promise.all([
      AppointmentAuditModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AppointmentAuditModel.countDocuments(filter),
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

// Per-appointment audit timeline (Owner Patient, Assigned Doctor, or Admin)
auditRouter.get(
  '/bookings/:id/audit',
  requireAuth,
  asyncHandler(async (req, res) => {
    const appointment = await AppointmentModel.findById(req.params.id).lean();
    if (!appointment) {
      throw new NotFoundError('Appointment not found');
    }

    const auth = req.auth!;
    const isOwner =
      auth.role === 'ADMIN' ||
      (auth.role === 'PATIENT' && appointment.patientId.toString() === auth.id) ||
      (auth.role === 'DOCTOR' && appointment.doctorId.toString() === auth.id);

    if (!isOwner) {
      throw new ForbiddenError('Not authorized to inspect this appointment timeline');
    }

    const events = await AppointmentAuditModel.find({ appointmentId: appointment._id })
      .sort({ createdAt: 1 })
      .lean();

    res.json({ success: true, data: events });
  }),
);
