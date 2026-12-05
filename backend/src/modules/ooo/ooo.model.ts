import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export type OooReason = 'ANNUAL_LEAVE' | 'CONFERENCE' | 'CLINIC_CLOSURE' | 'PERSONAL';

export interface IDoctorOutOfOffice extends Document {
  doctorId: Types.ObjectId;
  startUtc: Date;
  endUtc: Date;
  reason: OooReason;
  publicNote: string;
  coverDoctorId: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const doctorOutOfOfficeSchema = new Schema<IDoctorOutOfOffice>(
  {
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    startUtc: { type: Date, required: true },
    endUtc: { type: Date, required: true },
    reason: {
      type: String,
      enum: ['ANNUAL_LEAVE', 'CONFERENCE', 'CLINIC_CLOSURE', 'PERSONAL'],
      default: 'ANNUAL_LEAVE',
    },
    publicNote: { type: String, default: '', trim: true, maxlength: 300 },
    coverDoctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', default: null },
  },
  { timestamps: true },
);

doctorOutOfOfficeSchema.index({ doctorId: 1, startUtc: 1, endUtc: 1 });

export const DoctorOutOfOfficeModel: Model<IDoctorOutOfOffice> =
  (mongoose.models.DoctorOutOfOffice as Model<IDoctorOutOfOffice>) ||
  mongoose.model<IDoctorOutOfOffice>('DoctorOutOfOffice', doctorOutOfOfficeSchema);
