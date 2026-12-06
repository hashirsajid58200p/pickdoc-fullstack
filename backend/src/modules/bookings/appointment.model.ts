import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';
import type { VisitMode } from '../consultationTypes/consultationType.model.js';

export type BookingStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'NO_SHOW';

export type PaymentStatus = 'UNPAID' | 'PENDING' | 'PAID' | 'REFUNDED' | 'PAY_AT_CLINIC';

export interface IAppointment extends Document<Types.ObjectId> {
  uid: string;
  idempotencyKey?: string;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  consultationTypeId: Types.ObjectId;
  startUtc: Date;
  endUtc: Date;
  bufferedStartUtc: Date;
  bufferedEndUtc: Date;
  patientTimeZone: string;
  doctorTimeZone: string;
  status: BookingStatus;
  visitMode: VisitMode;
  amount: number;
  currency: string;
  paymentStatus: PaymentStatus;
  patientNotes: string;
  cancellationReason: string | null;
  cancelledByRole: 'PATIENT' | 'DOCTOR' | 'ADMIN' | null;
  rejectionReason: string | null;
  rescheduled: boolean;
  fromRescheduleId: Types.ObjectId | null;
  doctorSnapshot: {
    name: string;
    slug: string;
    speciality: string;
    degree: string;
    imageSlotId: string;
    avatarUrl: string | null;
  };
  consultationSnapshot: {
    title: string;
    durationMinutes: number;
    visitMode: VisitMode;
  };
  patientSnapshot: {
    name: string;
    email: string;
    phone: string;
  };
  meetingRoom: {
    provider: 'JITSI';
    roomName: string;
    joinUrl: string;
  } | null;
  createdAt: Date;
  updatedAt: Date;
}

const appointmentSchema = new Schema<IAppointment>(
  {
    uid: { type: String, required: true, unique: true, uppercase: true, trim: true },
    idempotencyKey: { type: String, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    consultationTypeId: { type: Schema.Types.ObjectId, ref: 'ConsultationType', required: true },
    startUtc: { type: Date, required: true },
    endUtc: { type: Date, required: true },
    bufferedStartUtc: { type: Date, required: true },
    bufferedEndUtc: { type: Date, required: true },
    patientTimeZone: { type: String, required: true, default: 'UTC' },
    doctorTimeZone: { type: String, required: true, default: 'UTC' },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'COMPLETED', 'CANCELLED', 'REJECTED', 'NO_SHOW'],
      default: 'ACCEPTED',
    },
    visitMode: { type: String, enum: ['IN_CLINIC', 'ONLINE'], default: 'IN_CLINIC' },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD' },
    paymentStatus: {
      type: String,
      enum: ['UNPAID', 'PENDING', 'PAID', 'REFUNDED', 'PAY_AT_CLINIC'],
      default: 'UNPAID',
    },
    patientNotes: { type: String, default: '', maxlength: 1000 },
    cancellationReason: { type: String, default: null, maxlength: 500 },
    cancelledByRole: { type: String, enum: ['PATIENT', 'DOCTOR', 'ADMIN', null], default: null },
    rejectionReason: { type: String, default: null, maxlength: 500 },
    rescheduled: { type: Boolean, default: false },
    fromRescheduleId: { type: Schema.Types.ObjectId, ref: 'Appointment', default: null },
    doctorSnapshot: {
      name: { type: String, required: true },
      slug: { type: String, required: true },
      speciality: { type: String, required: true },
      degree: { type: String, required: true },
      imageSlotId: { type: String, default: 'doctor-unassigned' },
      avatarUrl: { type: String, default: null },
    },
    consultationSnapshot: {
      title: { type: String, required: true },
      durationMinutes: { type: Number, required: true },
      visitMode: { type: String, enum: ['IN_CLINIC', 'ONLINE'], required: true },
    },
    patientSnapshot: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, default: '' },
    },
    meetingRoom: {
      type: {
        provider: { type: String, enum: ['JITSI'], required: true },
        roomName: { type: String, required: true },
        joinUrl: { type: String, required: true },
      },
      default: null,
    },
  },
  { timestamps: true },
);

// Hard database-level concurrency lock: prevents double-booking the exact same doctor start slot
appointmentSchema.index(
  { doctorId: 1, startUtc: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['PENDING', 'ACCEPTED'] } },
    name: 'uniq_active_doctor_slot',
  },
);

// Fast idempotency deduplication
appointmentSchema.index(
  { idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
    name: 'uniq_booking_idempotency_key',
  },
);

// Overlap queries & portal dashboards
appointmentSchema.index({ doctorId: 1, status: 1, bufferedStartUtc: 1, bufferedEndUtc: 1 });
appointmentSchema.index({ patientId: 1, startUtc: -1 });
appointmentSchema.index({ status: 1, startUtc: -1 });

export const AppointmentModel: Model<IAppointment> =
  (mongoose.models.Appointment as Model<IAppointment>) ||
  mongoose.model<IAppointment>('Appointment', appointmentSchema);
