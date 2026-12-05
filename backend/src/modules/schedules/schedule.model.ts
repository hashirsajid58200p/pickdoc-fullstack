import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export interface ITimeInterval {
  startMinute: number; // 0..1439
  endMinute: number; // 1..1440
}

export interface IWeeklyDayRule {
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  intervals: ITimeInterval[];
}

export interface IDateOverride {
  date: string; // YYYY-MM-DD in doctor's IANA timeZone
  isUnavailable: boolean;
  intervals: ITimeInterval[];
}

export interface IDoctorSchedule extends Document<Types.ObjectId> {
  doctorId: Types.ObjectId;
  timeZone: string;
  weeklyHours: IWeeklyDayRule[];
  dateOverrides: IDateOverride[];
  createdAt: Date;
  updatedAt: Date;
}

const intervalSchema = new Schema<ITimeInterval>(
  {
    startMinute: { type: Number, required: true, min: 0, max: 1439 },
    endMinute: { type: Number, required: true, min: 1, max: 1440 },
  },
  { _id: false },
);

const weeklyRuleSchema = new Schema<IWeeklyDayRule>(
  {
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
    intervals: { type: [intervalSchema], default: [] },
  },
  { _id: false },
);

const dateOverrideSchema = new Schema<IDateOverride>(
  {
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    isUnavailable: { type: Boolean, default: false },
    intervals: { type: [intervalSchema], default: [] },
  },
  { _id: false },
);

const doctorScheduleSchema = new Schema<IDoctorSchedule>(
  {
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, unique: true },
    timeZone: { type: String, required: true, default: 'America/New_York' },
    weeklyHours: { type: [weeklyRuleSchema], default: [] },
    dateOverrides: { type: [dateOverrideSchema], default: [] },
  },
  { timestamps: true },
);

export const DoctorScheduleModel: Model<IDoctorSchedule> =
  (mongoose.models.DoctorSchedule as Model<IDoctorSchedule>) ||
  mongoose.model<IDoctorSchedule>('DoctorSchedule', doctorScheduleSchema);
