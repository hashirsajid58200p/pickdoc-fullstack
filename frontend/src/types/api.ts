export type AuthRole = 'PATIENT' | 'DOCTOR' | 'ADMIN';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: AuthRole;
  phone?: string;
  gender?: 'Female' | 'Male' | 'Non-binary' | 'Prefer not to say';
  dob?: string | null;
  timeZone?: string;
  avatarUrl?: string | null;
  slug?: string;
  speciality?: string;
  degree?: string;
  experienceYears?: number;
  about?: string;
  acceptingBookings?: boolean;
  imageSlotId?: string;
  address?: {
    line1: string;
    line2: string;
    city: string;
    country: string;
  };
  clinicAddress?: {
    line1: string;
    line2: string;
    city: string;
  };
}

export type VisitMode = 'IN_CLINIC' | 'ONLINE';
export type BookingStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'NO_SHOW';
export type PaymentStatus = 'UNPAID' | 'PENDING' | 'PAID' | 'REFUNDED' | 'PAY_AT_CLINIC';

export interface ConsultationType {
  _id: string;
  doctorId: string;
  title: string;
  slug: string;
  description: string;
  durationMinutes: number;
  slotIntervalMinutes: number;
  price: number;
  currency: string;
  visitMode: VisitMode;
  beforeBufferMinutes: number;
  afterBufferMinutes: number;
  minimumBookingNoticeMinutes: number;
  minimumRescheduleNoticeMinutes: number;
  bookingWindowDays: number;
  requiresConfirmation: boolean;
  allowPayAtClinic: boolean;
  isActive: boolean;
}

export interface OutOfOfficeEntry {
  _id: string;
  doctorId: string;
  startUtc: string;
  endUtc: string;
  reason: 'ANNUAL_LEAVE' | 'CONFERENCE' | 'CLINIC_CLOSURE' | 'PERSONAL';
  publicNote: string;
  coverDoctorId: {
    _id: string;
    name: string;
    slug: string;
    speciality: string;
    degree: string;
  } | null;
}

export interface Doctor {
  _id: string;
  slug: string;
  name: string;
  email: string;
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
  minFee?: number;
  modes?: VisitMode[];
  timeZone?: string;
  consultationTypes?: ConsultationType[];
  outOfOffice?: OutOfOfficeEntry[];
}

export interface GeneratedSlot {
  startUtc: string;
  endUtc: string;
  dateInPatientTz: string;
  dateInDoctorTz: string;
}

export interface Appointment {
  _id: string;
  uid: string;
  patientId: string;
  doctorId: string;
  consultationTypeId: string;
  startUtc: string;
  endUtc: string;
  patientTimeZone: string;
  doctorTimeZone: string;
  status: BookingStatus;
  visitMode: VisitMode;
  amount: number;
  currency: string;
  paymentStatus: PaymentStatus;
  patientNotes: string;
  cancellationReason: string | null;
  cancelledByRole: AuthRole | null;
  rejectionReason: string | null;
  rescheduled: boolean;
  fromRescheduleId: string | null;
  doctorSnapshot: {
    name: string;
    slug: string;
    speciality: string;
    degree: string;
    imageSlotId: string;
    avatarUrl: string | null;
  };
  consultationSnapshot: {
    title: string;
    durationMinutes: number;
    visitMode: VisitMode;
  };
  patientSnapshot: {
    name: string;
    email: string;
    phone: string;
  };
  meetingRoom?: {
    provider: 'JITSI';
    roomName: string;
    joinUrl: string;
  } | null;
  prescriptionId?: string | null;
  rxCode?: string | null;
  hasReview?: boolean;
  reviewRating?: number | null;
  createdAt: string;
}

export interface PrescriptionMedication {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface Prescription {
  _id: string;
  rxCode: string;
  appointmentId: string;
  appointmentUid: string;
  doctorId: string;
  patientId: string;
  diagnosis: string;
  clinicalNotes: string;
  medications: PrescriptionMedication[];
  advice: string;
  followUpDate: string | null;
  doctorSnapshot: {
    name: string;
    speciality: string;
    degree: string;
    clinicAddress: string;
  };
  patientSnapshot: {
    name: string;
    email: string;
    phone: string;
    dob: string | null;
    gender: string;
  };
  issuedAt: string;
}

export type MedicalRecordCategory =
  | 'LAB_REPORT'
  | 'IMAGING'
  | 'REFERRAL'
  | 'CLINICAL_NOTE'
  | 'DISCHARGE_SUMMARY';

export interface MedicalRecord {
  _id: string;
  patientId: string;
  appointmentId: string | null;
  uploadedById: string;
  uploadedByRole: 'PATIENT' | 'DOCTOR';
  title: string;
  category: MedicalRecordCategory;
  notes: string;
  originalFilename: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
  recordedAt: string;
  createdAt: string;
}

export interface TelehealthRoomResponse {
  appointment: Appointment;
  room: {
    provider: 'JITSI';
    roomName: string;
    joinUrl: string;
  };
  participant: {
    displayName: string;
    role: 'PATIENT' | 'DOCTOR';
  };
}

export interface AuditEvent {
  _id: string;
  appointmentId: string;
  appointmentUid: string;
  action: string;
  actorId: string | null;
  actorRole: 'PATIENT' | 'DOCTOR' | 'ADMIN' | 'SYSTEM';
  reason: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ReviewItem {
  _id: string;
  appointmentId: string;
  doctorId: string;
  patientName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface DoctorSchedule {
  _id: string;
  doctorId: string;
  timeZone: string;
  weeklyHours: Array<{
    dayOfWeek: number;
    intervals: Array<{ startMinute: number; endMinute: number }>;
  }>;
  dateOverrides: Array<{
    date: string;
    isUnavailable: boolean;
    intervals: Array<{ startMinute: number; endMinute: number }>;
  }>;
}
