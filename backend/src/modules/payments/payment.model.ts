import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export interface IPayment extends Document {
  appointmentId: Types.ObjectId;
  patientId: Types.ObjectId;
  provider: 'STRIPE';
  externalSessionId: string;
  paymentIntentId: string | null;
  amount: number;
  currency: string;
  status: 'CREATED' | 'PAID' | 'FAILED' | 'REFUNDED';
  paidAt: Date | null;
  lastWebhookEventId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment', required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: String, enum: ['STRIPE'], default: 'STRIPE' },
    externalSessionId: { type: String, required: true, unique: true },
    paymentIntentId: { type: String, default: null },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD' },
    status: {
      type: String,
      enum: ['CREATED', 'PAID', 'FAILED', 'REFUNDED'],
      default: 'CREATED',
      index: true,
    },
    paidAt: { type: Date, default: null },
    lastWebhookEventId: { type: String, default: null },
  },
  { timestamps: true },
);

export const PaymentModel: Model<IPayment> =
  (mongoose.models.Payment as Model<IPayment>) ||
  mongoose.model<IPayment>('Payment', paymentSchema);
