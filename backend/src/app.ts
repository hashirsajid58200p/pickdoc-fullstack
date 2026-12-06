import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { analyticsRouter } from './modules/analytics/analytics.routes.js';
import { auditRouter } from './modules/audit/audit.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { bookingRouter } from './modules/bookings/booking.routes.js';
import { consultationTypeRouter } from './modules/consultationTypes/consultationType.routes.js';
import { doctorRouter } from './modules/doctors/doctor.routes.js';
import { eventRouter } from './modules/events/event.routes.js';
import { oooRouter } from './modules/ooo/ooo.routes.js';
import { paymentRouter, stripeWebhookHandler } from './modules/payments/payment.routes.js';
import { prescriptionRouter } from './modules/prescriptions/prescription.routes.js';
import { recordRouter } from './modules/records/record.routes.js';
import { reviewRouter } from './modules/reviews/review.routes.js';
import { scheduleRouter } from './modules/schedules/schedule.routes.js';
import { slotRouter } from './modules/slots/slot.routes.js';
import { userRouter } from './modules/users/user.routes.js';
import { errorHandler } from './shared/middleware/errorHandler.js';

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.corsOriginsList.includes(origin) || env.NODE_ENV === 'test') {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    }),
  );

  // Stripe webhook MUST receive raw Buffer body before express.json()
  app.post(
    '/api/v1/payments/stripe/webhook',
    express.raw({ type: 'application/json' }),
    stripeWebhookHandler,
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      success: true,
      status: 'ok',
      dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      version: '2.0.0',
    });
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/events', eventRouter);
  app.use('/api/v1/users', userRouter);
  app.use('/api/v1/doctors', doctorRouter);
  app.use('/api/v1/slots', slotRouter);
  app.use('/api/v1/bookings', bookingRouter);
  app.use('/api/v1/payments', paymentRouter);
  app.use('/api/v1/prescriptions', prescriptionRouter);
  app.use('/api/v1/records', recordRouter);
  app.use('/api/v1/reviews', reviewRouter);
  app.use('/api/v1', scheduleRouter);
  app.use('/api/v1', consultationTypeRouter);
  app.use('/api/v1', oooRouter);
  app.use('/api/v1', auditRouter);
  app.use('/api/v1', analyticsRouter);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      code: 'NOT_FOUND',
      message: 'API endpoint not found',
    });
  });

  app.use(errorHandler);

  return app;
}
