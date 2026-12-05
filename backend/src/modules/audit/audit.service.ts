import type { ClientSession, Types } from 'mongoose';
import { AppointmentAuditModel, type AuditAction } from './audit.model.js';

export async function recordAppointmentAudit(params: {
  appointmentId: Types.ObjectId | string;
  appointmentUid: string;
  action: AuditAction;
  actorId?: string | null;
  actorRole: 'PATIENT' | 'DOCTOR' | 'ADMIN' | 'SYSTEM';
  reason?: string | null;
  metadata?: Record<string, unknown>;
  session?: ClientSession | null;
}): Promise<void> {
  await AppointmentAuditModel.create(
    [
      {
        appointmentId: params.appointmentId,
        appointmentUid: params.appointmentUid,
        action: params.action,
        actorId: params.actorId ?? null,
        actorRole: params.actorRole,
        reason: params.reason ?? null,
        metadata: params.metadata ?? {},
      },
    ],
    params.session ? { session: params.session } : undefined,
  );
}
