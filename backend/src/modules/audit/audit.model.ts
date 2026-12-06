import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export type AuditAction =
  | 'CREATED'
  | 'ACCEPTED'
  | 'RESCHEDULED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'PAYMENT_CREATED'
  | 'PAYMENT_CONFIRMED'
  | 'PRESCRIPTION_ISSUED'
  | 'RECORD_ATTACHED';

export interface IAppointmentAudit extends Document {
  appointmentId: Types.ObjectId;
  appointmentUid: string;
  action: AuditAction;
  actorId: string | null;
  actorRole: 'PATIENT' | 'DOCTOR' | 'ADMIN' | 'SYSTEM';
  reason: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

const appointmentAuditSchema = new Schema<IAppointmentAudit>(
  {
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment', required: true, index: true },
    appointmentUid: { type: String, required: true, index: true },
    action: {
      type: String,
      enum: [
        'CREATED',
        'ACCEPTED',
        'RESCHEDULED',
        'CANCELLED',
        'REJECTED',
        'COMPLETED',
        'NO_SHOW',
        'PAYMENT_CREATED',
        'PAYMENT_CONFIRMED',
        'PRESCRIPTION_ISSUED',
        'RECORD_ATTACHED',
      ],
      required: true,
    },
    actorId: { type: String, default: null },
    actorRole: { type: String, enum: ['PATIENT', 'DOCTOR', 'ADMIN', 'SYSTEM'], required: true },
    reason: { type: String, default: null, maxlength: 500 },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

appointmentAuditSchema.index({ createdAt: -1 });

export const AppointmentAuditModel: Model<IAppointmentAudit> =
  (mongoose.models.AppointmentAudit as Model<IAppointmentAudit>) ||
  mongoose.model<IAppointmentAudit>('AppointmentAudit', appointmentAuditSchema);
