import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export const SPECIALITIES = [
  'General Medicine',
  'Cardiology',
  'Dermatology',
  'Pediatrics',
  'Neurology',
  'Orthopedics',
  'Gynecology',
  'Gastroenterology',
] as const;

export type Speciality = (typeof SPECIALITIES)[number];

export interface IDoctor extends Document<Types.ObjectId> {
  slug: string;
  name: string;
  email: string;
  passwordHash: string;
  tokenVersion: number;
  avatarUrl: string | null;
  imageSlotId: string;
  speciality: string;
  degree: string;
  experienceYears: number;
  about: string;
  languages: string[];
  clinicAddress: {
    line1: string;
    line2: string;
    city: string;
  };
  acceptingBookings: boolean;
  ratingAvg: number;
  ratingCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const doctorSchema = new Schema<IDoctor>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    tokenVersion: { type: Number, default: 0 },
    avatarUrl: { type: String, default: null },
    imageSlotId: { type: String, default: 'doctor-portrait-01' },
    speciality: { type: String, required: true, index: true },
    degree: { type: String, required: true, trim: true },
    experienceYears: { type: Number, required: true, min: 0, max: 60 },
    about: { type: String, required: true, trim: true, maxlength: 2000 },
    languages: { type: [String], default: ['English'] },
    clinicAddress: {
      line1: { type: String, required: true, trim: true },
      line2: { type: String, default: '', trim: true },
      city: { type: String, required: true, trim: true },
    },
    acceptingBookings: { type: Boolean, default: true, index: true },
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

doctorSchema.index({ name: 'text', speciality: 'text', about: 'text', 'clinicAddress.city': 'text' });

export const DoctorModel: Model<IDoctor> =
  (mongoose.models.Doctor as Model<IDoctor>) || mongoose.model<IDoctor>('Doctor', doctorSchema);
