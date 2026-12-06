import crypto from 'node:crypto';
import type { Response } from 'express';

export type RealtimeRole = 'PATIENT' | 'DOCTOR' | 'ADMIN';

export type ClinicalEventType =
  | 'CONNECTED'
  | 'BOOKING_CREATED'
  | 'BOOKING_STATUS_UPDATED'
  | 'BOOKING_RESCHEDULED'
  | 'BOOKING_CANCELLED'
  | 'PRESCRIPTION_ISSUED'
  | 'RECORD_UPLOADED';

export interface ClinicalRealtimeEvent {
  id: string;
  type: ClinicalEventType;
  title: string;
  message: string;
  createdAt: string;
  meta?: Record<string, string | number | boolean | null>;
}

interface SseClient {
  id: string;
  userId: string;
  role: RealtimeRole;
  res: Response;
}

class ClinicalRealtimeBus {
  private clients = new Map<string, SseClient>();

  register(userId: string, role: RealtimeRole, res: Response): string {
    const id = crypto.randomUUID();
    this.clients.set(id, { id, userId, role, res });
    return id;
  }

  unregister(clientId: string): void {
    this.clients.delete(clientId);
  }

  get activeConnectionCount(): number {
    return this.clients.size;
  }

  private writeSse(client: SseClient, event: ClinicalRealtimeEvent): void {
    try {
      client.res.write(`id: ${event.id}\n`);
      client.res.write(`event: clinical\n`);
      client.res.write(`data: ${JSON.stringify(event)}\n\n`);
    } catch {
      this.clients.delete(client.id);
    }
  }

  emitToTargets(
    targets: { userIds?: string[]; includeAdmins?: boolean },
    payload: Omit<ClinicalRealtimeEvent, 'id' | 'createdAt'>,
  ): void {
    const userIdSet = new Set(targets.userIds ?? []);
    const event: ClinicalRealtimeEvent = {
      ...payload,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };

    for (const client of this.clients.values()) {
      const matchesUser = userIdSet.has(client.userId);
      const matchesAdmin = Boolean(targets.includeAdmins && client.role === 'ADMIN');
      if (matchesUser || matchesAdmin) {
        this.writeSse(client, event);
      }
    }
  }
}

export const realtimeBus = new ClinicalRealtimeBus();
