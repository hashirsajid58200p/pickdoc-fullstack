import crypto from 'node:crypto';
import { Router } from 'express';
import { realtimeBus } from '../../shared/events/realtimeBus.js';
import { requireAuth } from '../../shared/middleware/auth.js';

export const eventRouter = Router();

/**
 * Authenticated Server-Sent Events (SSE) stream for live appointment,
 * prescription, and clinical status updates across Patient, Doctor, and Admin portals.
 */
eventRouter.get('/stream', requireAuth, (req, res) => {
  const auth = req.auth!;

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const clientId = realtimeBus.register(auth.id, auth.role, res);

  const handshake = {
    id: crypto.randomUUID(),
    type: 'CONNECTED',
    title: 'Live updates connected',
    message: 'Real-time clinical notifications active.',
    createdAt: new Date().toISOString(),
    meta: { role: auth.role },
  };
  res.write(`id: ${handshake.id}\n`);
  res.write(`event: clinical\n`);
  res.write(`data: ${JSON.stringify(handshake)}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
      realtimeBus.unregister(clientId);
    }
  }, 25_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    realtimeBus.unregister(clientId);
  });
});
