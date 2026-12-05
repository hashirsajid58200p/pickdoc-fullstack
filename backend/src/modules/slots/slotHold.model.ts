import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export interface ISlotHold extends Document {
  doctorId: Types.ObjectId;
  consultationTypeId: Types.ObjectId;
  heldByUserId: Types.ObjectId;
  holdToken: string;
  startUtc: Date;
  endUtc: Date;
  bufferedStartUtc: Date;
  bufferedEndUtc: Date;
  expiresAt: Date;
  createdAt: Date;
}

const slotHoldSchema = new Schema<ISlotHold>(
  {
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    consultationTypeId: { type: Schema.Types.ObjectId, ref: 'ConsultationType', required: true },
    heldByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    holdToken: { type: String, required: true, unique: true },
    startUtc: { type: Date, required: true },
    endUtc: { type: Date, required: true },
    bufferedStartUtc: { type: Date, required: true },
    bufferedEndUtc: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// MongoDB TTL index: auto-expires holds once expiresAt is reached
slotHoldSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
slotHoldSchema.index({ doctorId: 1, bufferedStartUtc: 1, bufferedEndUtc: 1 });

export const SlotHoldModel: Model<ISlotHold> =
  (mongoose.models.SlotHold as Model<ISlotHold>) ||
  mongoose.model<ISlotHold>('SlotHold', slotHoldSchema);
