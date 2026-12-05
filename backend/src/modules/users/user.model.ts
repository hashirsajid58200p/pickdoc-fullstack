import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export interface IUser extends Document<Types.ObjectId> {
  name: string;
  email: string;
  passwordHash: string;
  role: 'PATIENT' | 'ADMIN';
  tokenVersion: number;
  avatarUrl: string | null;
  phone: string;
  gender: 'Female' | 'Male' | 'Non-binary' | 'Prefer not to say';
  dob: string | null;
  address: {
    line1: string;
    line2: string;
    city: string;
    country: string;
  };
  timeZone: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['PATIENT', 'ADMIN'], default: 'PATIENT', index: true },
    tokenVersion: { type: Number, default: 0 },
    avatarUrl: { type: String, default: null },
    phone: { type: String, default: '' },
    gender: {
      type: String,
      enum: ['Female', 'Male', 'Non-binary', 'Prefer not to say'],
      default: 'Prefer not to say',
    },
    dob: { type: String, default: null },
    address: {
      line1: { type: String, default: '' },
      line2: { type: String, default: '' },
      city: { type: String, default: '' },
      country: { type: String, default: '' },
    },
    timeZone: { type: String, default: 'UTC' },
  },
  { timestamps: true },
);

export const UserModel: Model<IUser> =
  (mongoose.models.User as Model<IUser>) || mongoose.model<IUser>('User', userSchema);
