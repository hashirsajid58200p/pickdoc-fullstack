import bcrypt from 'bcryptjs';
import PDFDocument from 'pdfkit';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { AppointmentAuditModel } from '../modules/audit/audit.model.js';
import { AppointmentModel } from '../modules/bookings/appointment.model.js';
import { ConsultationTypeModel } from '../modules/consultationTypes/consultationType.model.js';
import { DoctorModel } from '../modules/doctors/doctor.model.js';
import { DoctorOutOfOfficeModel } from '../modules/ooo/ooo.model.js';
import { PaymentModel } from '../modules/payments/payment.model.js';
import { PrescriptionModel } from '../modules/prescriptions/prescription.model.js';
import {
  MedicalRecordBlobModel,
  MedicalRecordModel,
} from '../modules/records/record.model.js';
import { ReviewModel } from '../modules/reviews/review.model.js';
import { DoctorScheduleModel } from '../modules/schedules/schedule.model.js';
import { SlotHoldModel } from '../modules/slots/slotHold.model.js';
import { UserModel } from '../modules/users/user.model.js';

if (env.NODE_ENV === 'production') {
  console.error('Refusing to run CLI seed script in production environment.');
  process.exit(1);
}

const DOCTORS_SEED = [
  {
    slug: 'dr-nadia-farooq',
    name: 'Dr. Nadia Farooq',
    email: 'nadia.farooq@clinic.local',
    speciality: 'Cardiology',
    degree: 'MD, FACC — Preventive Cardiology',
    experienceYears: 14,
    about:
      'Board-certified cardiologist focused on hypertension, arrhythmia diagnostics, and preventive cardiovascular care with evidence-based lifestyle protocols.',
    languages: ['English', 'Urdu'],
    clinicAddress: { line1: '420 Lexington Medical Plaza, Suite 610', line2: 'Midtown East', city: 'New York' },
    timeZone: 'America/New_York',
    imageSlotId: 'doctor-portrait-01',
    baseFee: 120,
  },
  {
    slug: 'dr-daniel-cho',
    name: 'Dr. Daniel Cho',
    email: 'daniel.cho@clinic.local',
    speciality: 'General Medicine',
    degree: 'MD — Internal Medicine',
    experienceYears: 11,
    about:
      'Primary care internist specializing in complex chronic disease management, annual preventive physicals, and coordinated specialist referrals.',
    languages: ['English', 'Korean'],
    clinicAddress: { line1: '185 Beacon Clinical Center, Floor 3', line2: 'Back Bay', city: 'Boston' },
    timeZone: 'America/New_York',
    imageSlotId: 'doctor-portrait-02',
    baseFee: 85,
  },
  {
    slug: 'dr-claire-bennett',
    name: 'Dr. Claire Bennett',
    email: 'claire.bennett@clinic.local',
    speciality: 'Dermatology',
    degree: 'MBBS, FRCP — Clinical Dermatology',
    experienceYears: 9,
    about:
      'Consultant dermatologist treating eczema, acne, autoimmune skin disorders, and full-body dermoscopic mole screening.',
    languages: ['English', 'French'],
    clinicAddress: { line1: '72 Harley Medical House', line2: 'Marylebone', city: 'London' },
    timeZone: 'Europe/London',
    imageSlotId: 'doctor-portrait-03',
    baseFee: 105,
  },
  {
    slug: 'dr-omar-qureshi',
    name: 'Dr. Omar Qureshi',
    email: 'omar.qureshi@clinic.local',
    speciality: 'Neurology',
    degree: 'MD, PhD — Clinical Neurology',
    experienceYears: 16,
    about:
      'Specialist in migraine disorders, peripheral neuropathy, sleep medicine, and stroke rehabilitation follow-ups.',
    languages: ['English', 'Urdu', 'Arabic'],
    clinicAddress: { line1: 'Clifton Outpatient Pavilion, Suite 204', line2: 'Block 4', city: 'Karachi' },
    timeZone: 'Asia/Karachi',
    imageSlotId: 'doctor-portrait-04',
    baseFee: 115,
  },
  {
    slug: 'dr-hannah-lindqvist',
    name: 'Dr. Hannah Lindqvist',
    email: 'hannah.lindqvist@clinic.local',
    speciality: 'Pediatrics',
    degree: 'MD, FAAP — General Pediatrics',
    experienceYears: 12,
    about:
      'Pediatrician providing newborn wellness checks, immunization schedules, adolescent care, and acute childhood illness assessments.',
    languages: ['English', 'Swedish'],
    clinicAddress: { line1: '910 Cedar Grove Health Annex', line2: 'Suite 120', city: 'Chicago' },
    timeZone: 'America/Chicago',
    imageSlotId: 'doctor-portrait-05',
    baseFee: 90,
  },
  {
    slug: 'dr-rajesh-patel',
    name: 'Dr. Rajesh Patel',
    email: 'rajesh.patel@clinic.local',
    speciality: 'Orthopedics',
    degree: 'MD, FAAOS — Sports & Spine Orthopedics',
    experienceYears: 15,
    about:
      'Non-surgical and post-operative orthopedic consultation covering knee ligament injuries, rotator cuff rehabilitation, and spinal biomechanics.',
    languages: ['English', 'Hindi'],
    clinicAddress: { line1: '500 Bayshore Spine & Joint Clinic', line2: 'Building B', city: 'San Francisco' },
    timeZone: 'America/Los_Angeles',
    imageSlotId: 'doctor-portrait-06',
    baseFee: 135,
  },
  {
    slug: 'dr-sofia-alvarez',
    name: 'Dr. Sofia Alvarez',
    email: 'sofia.alvarez@clinic.local',
    speciality: 'Gynecology',
    degree: 'MD, FACOG — Obstetrics & Gynecology',
    experienceYears: 10,
    about:
      'Women’s health specialist focused on prenatal counseling, PCOS endocrine management, and preventive gynecologic screenings.',
    languages: ['English', 'Spanish'],
    clinicAddress: { line1: '310 Coral Gables Medical Suites', line2: 'Suite 402', city: 'Miami' },
    timeZone: 'America/New_York',
    imageSlotId: 'doctor-portrait-07',
    baseFee: 110,
  },
  {
    slug: 'dr-marcus-reed',
    name: 'Dr. Marcus Reed',
    email: 'marcus.reed@clinic.local',
    speciality: 'Gastroenterology',
    degree: 'MD — Digestive & Liver Health',
    experienceYears: 13,
    about:
      'Gastroenterologist managing IBS, celiac disease, acid reflux, liver panels, and preventive endoscopic screening consultations.',
    languages: ['English'],
    clinicAddress: { line1: '240 Pine Street Digestive Center', line2: 'Suite 505', city: 'Seattle' },
    timeZone: 'America/Los_Angeles',
    imageSlotId: 'doctor-portrait-08',
    baseFee: 125,
  },
  {
    slug: 'dr-amara-okafor',
    name: 'Dr. Amara Okafor',
    email: 'amara.okafor@clinic.local',
    speciality: 'Neurology',
    degree: 'MBBS, FRCP — Senior Clinical Neurologist',
    experienceYears: 19,
    about:
      'Senior consultant neurologist focusing on complex headache management, memory clinics, movement disorders, and comprehensive neurological diagnostics.',
    languages: ['English', 'Yoruba'],
    clinicAddress: { line1: '104 Wimpole Specialist House', line2: 'Marylebone', city: 'London' },
    timeZone: 'Europe/London',
    imageSlotId: 'doctor-portrait-09',
    baseFee: 140,
  },
  {
    slug: 'dr-arthur-whitaker',
    name: 'Dr. Arthur Whitaker',
    email: 'arthur.whitaker@clinic.local',
    speciality: 'Cardiology',
    degree: 'MD, FACC — Chief Clinical Cardiologist',
    experienceYears: 24,
    about:
      'Veteran clinical cardiologist specializing in preventive heart care, complex lipid management, valve evaluations, and second-opinion cardiovascular reviews.',
    languages: ['English'],
    clinicAddress: { line1: '275 Commonwealth Heart Pavilion', line2: 'Floor 4', city: 'Boston' },
    timeZone: 'America/New_York',
    imageSlotId: 'doctor-portrait-10',
    baseFee: 150,
  },
];

async function createSampleLabPdfBuffer(): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.rect(0, 0, doc.page.width, 64).fill('#0B1F44');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(16).text('Pickdoc Diagnostic Lab Report', 48, 22);

    doc
      .fillColor('#0A1931')
      .font('Helvetica-Bold')
      .fontSize(12)
      .text('7-Day Ambulatory Blood Pressure & Fasting Lipid Panel', 48, 92);
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(10)
      .text('Patient: Ayesha Siddiqui  ·  Ordering Physician: Dr. Nadia Farooq', 48, 114);

    doc.moveDown(1.5);
    doc.fillColor('#0A1931').font('Helvetica').fontSize(10);
    doc.text('Mean Daytime BP: 131 / 82 mmHg (7-day home cuff log)');
    doc.text('Mean Nighttime BP: 118 / 74 mmHg (normal nocturnal dipping)');
    doc.text('Total Cholesterol: 194 mg/dL  |  LDL: 118 mg/dL  |  HDL: 54 mg/dL');
    doc.text('Triglycerides: 110 mg/dL  |  Resting Heart Rate: 68 bpm');

    doc.end();
  });
}

async function runSeed(): Promise<void> {
  await connectDB();

  await Promise.all([
    UserModel.deleteMany({}),
    DoctorModel.deleteMany({}),
    DoctorScheduleModel.deleteMany({}),
    ConsultationTypeModel.deleteMany({}),
    DoctorOutOfOfficeModel.deleteMany({}),
    SlotHoldModel.deleteMany({}),
    AppointmentModel.deleteMany({}),
    PaymentModel.deleteMany({}),
    AppointmentAuditModel.deleteMany({}),
    ReviewModel.deleteMany({}),
    PrescriptionModel.deleteMany({}),
    MedicalRecordModel.deleteMany({}),
    MedicalRecordBlobModel.deleteMany({}),
  ]);

  const adminPass = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  const demoPass = await bcrypt.hash('DemoPass123!', 12);

  await UserModel.create({
    name: 'Practice Operations Admin',
    email: env.ADMIN_EMAIL,
    passwordHash: adminPass,
    role: 'ADMIN',
    phone: '+1 (555) 010-0001',
    timeZone: 'America/New_York',
  });

  const [patient1, patient2] = await UserModel.insertMany([
    {
      name: 'Ayesha Siddiqui',
      email: 'patient@clinic.local',
      passwordHash: demoPass,
      role: 'PATIENT',
      phone: '+92 300 5550192',
      gender: 'Female',
      dob: '1996-05-14',
      address: { line1: '44 Clifton Road', line2: 'Apt 8B', city: 'Karachi', country: 'Pakistan' },
      timeZone: 'Asia/Karachi',
    },
    {
      name: 'David Morales',
      email: 'david.morales@clinic.local',
      passwordHash: demoPass,
      role: 'PATIENT',
      phone: '+1 (555) 014-8821',
      gender: 'Male',
      dob: '1989-11-03',
      address: { line1: '812 Mercer St', line2: '', city: 'New York', country: 'United States' },
      timeZone: 'America/New_York',
    },
  ]);

  const createdDoctors = [];
  const typesByDocId = new Map<string, Array<{ _id: unknown; title: string; durationMinutes: number; price: number; visitMode: 'IN_CLINIC' | 'ONLINE' }>>();

  for (const item of DOCTORS_SEED) {
    const doc = await DoctorModel.create({
      slug: item.slug,
      name: item.name,
      email: item.email,
      passwordHash: demoPass,
      speciality: item.speciality,
      degree: item.degree,
      experienceYears: item.experienceYears,
      about: item.about,
      languages: item.languages,
      clinicAddress: item.clinicAddress,
      imageSlotId: item.imageSlotId,
      acceptingBookings: true,
      ratingAvg: 4.8,
      ratingCount: 0,
    });
    createdDoctors.push(doc);

    await DoctorScheduleModel.create({
      doctorId: doc._id,
      timeZone: item.timeZone,
      weeklyHours: [1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
        dayOfWeek,
        intervals:
          dayOfWeek === 6
            ? [{ startMinute: 10 * 60, endMinute: 14 * 60 }]
            : [
                { startMinute: 9 * 60, endMinute: 12 * 60 + 30 },
                { startMinute: 13 * 60 + 30, endMinute: 17 * 60 + 30 },
              ],
      })),
      dateOverrides: [],
    });

    const types = await ConsultationTypeModel.insertMany([
      {
        doctorId: doc._id,
        title: 'Standard Consultation',
        slug: 'standard-consultation',
        description: 'In-depth evaluation, diagnostic discussion, and structured treatment plan.',
        durationMinutes: 30,
        slotIntervalMinutes: 30,
        price: item.baseFee,
        visitMode: 'IN_CLINIC',
        beforeBufferMinutes: 0,
        afterBufferMinutes: 10,
        minimumBookingNoticeMinutes: 60,
        minimumRescheduleNoticeMinutes: 120,
        bookingWindowDays: 45,
        allowPayAtClinic: true,
      },
      {
        doctorId: doc._id,
        title: 'Online Follow-up',
        slug: 'online-followup',
        description: 'Focused remote review of lab results, medication adjustments, and progress.',
        durationMinutes: 15,
        slotIntervalMinutes: 15,
        price: Math.round(item.baseFee * 0.6),
        visitMode: 'ONLINE',
        beforeBufferMinutes: 0,
        afterBufferMinutes: 5,
        minimumBookingNoticeMinutes: 60,
        minimumRescheduleNoticeMinutes: 120,
        bookingWindowDays: 45,
        allowPayAtClinic: true,
      },
      {
        doctorId: doc._id,
        title: 'Comprehensive Review',
        slug: 'comprehensive-review',
        description: 'Extended 45-minute multi-system workup and longitudinal care review.',
        durationMinutes: 45,
        slotIntervalMinutes: 30,
        price: Math.round(item.baseFee * 1.4),
        visitMode: 'IN_CLINIC',
        beforeBufferMinutes: 5,
        afterBufferMinutes: 10,
        minimumBookingNoticeMinutes: 120,
        minimumRescheduleNoticeMinutes: 240,
        bookingWindowDays: 60,
        allowPayAtClinic: true,
      },
    ]);

    typesByDocId.set(doc._id.toString(), types);
  }

  // Add 1 realistic upcoming Out-of-Office block with covering colleague (Dr. Nadia -> covered by Dr. Daniel)
  const oooStart = new Date(Date.now() + 12 * 86_400_000);
  oooStart.setUTCHours(0, 0, 0, 0);
  const oooEnd = new Date(Date.now() + 15 * 86_400_000);
  oooEnd.setUTCHours(23, 59, 0, 0);
  await DoctorOutOfOfficeModel.create({
    doctorId: createdDoctors[0]._id,
    startUtc: oooStart,
    endUtc: oooEnd,
    reason: 'CONFERENCE',
    publicNote: 'Attending ACC Annual Cardiology Symposium. Dr. Daniel Cho is covering urgent consultations.',
    coverDoctorId: createdDoctors[1]._id,
  });

  // Seed realistic past COMPLETED appointments + verified reviews + upcoming ACCEPTED visits
  const now = Date.now();
  const sampleReviews = [
    'Thorough diagnostic workup and clear explanation of blood pressure targets. Zero rush during the appointment.',
    'Punctual start, structured follow-up plan, and easy rescheduling when my lab panel was delayed.',
    'Clear breakdown of test results and practical next steps without unnecessary prescriptions.',
    'Calm bedside manner and very responsive to questions about side effects.',
  ];

  const completedAppointments = [];
  for (let i = 0; i < 4; i++) {
    const doc = createdDoctors[i];
    const type = typesByDocId.get(doc._id.toString())![0];
    const pastStart = new Date(now - (i + 2) * 86_400_000);
    pastStart.setUTCHours(14, 0, 0, 0);
    const pastEnd = new Date(pastStart.getTime() + type.durationMinutes * 60_000);
    const patient = i % 2 === 0 ? patient1 : patient2;

    const completedAppt = await AppointmentModel.create({
      uid: `APT-SEED0${i + 1}`,
      patientId: patient._id,
      doctorId: doc._id,
      consultationTypeId: type._id,
      startUtc: pastStart,
      endUtc: pastEnd,
      bufferedStartUtc: pastStart,
      bufferedEndUtc: new Date(pastEnd.getTime() + 10 * 60_000),
      patientTimeZone: patient.timeZone,
      doctorTimeZone: DOCTORS_SEED[i].timeZone,
      status: 'COMPLETED',
      visitMode: type.visitMode,
      amount: type.price,
      currency: 'USD',
      paymentStatus: 'PAID',
      patientNotes: 'Routine diagnostic review and preventive panel check.',
      doctorSnapshot: {
        name: doc.name,
        slug: doc.slug,
        speciality: doc.speciality,
        degree: doc.degree,
        imageSlotId: doc.imageSlotId,
        avatarUrl: doc.avatarUrl,
      },
      consultationSnapshot: {
        title: type.title,
        durationMinutes: type.durationMinutes,
        visitMode: type.visitMode,
      },
      patientSnapshot: {
        name: patient.name,
        email: patient.email,
        phone: patient.phone,
      },
    });

    await AppointmentAuditModel.insertMany([
      {
        appointmentId: completedAppt._id,
        appointmentUid: completedAppt.uid,
        action: 'CREATED',
        actorId: patient._id.toString(),
        actorRole: 'PATIENT',
      },
      {
        appointmentId: completedAppt._id,
        appointmentUid: completedAppt.uid,
        action: 'COMPLETED',
        actorId: doc._id.toString(),
        actorRole: 'DOCTOR',
      },
    ]);

    const rating = i === 1 ? 4 : 5;
    await ReviewModel.create({
      appointmentId: completedAppt._id,
      doctorId: doc._id,
      patientId: patient._id,
      patientName: patient.name,
      rating,
      comment: sampleReviews[i],
    });

    completedAppointments.push(completedAppt);

    await DoctorModel.findByIdAndUpdate(doc._id, {
      $set: { ratingAvg: rating, ratingCount: 1 },
    });
  }

  // Seed structured Digital Prescription (RX-SEED01) linked to APT-SEED01
  const firstCompleted = completedAppointments[0];
  const nadiaClinicAddress = [
    createdDoctors[0].clinicAddress.line1,
    createdDoctors[0].clinicAddress.line2,
    createdDoctors[0].clinicAddress.city,
  ]
    .filter(Boolean)
    .join(', ');

  await PrescriptionModel.create({
    rxCode: 'RX-SEED01',
    appointmentId: firstCompleted._id,
    appointmentUid: firstCompleted.uid,
    doctorId: createdDoctors[0]._id,
    patientId: patient1._id,
    diagnosis: 'Stage 1 Essential Hypertension — Controlled',
    clinicalNotes:
      '7-day home ambulatory average 131/82 mmHg. Tolerating current regimen well with no ankle edema or dizziness.',
    medications: [
      {
        name: 'Amlodipine',
        dosage: '5 mg',
        frequency: 'Once daily (morning)',
        duration: '90 days',
        instructions: 'Take after breakfast with water. Record morning BP 3x weekly.',
      },
      {
        name: 'Atorvastatin',
        dosage: '20 mg',
        frequency: 'Once daily (bedtime)',
        duration: '90 days',
        instructions: 'Take consistently in the evening for preventive lipid control.',
      },
    ],
    advice:
      'Maintain sodium intake below 2,000 mg/day, brisk 30-minute walks 5 days/week, and repeat fasting lipid panel prior to follow-up.',
    followUpDate: new Date(now + 45 * 86_400_000),
    doctorSnapshot: {
      name: createdDoctors[0].name,
      speciality: createdDoctors[0].speciality,
      degree: createdDoctors[0].degree,
      clinicAddress: nadiaClinicAddress,
    },
    patientSnapshot: {
      name: patient1.name,
      email: patient1.email,
      phone: patient1.phone,
      dob: patient1.dob,
      gender: patient1.gender,
    },
    issuedAt: new Date(now - 2 * 86_400_000),
  });

  await AppointmentAuditModel.create({
    appointmentId: firstCompleted._id,
    appointmentUid: firstCompleted.uid,
    action: 'PRESCRIPTION_ISSUED',
    actorId: createdDoctors[0]._id.toString(),
    actorRole: 'DOCTOR',
    metadata: { rxCode: 'RX-SEED01', medicationCount: 2 },
  });

  // Seed 1 sample PDF medical record for patient1 linked to APT-SEED01
  const samplePdfBuf = await createSampleLabPdfBuffer();
  const seededRecord = await MedicalRecordModel.create({
    patientId: patient1._id,
    appointmentId: firstCompleted._id,
    uploadedById: patient1._id,
    uploadedByRole: 'PATIENT',
    title: '7-Day Ambulatory BP & Lipid Panel',
    category: 'LAB_REPORT',
    notes: 'Home cuff log and fasting cholesterol panel uploaded before follow-up review.',
    originalFilename: '7-Day Ambulatory BP & Lipid Panel.pdf',
    mimeType: 'application/pdf',
    sizeBytes: samplePdfBuf.length,
    recordedAt: new Date(now - 3 * 86_400_000),
  });
  await MedicalRecordBlobModel.create({
    recordId: seededRecord._id,
    data: samplePdfBuf,
  });
  await AppointmentAuditModel.create({
    appointmentId: firstCompleted._id,
    appointmentUid: firstCompleted.uid,
    action: 'RECORD_ATTACHED',
    actorId: patient1._id.toString(),
    actorRole: 'PATIENT',
    metadata: { recordId: seededRecord._id.toString(), title: seededRecord.title },
  });

  // Upcoming confirmed visit for patient1 with Dr. Nadia
  const upcomingStart = new Date(now + 2 * 86_400_000);
  upcomingStart.setUTCHours(15, 0, 0, 0);
  const nadiaType = typesByDocId.get(createdDoctors[0]._id.toString())![0];
  const upcomingEnd = new Date(upcomingStart.getTime() + nadiaType.durationMinutes * 60_000);
  const upcomingAppt = await AppointmentModel.create({
    uid: 'APT-UP001',
    patientId: patient1._id,
    doctorId: createdDoctors[0]._id,
    consultationTypeId: nadiaType._id,
    startUtc: upcomingStart,
    endUtc: upcomingEnd,
    bufferedStartUtc: upcomingStart,
    bufferedEndUtc: new Date(upcomingEnd.getTime() + 10 * 60_000),
    patientTimeZone: patient1.timeZone,
    doctorTimeZone: DOCTORS_SEED[0].timeZone,
    status: 'ACCEPTED',
    visitMode: nadiaType.visitMode,
    amount: nadiaType.price,
    currency: 'USD',
    paymentStatus: 'PAY_AT_CLINIC',
    patientNotes: 'Follow-up on 7-day ambulatory blood pressure readings.',
    doctorSnapshot: {
      name: createdDoctors[0].name,
      slug: createdDoctors[0].slug,
      speciality: createdDoctors[0].speciality,
      degree: createdDoctors[0].degree,
      imageSlotId: createdDoctors[0].imageSlotId,
      avatarUrl: createdDoctors[0].avatarUrl,
    },
    consultationSnapshot: {
      title: nadiaType.title,
      durationMinutes: nadiaType.durationMinutes,
      visitMode: nadiaType.visitMode,
    },
    patientSnapshot: {
      name: patient1.name,
      email: patient1.email,
      phone: patient1.phone,
    },
  });

  await AppointmentAuditModel.create({
    appointmentId: upcomingAppt._id,
    appointmentUid: upcomingAppt.uid,
    action: 'CREATED',
    actorId: patient1._id.toString(),
    actorRole: 'PATIENT',
  });

  // Upcoming ONLINE Telehealth appointment (APT-VID01) for patient1 with Dr. Nadia
  const videoStart = new Date(now + 1 * 86_400_000);
  videoStart.setUTCHours(16, 0, 0, 0);
  const nadiaOnlineType = typesByDocId.get(createdDoctors[0]._id.toString())![1];
  const videoEnd = new Date(videoStart.getTime() + nadiaOnlineType.durationMinutes * 60_000);
  const videoRoomName = 'pickdoc-apt-vid01-cardio-followup';
  const videoAppt = await AppointmentModel.create({
    uid: 'APT-VID01',
    patientId: patient1._id,
    doctorId: createdDoctors[0]._id,
    consultationTypeId: nadiaOnlineType._id,
    startUtc: videoStart,
    endUtc: videoEnd,
    bufferedStartUtc: videoStart,
    bufferedEndUtc: new Date(videoEnd.getTime() + 5 * 60_000),
    patientTimeZone: patient1.timeZone,
    doctorTimeZone: DOCTORS_SEED[0].timeZone,
    status: 'ACCEPTED',
    visitMode: 'ONLINE',
    amount: nadiaOnlineType.price,
    currency: 'USD',
    paymentStatus: 'PAID',
    patientNotes: 'Reviewing latest fasting lipid panel and morning blood pressure readings.',
    meetingRoom: {
      provider: 'JITSI',
      roomName: videoRoomName,
      joinUrl: `${env.TELEHEALTH_BASE_URL.replace(/\/$/, '')}/${videoRoomName}`,
    },
    doctorSnapshot: {
      name: createdDoctors[0].name,
      slug: createdDoctors[0].slug,
      speciality: createdDoctors[0].speciality,
      degree: createdDoctors[0].degree,
      imageSlotId: createdDoctors[0].imageSlotId,
      avatarUrl: createdDoctors[0].avatarUrl,
    },
    consultationSnapshot: {
      title: nadiaOnlineType.title,
      durationMinutes: nadiaOnlineType.durationMinutes,
      visitMode: nadiaOnlineType.visitMode,
    },
    patientSnapshot: {
      name: patient1.name,
      email: patient1.email,
      phone: patient1.phone,
    },
  });

  await AppointmentAuditModel.create({
    appointmentId: videoAppt._id,
    appointmentUid: videoAppt.uid,
    action: 'CREATED',
    actorId: patient1._id.toString(),
    actorRole: 'PATIENT',
    metadata: { visitMode: 'ONLINE' },
  });

  console.log('Seed complete:');
  console.log(`  Admin:   ${env.ADMIN_EMAIL} / ${env.ADMIN_PASSWORD}`);
  console.log('  Doctor:  nadia.farooq@clinic.local / DemoPass123!');
  console.log('  Patient: patient@clinic.local / DemoPass123!');
  await disconnectDB();
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
