import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export interface IPrescriptionMedication {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface IPrescription extends Document<Types.ObjectId> {
  rxCode: string;
  appointmentId: Types.ObjectId;
  appointmentUid: string;
  doctorId: Types.ObjectId;
  patientId: Types.ObjectId;
  diagnosis: string;
  clinicalNotes: string;
  medications: IPrescriptionMedication[];
  advice: string;
  followUpDate: Date | null;
  doctorSnapshot: {
    name: string;
    speciality: string;
    degree: string;
    clinicAddress: string;
  };
  patientSnapshot: {
    name: string;
    email: string;
    phone: string;
    dob: string | null;
    gender: string;
  };
  issuedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const medicationSchema = new Schema<IPrescriptionMedication>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    dosage: { type: String, required: true, trim: true, maxlength: 80 },
    frequency: { type: String, required: true, trim: true, maxlength: 100 },
    duration: { type: String, required: true, trim: true, maxlength: 80 },
    instructions: { type: String, default: '', trim: true, maxlength: 300 },
  },
  { _id: false },
);

const prescriptionSchema = new Schema<IPrescription>(
  {
    rxCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    appointmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Appointment',
      required: true,
      unique: true,
    },
    appointmentUid: { type: String, required: true, uppercase: true, trim: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    diagnosis: { type: String, required: true, trim: true, maxlength: 400 },
    clinicalNotes: { type: String, default: '', trim: true, maxlength: 2000 },
    medications: {
      type: [medicationSchema],
      required: true,
      validate: {
        validator: (arr: IPrescriptionMedication[]) => arr.length >= 1 && arr.length <= 20,
        message: 'Prescription must include between 1 and 20 medications',
      },
    },
    advice: { type: String, default: '', trim: true, maxlength: 1500 },
    followUpDate: { type: Date, default: null },
    doctorSnapshot: {
      name: { type: String, required: true },
      speciality: { type: String, required: true },
      degree: { type: String, required: true },
      clinicAddress: { type: String, required: true },
    },
    patientSnapshot: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, default: '' },
      dob: { type: String, default: null },
      gender: { type: String, default: '' },
    },
    issuedAt: { type: Date, default: () => new Date(), index: true },
  },
  { timestamps: true },
);

prescriptionSchema.index({ patientId: 1, issuedAt: -1 });
prescriptionSchema.index({ doctorId: 1, issuedAt: -1 });

export const PrescriptionModel: Model<IPrescription> =
  (mongoose.models.Prescription as Model<IPrescription>) ||
  mongoose.model<IPrescription>('Prescription', prescriptionSchema);
