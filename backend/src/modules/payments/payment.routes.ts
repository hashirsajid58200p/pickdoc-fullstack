import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { getStripeClient } from '../../config/stripe.js';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors.js';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { validate } from '../../shared/middleware/validate.js';
import { recordAppointmentAudit } from '../audit/audit.service.js';
import { AppointmentModel } from '../bookings/appointment.model.js';
import { PaymentModel } from './payment.model.js';

export const paymentRouter = Router();

const createCheckoutSchema = z.object({
  appointmentId: z.string().min(1),
});

async function markPaymentPaid(params: {
  externalSessionId: string;
  paymentIntentId: string | null;
  webhookEventId?: string | null;
}): Promise<void> {
  const payment = await PaymentModel.findOne({ externalSessionId: params.externalSessionId });
  if (!payment) return;
  if (payment.status === 'PAID') return; // Idempotent

  payment.status = 'PAID';
  payment.paymentIntentId = params.paymentIntentId;
  payment.paidAt = new Date();
  if (params.webhookEventId) {
    payment.lastWebhookEventId = params.webhookEventId;
  }
  await payment.save();

  const appointment = await AppointmentModel.findByIdAndUpdate(
    payment.appointmentId,
    { $set: { paymentStatus: 'PAID' } },
    { new: true },
  );

  if (appointment) {
    await recordAppointmentAudit({
      appointmentId: appointment._id,
      appointmentUid: appointment.uid,
      action: 'PAYMENT_CONFIRMED',
      actorRole: 'SYSTEM',
      metadata: {
        externalSessionId: params.externalSessionId,
        amount: payment.amount,
        currency: payment.currency,
      },
    });
  }
}

// Patient: Create Stripe Checkout Session (strictly verifies ownership + unpaid state)
paymentRouter.post(
  '/stripe/checkout',
  requireAuth,
  requireRole('PATIENT'),
  validate({ body: createCheckoutSchema }),
  asyncHandler(async (req, res) => {
    const stripe = getStripeClient();
    if (!stripe) {
      throw new BadRequestError('Online Stripe payments are not configured on this server');
    }

    const { appointmentId } = req.body as z.infer<typeof createCheckoutSchema>;
    const appointment = await AppointmentModel.findById(appointmentId);
    if (!appointment) throw new NotFoundError('Appointment not found');

    if (appointment.patientId.toString() !== req.auth!.id) {
      throw new ForbiddenError('Not authorized to pay for this appointment');
    }
    if (!['PENDING', 'ACCEPTED'].includes(appointment.status)) {
      throw new BadRequestError('Cannot pay for a cancelled or completed appointment');
    }
    if (appointment.paymentStatus === 'PAID') {
      throw new BadRequestError('Appointment is already paid');
    }
    if (appointment.amount <= 0) {
      throw new BadRequestError('No payment required for zero-fee consultation');
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: appointment.patientSnapshot.email,
      line_items: [
        {
          price_data: {
            currency: appointment.currency.toLowerCase(),
            product_data: {
              name: `${appointment.consultationSnapshot.title} — ${appointment.doctorSnapshot.name}`,
              description: `${appointment.consultationSnapshot.durationMinutes} min ${appointment.visitMode === 'ONLINE' ? 'Online' : 'In-clinic'} consultation (${appointment.uid})`,
            },
            unit_amount: Math.round(appointment.amount * 100),
          },
          quantity: 1,
        },
      ],
      metadata: {
        appointmentId: appointment._id.toString(),
        appointmentUid: appointment.uid,
        patientId: appointment.patientId.toString(),
      },
      success_url: `${env.CLIENT_URL}/booking/verify?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.CLIENT_URL}/appointments?payment=cancelled`,
    });

    await PaymentModel.create({
      appointmentId: appointment._id,
      patientId: appointment.patientId,
      provider: 'STRIPE',
      externalSessionId: session.id,
      amount: appointment.amount,
      currency: appointment.currency,
      status: 'CREATED',
    });

    appointment.paymentStatus = 'PENDING';
    await appointment.save();

    await recordAppointmentAudit({
      appointmentId: appointment._id,
      appointmentUid: appointment.uid,
      action: 'PAYMENT_CREATED',
      actorId: req.auth!.id,
      actorRole: 'PATIENT',
      metadata: { sessionId: session.id, amount: appointment.amount },
    });

    res.json({
      success: true,
      data: {
        checkoutUrl: session.url,
        sessionId: session.id,
      },
    });
  }),
);

// Patient return page: server-verified Stripe session lookup (NEVER trusts client query flags!)
paymentRouter.get(
  '/stripe/session/:sessionId',
  requireAuth,
  requireRole('PATIENT'),
  asyncHandler(async (req, res) => {
    const sessionId = String(req.params.sessionId);
    const payment = await PaymentModel.findOne({
      externalSessionId: sessionId,
    }).lean();
    if (!payment) throw new NotFoundError('Payment session not found');

    if (payment.patientId.toString() !== req.auth!.id) {
      throw new ForbiddenError('Not authorized to inspect this payment');
    }

    if (payment.status !== 'PAID') {
      const stripe = getStripeClient();
      if (stripe) {
        const session = await stripe.checkout.sessions.retrieve(sessionId);
        if (session.payment_status === 'paid') {
          await markPaymentPaid({
            externalSessionId: session.id,
            paymentIntentId:
              typeof session.payment_intent === 'string' ? session.payment_intent : null,
          });
        }
      }
    }

    const updatedPayment = await PaymentModel.findById(payment._id).lean();
    const appointment = await AppointmentModel.findById(payment.appointmentId).lean();

    res.json({
      success: true,
      data: {
        payment: updatedPayment,
        appointment,
      },
    });
  }),
);

// Stripe Webhook Handler (mounted with express.raw({ type: 'application/json' }) in app.ts)
export const stripeWebhookHandler = asyncHandler(async (req, res) => {
  const stripe = getStripeClient();
  if (!stripe || !env.STRIPE_WEBHOOK_SECRET) {
    throw new BadRequestError('Stripe webhook is not configured');
  }

  const signature = req.headers['stripe-signature'];
  if (typeof signature !== 'string') {
    throw new BadRequestError('Missing Stripe signature header');
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body as Buffer, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    throw new BadRequestError(
      `Invalid Stripe webhook signature: ${err instanceof Error ? err.message : 'verification failed'}`,
    );
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    if (session.payment_status === 'paid') {
      await markPaymentPaid({
        externalSessionId: session.id,
        paymentIntentId:
          typeof session.payment_intent === 'string' ? session.payment_intent : null,
        webhookEventId: event.id,
      });
    }
  }

  res.json({ received: true });
});
