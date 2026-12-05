import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export type VisitMode = 'IN_CLINIC' | 'ONLINE';

export interface IConsultationType extends Document {
  doctorId: Types.ObjectId;
  title: string;
  slug: string;
  description: string;
  durationMinutes: number;
  slotIntervalMinutes: number;
  price: number; // integer USD (e.g. 75)
  currency: string;
  visitMode: VisitMode;
  beforeBufferMinutes: number;
  afterBufferMinutes: number;
  minimumBookingNoticeMinutes: number;
  minimumRescheduleNoticeMinutes: number;
  bookingWindowDays: number;
  requiresConfirmation: boolean;
  allowPayAtClinic: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const consultationTypeSchema = new Schema<IConsultationType>(
  {
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, lowercase: true, trim: true, maxlength: 80 },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    durationMinutes: { type: Number, required: true, min: 10, max: 180 },
    slotIntervalMinutes: { type: Number, required: true, min: 10, max: 120 },
    price: { type: Number, required: true, min: 0, max: 10000 },
    currency: { type: String, default: 'USD', uppercase: true, minlength: 3, maxlength: 3 },
    visitMode: { type: String, enum: ['IN_CLINIC', 'ONLINE'], default: 'IN_CLINIC' },
    beforeBufferMinutes: { type: Number, default: 0, min: 0, max: 60 },
    afterBufferMinutes: { type: Number, default: 10, min: 0, max: 60 },
    minimumBookingNoticeMinutes: { type: Number, default: 120, min: 0, max: 10080 },
    minimumRescheduleNoticeMinutes: { type: Number, default: 120, min: 0, max: 10080 },
    bookingWindowDays: { type: Number, default: 30, min: 1, max: 180 },
    requiresConfirmation: { type: Boolean, default: false },
    allowPayAtClinic: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

consultationTypeSchema.index({ doctorId: 1, slug: 1 }, { unique: true });

export const ConsultationTypeModel: Model<IConsultationType> =
  (mongoose.models.ConsultationType as Model<IConsultationType>) ||
  mongoose.model<IConsultationType>('ConsultationType', consultationTypeSchema);
