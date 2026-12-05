import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { AppointmentAuditModel } from '../modules/audit/audit.model.js';
import { AppointmentModel } from '../modules/bookings/appointment.model.js';
import { ConsultationTypeModel } from '../modules/consultationTypes/consultationType.model.js';
import { DoctorModel } from '../modules/doctors/doctor.model.js';
import { ReviewModel } from '../modules/reviews/review.model.js';
import { DoctorScheduleModel } from '../modules/schedules/schedule.model.js';
import { SlotHoldModel } from '../modules/slots/slotHold.model.js';
import { UserModel } from '../modules/users/user.model.js';

let mongod: MongoMemoryServer | null = null;
const app = createApp();

let patient1Token = '';
let patient2Token = '';
let doctorToken = '';
let doctorId = '';
let consultationTypeId = '';
let nextMondayUtc = '';

function getNextMonday1500Utc(): string {
  const d = new Date(Date.now() + 7 * 86_400_000);
  while (d.getUTCDay() !== 1) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  d.setUTCHours(15, 0, 0, 0); // 10:00 EST / 11:00 EDT in America/New_York
  return d.toISOString();
}

beforeAll(async () => {
  const uri = process.env.TEST_MONGODB_URI;
  if (uri) {
    await mongoose.connect(uri);
  } else {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  }
  await Promise.all([
    AppointmentModel.syncIndexes(),
    SlotHoldModel.syncIndexes(),
    ReviewModel.syncIndexes(),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    UserModel.deleteMany({}),
    DoctorModel.deleteMany({}),
    DoctorScheduleModel.deleteMany({}),
    ConsultationTypeModel.deleteMany({}),
    AppointmentModel.deleteMany({}),
    SlotHoldModel.deleteMany({}),
    AppointmentAuditModel.deleteMany({}),
    ReviewModel.deleteMany({}),
  ]);

  nextMondayUtc = getNextMonday1500Utc();
  const hash = await bcrypt.hash('Password123!', 10);

  const doc = await DoctorModel.create({
    slug: 'dr-test-cardio',
    name: 'Dr. Test Cardiologist',
    email: 'doc@test.local',
    passwordHash: hash,
    speciality: 'Cardiology',
    degree: 'MD',
    experienceYears: 10,
    about: 'Experienced board-certified cardiologist.',
    clinicAddress: { line1: '100 Clinic Way', line2: '', city: 'New York' },
    acceptingBookings: true,
  });
  doctorId = doc._id.toString();

  await DoctorScheduleModel.create({
    doctorId: doc._id,
    timeZone: 'America/New_York',
    weeklyHours: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
      dayOfWeek,
      intervals: [{ startMinute: 8 * 60, endMinute: 17 * 60 }],
    })),
    dateOverrides: [],
  });

  const ct = await ConsultationTypeModel.create({
    doctorId: doc._id,
    title: 'Standard Visit',
    slug: 'standard-visit',
    durationMinutes: 30,
    slotIntervalMinutes: 30,
    price: 100,
    visitMode: 'IN_CLINIC',
    beforeBufferMinutes: 0,
    afterBufferMinutes: 10,
    minimumBookingNoticeMinutes: 60,
    minimumRescheduleNoticeMinutes: 120,
    bookingWindowDays: 60,
    allowPayAtClinic: true,
  });
  consultationTypeId = ct._id.toString();

  const p1 = await request(app).post('/api/v1/auth/register').send({
    name: 'Patient One',
    email: 'p1@test.local',
    password: 'Password123!',
    timeZone: 'America/New_York',
  });
  patient1Token = p1.body.data.accessToken;

  const p2 = await request(app).post('/api/v1/auth/register').send({
    name: 'Patient Two',
    email: 'p2@test.local',
    password: 'Password123!',
    timeZone: 'America/New_York',
  });
  patient2Token = p2.body.data.accessToken;

  const docLogin = await request(app).post('/api/v1/auth/login').send({
    email: 'doc@test.local',
    password: 'Password123!',
    role: 'DOCTOR',
  });
  doctorToken = docLogin.body.data.accessToken;
});

describe('Security, Concurrency & Scheduling Integration Tests', () => {
  it('prevents concurrent double-booking of the exact same doctor slot (atomic lock)', async () => {
    const payload = {
      doctorId,
      consultationTypeId,
      startUtc: nextMondayUtc,
      patientTimeZone: 'America/New_York',
      paymentChoice: 'PAY_AT_CLINIC',
    };

    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/bookings').set('Authorization', `Bearer ${patient1Token}`).send(payload),
      request(app).post('/api/v1/bookings').set('Authorization', `Bearer ${patient2Token}`).send(payload),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const count = await AppointmentModel.countDocuments({ doctorId, status: 'ACCEPTED' });
    expect(count).toBe(1);
  });

  it('blocks legacy unauthenticated seed endpoint and enforces RBAC on admin routes', async () => {
    const seedRes = await request(app).get('/api/admin/seed-dummy-data');
    expect(seedRes.status).toBe(404);

    const adminRes = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(adminRes.status).toBe(403);
  });

  it('rejects unsigned Stripe webhooks and blocks cross-user IDOR cancellation', async () => {
    const webhookRes = await request(app)
      .post('/api/v1/payments/stripe/webhook')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ type: 'checkout.session.completed' }));
    expect(webhookRes.status).toBe(400);

    const created = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({
        doctorId,
        consultationTypeId,
        startUtc: nextMondayUtc,
        patientTimeZone: 'America/New_York',
      });
    expect(created.status).toBe(201);
    const apptId = created.body.data._id;

    // Patient 2 attempts to cancel Patient 1's appointment
    const idorCancel = await request(app)
      .post(`/api/v1/bookings/${apptId}/cancel`)
      .set('Authorization', `Bearer ${patient2Token}`)
      .send({ reason: 'Unauthorized attempt' });
    expect(idorCancel.status).toBe(403);
  });

  it('supports transactional rescheduling with audit trail and frees cancelled slots', async () => {
    const created = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({
        doctorId,
        consultationTypeId,
        startUtc: nextMondayUtc,
        patientTimeZone: 'America/New_York',
      });
    const originalId = created.body.data._id;

    // Reschedule +2 hours later
    const laterStart = new Date(Date.parse(nextMondayUtc) + 2 * 60 * 60_000).toISOString();
    const rescheduled = await request(app)
      .post(`/api/v1/bookings/${originalId}/reschedule`)
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({ newStartUtc: laterStart, reason: 'Work conflict' });

    expect(rescheduled.status).toBe(201);
    expect(rescheduled.body.data.fromRescheduleId).toBe(originalId);

    // Original slot is now free for Patient 2 to book!
    const rebookOriginal = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${patient2Token}`)
      .send({
        doctorId,
        consultationTypeId,
        startUtc: nextMondayUtc,
        patientTimeZone: 'America/New_York',
      });
    expect(rebookOriginal.status).toBe(201);

    const audits = await AppointmentAuditModel.find({ appointmentId: originalId }).lean();
    expect(audits.map((a) => a.action)).toContain('RESCHEDULED');
  });

  it('allows verified reviews strictly after COMPLETED status and updates doctor rating', async () => {
    const created = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({
        doctorId,
        consultationTypeId,
        startUtc: nextMondayUtc,
        patientTimeZone: 'America/New_York',
      });
    const apptId = created.body.data._id;

    // Review before completion -> 400
    const earlyReview = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({ appointmentId: apptId, rating: 5, comment: 'Too early to review.' });
    expect(earlyReview.status).toBe(400);

    // Doctor marks completed
    const completeRes = await request(app)
      .post(`/api/v1/bookings/doctor/${apptId}/status`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ status: 'COMPLETED' });
    expect(completeRes.status).toBe(200);

    // Patient submits verified review
    const reviewRes = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({ appointmentId: apptId, rating: 5, comment: 'Clear diagnosis and punctual consultation.' });
    expect(reviewRes.status).toBe(201);

    const updatedDoc = await DoctorModel.findById(doctorId).lean();
    expect(updatedDoc?.ratingAvg).toBe(5);
    expect(updatedDoc?.ratingCount).toBe(1);
  });
});
