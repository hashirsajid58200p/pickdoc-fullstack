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
import { PrescriptionModel } from '../modules/prescriptions/prescription.model.js';
import { MedicalRecordBlobModel, MedicalRecordModel } from '../modules/records/record.model.js';
import { DoctorScheduleModel } from '../modules/schedules/schedule.model.js';
import { UserModel } from '../modules/users/user.model.js';

let mongod: MongoMemoryServer | null = null;
const app = createApp();

let patient1Token = '';
let patient1Id = '';
let patient2Token = '';
let doctor1Token = '';
let doctor1Id = '';
let doctor2Token = '';
let inClinicTypeId = '';
let onlineTypeId = '';
let monday1500Utc = '';
let monday1600Utc = '';

const MINIMAL_VALID_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Count 0 >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
  'ascii',
);

function getFutureMondayUtc(hourUtc: number): string {
  const d = new Date(Date.now() + 8 * 86_400_000);
  while (d.getUTCDay() !== 1) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  d.setUTCHours(hourUtc, 0, 0, 0);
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
    PrescriptionModel.syncIndexes(),
    MedicalRecordBlobModel.syncIndexes(),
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
    AppointmentAuditModel.deleteMany({}),
    PrescriptionModel.deleteMany({}),
    MedicalRecordModel.deleteMany({}),
    MedicalRecordBlobModel.deleteMany({}),
  ]);

  monday1500Utc = getFutureMondayUtc(15);
  monday1600Utc = getFutureMondayUtc(16);
  const hash = await bcrypt.hash('Password123!', 10);

  const [doc1] = await DoctorModel.insertMany([
    {
      slug: 'dr-stage4-cardio',
      name: 'Dr. Stage Four Cardio',
      email: 'doc1-s4@test.local',
      passwordHash: hash,
      speciality: 'Cardiology',
      degree: 'MD, FACC',
      experienceYears: 12,
      about: 'Board-certified cardiologist specializing in ambulatory blood pressure management.',
      clinicAddress: { line1: '400 Care Center', line2: 'Suite 200', city: 'New York' },
      acceptingBookings: true,
    },
    {
      slug: 'dr-stage4-derm',
      name: 'Dr. Stage Four Derm',
      email: 'doc2-s4@test.local',
      passwordHash: hash,
      speciality: 'Dermatology',
      degree: 'MD',
      experienceYears: 8,
      about: 'Clinical dermatologist covering outpatient skin diagnostics.',
      clinicAddress: { line1: '500 Skin Center', line2: '', city: 'Boston' },
      acceptingBookings: true,
    },
  ]);
  doctor1Id = doc1._id.toString();

  await DoctorScheduleModel.create({
    doctorId: doc1._id,
    timeZone: 'America/New_York',
    weeklyHours: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
      dayOfWeek,
      intervals: [{ startMinute: 8 * 60, endMinute: 17 * 60 }],
    })),
    dateOverrides: [],
  });

  const [inClinic, online] = await ConsultationTypeModel.insertMany([
    {
      doctorId: doc1._id,
      title: 'Standard Cardiology Visit',
      slug: 'standard-cardiology',
      durationMinutes: 30,
      slotIntervalMinutes: 30,
      price: 120,
      visitMode: 'IN_CLINIC',
      beforeBufferMinutes: 0,
      afterBufferMinutes: 5,
      minimumBookingNoticeMinutes: 60,
      minimumRescheduleNoticeMinutes: 120,
      bookingWindowDays: 60,
      allowPayAtClinic: true,
    },
    {
      doctorId: doc1._id,
      title: 'Online Telehealth Follow-up',
      slug: 'online-followup',
      durationMinutes: 15,
      slotIntervalMinutes: 15,
      price: 75,
      visitMode: 'ONLINE',
      beforeBufferMinutes: 0,
      afterBufferMinutes: 5,
      minimumBookingNoticeMinutes: 60,
      minimumRescheduleNoticeMinutes: 120,
      bookingWindowDays: 60,
      allowPayAtClinic: true,
    },
  ]);
  inClinicTypeId = inClinic._id.toString();
  onlineTypeId = online._id.toString();

  const p1 = await request(app).post('/api/v1/auth/register').send({
    name: 'Patient Alpha',
    email: 'alpha-s4@test.local',
    password: 'Password123!',
    timeZone: 'America/New_York',
  });
  patient1Token = p1.body.data.accessToken;
  patient1Id = p1.body.data.user.id;

  const p2 = await request(app).post('/api/v1/auth/register').send({
    name: 'Patient Beta',
    email: 'beta-s4@test.local',
    password: 'Password123!',
    timeZone: 'America/New_York',
  });
  patient2Token = p2.body.data.accessToken;

  const d1 = await request(app).post('/api/v1/auth/login').send({
    email: 'doc1-s4@test.local',
    password: 'Password123!',
    role: 'DOCTOR',
  });
  doctor1Token = d1.body.data.accessToken;

  const d2 = await request(app).post('/api/v1/auth/login').send({
    email: 'doc2-s4@test.local',
    password: 'Password123!',
    role: 'DOCTOR',
  });
  doctor2Token = d2.body.data.accessToken;
});

describe('Stage 4 Clinical Extensions Integration Tests', () => {
  it('issues digital prescriptions, prevents duplicates, writes audit log, and streams A4 PDF with IDOR protection', async () => {
    const bookRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({
        doctorId: doctor1Id,
        consultationTypeId: inClinicTypeId,
        startUtc: monday1500Utc,
        patientTimeZone: 'America/New_York',
        paymentChoice: 'PAY_AT_CLINIC',
      });
    expect(bookRes.status).toBe(201);
    const appointmentId = bookRes.body.data._id;

    // Patient cannot issue Rx
    const patientAttempt = await request(app)
      .post('/api/v1/prescriptions')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({
        appointmentId,
        diagnosis: 'Unauthorized test',
        medications: [{ name: 'Drug', dosage: '5mg', frequency: 'OD', duration: '7d' }],
      });
    expect(patientAttempt.status).toBe(403);

    // Treating doctor issues Rx
    const rxRes = await request(app)
      .post('/api/v1/prescriptions')
      .set('Authorization', `Bearer ${doctor1Token}`)
      .send({
        appointmentId,
        diagnosis: 'Stage 1 Essential Hypertension',
        clinicalNotes: 'Home BP log reviewed.',
        medications: [
          {
            name: 'Amlodipine',
            dosage: '5 mg',
            frequency: 'Once daily',
            duration: '30 days',
            instructions: 'After breakfast',
          },
        ],
        advice: 'Low sodium diet.',
      });
    expect(rxRes.status).toBe(201);
    const rxId = rxRes.body.data._id;
    expect(rxRes.body.data.rxCode).toMatch(/^RX-[A-F0-9]{6}$/);

    // Duplicate Rx rejected with 409
    const dupRes = await request(app)
      .post('/api/v1/prescriptions')
      .set('Authorization', `Bearer ${doctor1Token}`)
      .send({
        appointmentId,
        diagnosis: 'Duplicate',
        medications: [{ name: 'Aspirin', dosage: '75 mg', frequency: 'OD', duration: '30d' }],
      });
    expect(dupRes.status).toBe(409);

    // Audit recorded PRESCRIPTION_ISSUED
    const audits = await AppointmentAuditModel.find({
      appointmentId,
      action: 'PRESCRIPTION_ISSUED',
    }).lean();
    expect(audits).toHaveLength(1);

    // Patient owner downloads real %PDF- buffer
    const pdfRes = await request(app)
      .get(`/api/v1/prescriptions/${rxId}/pdf`)
      .set('Authorization', `Bearer ${patient1Token}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(Buffer.isBuffer(pdfRes.body)).toBe(true);
    expect((pdfRes.body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Unrelated patient2 blocked from downloading PDF (403)
    const idorPdfRes = await request(app)
      .get(`/api/v1/prescriptions/${rxId}/pdf`)
      .set('Authorization', `Bearer ${patient2Token}`);
    expect(idorPdfRes.status).toBe(403);

    // Public PHI-redacted prescription verification endpoint
    const rxCode = rxRes.body.data.rxCode as string;
    const verifyRes = await request(app).get(`/api/v1/prescriptions/verify/${rxCode}`);
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.valid).toBe(true);
    expect(verifyRes.body.data.rxCode).toBe(rxCode);
    expect(verifyRes.body.data.phiRedacted).toBe(true);
    expect(verifyRes.body.data.doctor.name).toBe('Dr. Stage Four Cardio');
    expect(verifyRes.body.data.patientSnapshot).toBeUndefined();
    expect(verifyRes.body.data.diagnosis).toBeUndefined();

    const invalidVerifyRes = await request(app).get('/api/v1/prescriptions/verify/RX-NOPE99');
    expect(invalidVerifyRes.status).toBe(404);
  });

  it('stores auth-gated medical records, validates magic bytes, enforces treating-doctor access, and deletes cleanly', async () => {
    // Establish treating relationship between doctor1 and patient1
    const bookRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({
        doctorId: doctor1Id,
        consultationTypeId: inClinicTypeId,
        startUtc: monday1500Utc,
        patientTimeZone: 'America/New_York',
        paymentChoice: 'PAY_AT_CLINIC',
      });
    expect(bookRes.status).toBe(201);
    const appointmentId = bookRes.body.data._id;

    // Reject spoofed magic bytes
    const spoofRes = await request(app)
      .post('/api/v1/records')
      .set('Authorization', `Bearer ${patient1Token}`)
      .field('title', 'Spoofed Lab Report')
      .field('category', 'LAB_REPORT')
      .attach('file', Buffer.from('not-actually-a-pdf-file-payload'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    expect(spoofRes.status).toBe(400);

    // Upload real PDF linked to appointment
    const uploadRes = await request(app)
      .post('/api/v1/records')
      .set('Authorization', `Bearer ${patient1Token}`)
      .field('title', 'Fasting Lipid Panel')
      .field('category', 'LAB_REPORT')
      .field('appointmentId', appointmentId)
      .attach('file', MINIMAL_VALID_PDF, {
        filename: 'lipid-panel.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadRes.status).toBe(201);
    const recordId = uploadRes.body.data._id;

    // Treating doctor1 can list and download file
    const docListRes = await request(app)
      .get(`/api/v1/records/patient/${patient1Id}`)
      .set('Authorization', `Bearer ${doctor1Token}`);
    expect(docListRes.status).toBe(200);
    expect(docListRes.body.data).toHaveLength(1);

    const docFileRes = await request(app)
      .get(`/api/v1/records/${recordId}/file`)
      .set('Authorization', `Bearer ${doctor1Token}`);
    expect(docFileRes.status).toBe(200);
    expect((docFileRes.body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Unrelated doctor2 & unrelated patient2 get 403 IDOR block
    const unauthDocRes = await request(app)
      .get(`/api/v1/records/patient/${patient1Id}`)
      .set('Authorization', `Bearer ${doctor2Token}`);
    expect(unauthDocRes.status).toBe(403);

    const unauthFileRes = await request(app)
      .get(`/api/v1/records/${recordId}/file`)
      .set('Authorization', `Bearer ${patient2Token}`);
    expect(unauthFileRes.status).toBe(403);

    // Owner deletes record and stored blob
    const delRes = await request(app)
      .delete(`/api/v1/records/${recordId}`)
      .set('Authorization', `Bearer ${patient1Token}`);
    expect(delRes.status).toBe(200);

    const afterDelRes = await request(app)
      .get(`/api/v1/records/${recordId}/file`)
      .set('Authorization', `Bearer ${patient1Token}`);
    expect(afterDelRes.status).toBe(404);
  });

  it('provides .ics calendar downloads and gated Telehealth rooms strictly for ONLINE visits', async () => {
    const [onlineRes, clinicRes] = await Promise.all([
      request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${patient1Token}`)
        .send({
          doctorId: doctor1Id,
          consultationTypeId: onlineTypeId,
          startUtc: monday1500Utc,
          patientTimeZone: 'America/New_York',
          paymentChoice: 'PAY_AT_CLINIC',
        }),
      request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${patient1Token}`)
        .send({
          doctorId: doctor1Id,
          consultationTypeId: inClinicTypeId,
          startUtc: monday1600Utc,
          patientTimeZone: 'America/New_York',
          paymentChoice: 'PAY_AT_CLINIC',
        }),
    ]);

    expect(onlineRes.status).toBe(201);
    expect(clinicRes.status).toBe(201);

    const onlineId = onlineRes.body.data._id;
    const clinicId = clinicRes.body.data._id;

    // .ics download authorized for participant, blocked for unrelated user
    const icsRes = await request(app)
      .get(`/api/v1/bookings/${onlineId}/ics`)
      .set('Authorization', `Bearer ${patient1Token}`);
    expect(icsRes.status).toBe(200);
    expect(icsRes.headers['content-type']).toContain('text/calendar');
    expect(icsRes.text).toContain('BEGIN:VCALENDAR');
    expect(icsRes.text).toContain(onlineRes.body.data.uid);

    const idorIcsRes = await request(app)
      .get(`/api/v1/bookings/${onlineId}/ics`)
      .set('Authorization', `Bearer ${patient2Token}`);
    expect(idorIcsRes.status).toBe(403);

    // Online room authorized for patient & doctor, blocked for patient2, rejected for IN_CLINIC
    const roomPatientRes = await request(app)
      .get(`/api/v1/bookings/${onlineId}/room`)
      .set('Authorization', `Bearer ${patient1Token}`);
    expect(roomPatientRes.status).toBe(200);
    expect(roomPatientRes.body.data.room.provider).toBe('JITSI');
    expect(roomPatientRes.body.data.room.joinUrl).toContain('pickdoc-');

    const roomDoctorRes = await request(app)
      .get(`/api/v1/bookings/${onlineId}/room`)
      .set('Authorization', `Bearer ${doctor1Token}`);
    expect(roomDoctorRes.status).toBe(200);
    expect(roomDoctorRes.body.data.participant.role).toBe('DOCTOR');

    const roomIdorRes = await request(app)
      .get(`/api/v1/bookings/${onlineId}/room`)
      .set('Authorization', `Bearer ${patient2Token}`);
    expect(roomIdorRes.status).toBe(403);

    const roomInClinicRes = await request(app)
      .get(`/api/v1/bookings/${clinicId}/room`)
      .set('Authorization', `Bearer ${patient1Token}`);
    expect(roomInClinicRes.status).toBe(400);
  });

  it('requires authentication on the real-time SSE event stream endpoint', async () => {
    const unauthRes = await request(app).get('/api/v1/events/stream');
    expect(unauthRes.status).toBe(401);
  });
});
