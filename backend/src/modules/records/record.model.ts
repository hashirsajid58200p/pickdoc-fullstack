import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export type MedicalRecordCategory =
  | 'LAB_REPORT'
  | 'IMAGING'
  | 'REFERRAL'
  | 'CLINICAL_NOTE'
  | 'DISCHARGE_SUMMARY';

export interface IMedicalRecord extends Document<Types.ObjectId> {
  patientId: Types.ObjectId;
  appointmentId: Types.ObjectId | null;
  uploadedById: Types.ObjectId;
  uploadedByRole: 'PATIENT' | 'DOCTOR';
  title: string;
  category: MedicalRecordCategory;
  notes: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  recordedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IMedicalRecordBlob extends Document<Types.ObjectId> {
  recordId: Types.ObjectId;
  data: Buffer;
}

const medicalRecordSchema = new Schema<IMedicalRecord>(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    appointmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Appointment',
      default: null,
      index: true,
    },
    uploadedById: { type: Schema.Types.ObjectId, required: true },
    uploadedByRole: { type: String, enum: ['PATIENT', 'DOCTOR'], required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    category: {
      type: String,
      enum: ['LAB_REPORT', 'IMAGING', 'REFERRAL', 'CLINICAL_NOTE', 'DISCHARGE_SUMMARY'],
      required: true,
      default: 'LAB_REPORT',
    },
    notes: { type: String, default: '', trim: true, maxlength: 1000 },
    originalFilename: { type: String, required: true, trim: true, maxlength: 200 },
    mimeType: {
      type: String,
      enum: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
      required: true,
    },
    sizeBytes: { type: Number, required: true, min: 1 },
    recordedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

medicalRecordSchema.index({ patientId: 1, createdAt: -1 });

const medicalRecordBlobSchema = new Schema<IMedicalRecordBlob>(
  {
    recordId: {
      type: Schema.Types.ObjectId,
      ref: 'MedicalRecord',
      required: true,
      unique: true,
    },
    data: { type: Buffer, required: true },
  },
  { timestamps: false },
);

export const MedicalRecordModel: Model<IMedicalRecord> =
  (mongoose.models.MedicalRecord as Model<IMedicalRecord>) ||
  mongoose.model<IMedicalRecord>('MedicalRecord', medicalRecordSchema);

export const MedicalRecordBlobModel: Model<IMedicalRecordBlob> =
  (mongoose.models.MedicalRecordBlob as Model<IMedicalRecordBlob>) ||
  mongoose.model<IMedicalRecordBlob>('MedicalRecordBlob', medicalRecordBlobSchema);
