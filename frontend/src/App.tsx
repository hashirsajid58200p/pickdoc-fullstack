import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { PortalLayout, type PortalNavItem } from '@/components/layout/PortalLayout';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { CommandPalette } from '@/components/motion/CommandPalette';
import { CustomScrollbar } from '@/components/motion/CustomScrollbar';
import { AdminAddDoctorPage } from '@/features/admin-portal/AdminAddDoctorPage';
import { AdminAppointmentsPage } from '@/features/admin-portal/AdminAppointmentsPage';
import { AdminAuditLogPage } from '@/features/admin-portal/AdminAuditLogPage';
import { AdminDashboardPage } from '@/features/admin-portal/AdminDashboardPage';
import { AdminDoctorsPage } from '@/features/admin-portal/AdminDoctorsPage';
import { AuthProvider } from '@/features/auth/AuthContext';
import { LoginPage } from '@/features/auth/LoginPage';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { BookingPage } from '@/features/booking/BookingPage';
import { BookingVerifyPage } from '@/features/booking/BookingVerifyPage';
import { DoctorAppointmentsPage } from '@/features/doctor-portal/DoctorAppointmentsPage';
import { DoctorAvailabilityPage } from '@/features/doctor-portal/DoctorAvailabilityPage';
import { DoctorConsultationTypesPage } from '@/features/doctor-portal/DoctorConsultationTypesPage';
import { DoctorDashboardPage } from '@/features/doctor-portal/DoctorDashboardPage';
import { DoctorOutOfOfficePage } from '@/features/doctor-portal/DoctorOutOfOfficePage';
import { DoctorPrescriptionsPage } from '@/features/doctor-portal/DoctorPrescriptionsPage';
import { DoctorProfilePage } from '@/features/doctor-portal/DoctorProfilePage';
import { DoctorsDirectoryPage } from '@/features/doctors/DoctorsDirectoryPage';
import { PatientRecordsPage } from '@/features/clinical/PatientRecordsPage';
import { PrescriptionVerifyPage } from '@/features/clinical/PrescriptionVerifyPage';
import { AboutPage } from '@/features/landing/AboutPage';
import { ContactPage } from '@/features/landing/ContactPage';
import { HomePage } from '@/features/landing/HomePage';
import { PatientAppointmentsPage } from '@/features/patient/PatientAppointmentsPage';
import { PatientProfilePage } from '@/features/patient/PatientProfilePage';
import { ConsultationRoomPage } from '@/features/telehealth/ConsultationRoomPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const DOCTOR_NAV: PortalNavItem[] = [
  { to: '/doctor/dashboard', label: 'Overview', icon: 'ph:squares-four' },
  { to: '/doctor/appointments', label: 'Appointments', icon: 'ph:calendar-check' },
  { to: '/doctor/prescriptions', label: 'Prescriptions', icon: 'ph:prescription' },
  { to: '/doctor/availability', label: 'Availability', icon: 'ph:clock' },
  { to: '/doctor/consultation-types', label: 'Consultation types', icon: 'ph:stethoscope' },
  { to: '/doctor/out-of-office', label: 'Out of office', icon: 'ph:calendar-x' },
  { to: '/doctor/profile', label: 'Profile', icon: 'ph:user-circle' },
];

const ADMIN_NAV: PortalNavItem[] = [
  { to: '/admin/dashboard', label: 'Overview', icon: 'ph:chart-bar' },
  { to: '/admin/appointments', label: 'Appointments', icon: 'ph:calendar-blank' },
  { to: '/admin/doctors', label: 'Physicians', icon: 'ph:users-three' },
  { to: '/admin/doctors/new', label: 'Add physician', icon: 'ph:user-plus' },
  { to: '/admin/audit', label: 'Audit log', icon: 'ph:shield-check' },
];

function NotFoundPage() {
  return (
    <div className="max-w-[520px] mx-auto px-4 py-24 text-center space-y-4">
      <p className="font-mono text-[13px] text-[#64748B]">404</p>
      <h1 className="text-[28px] font-medium text-[#0F172A]">Page not found</h1>
      <p className="text-[14px] text-[#475569]">
        The scheduling link or page you requested does not exist.
      </p>
      <Link
        to="/"
        className="inline-flex h-10 px-5 rounded-[8px] bg-[#102A5C] text-white text-[14px] font-medium items-center"
      >
        Return home
      </Link>
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <CustomScrollbar />
          <CommandPalette />
          <Routes>
            {/* Public & Patient Portal */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/doctors" element={<DoctorsDirectoryPage />} />
              <Route path="/doctors/:slug" element={<BookingPage />} />
              <Route path="/verify" element={<PrescriptionVerifyPage />} />
              <Route path="/verify/:rxCode" element={<PrescriptionVerifyPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route
                path="/appointments"
                element={
                  <ProtectedRoute roles={['PATIENT']}>
                    <PatientAppointmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/records"
                element={
                  <ProtectedRoute roles={['PATIENT']}>
                    <PatientRecordsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/consultations/:id/room"
                element={
                  <ProtectedRoute roles={['PATIENT', 'DOCTOR']}>
                    <ConsultationRoomPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute roles={['PATIENT', 'ADMIN']}>
                    <PatientProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/booking/verify"
                element={
                  <ProtectedRoute roles={['PATIENT']}>
                    <BookingVerifyPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Doctor Portal */}
            <Route
              path="/doctor"
              element={
                <ProtectedRoute roles={['DOCTOR']}>
                  <PortalLayout portalLabel="Doctor" navItems={DOCTOR_NAV} />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/doctor/dashboard" replace />} />
              <Route path="dashboard" element={<DoctorDashboardPage />} />
              <Route path="appointments" element={<DoctorAppointmentsPage />} />
              <Route path="prescriptions" element={<DoctorPrescriptionsPage />} />
              <Route path="availability" element={<DoctorAvailabilityPage />} />
              <Route path="consultation-types" element={<DoctorConsultationTypesPage />} />
              <Route path="out-of-office" element={<DoctorOutOfOfficePage />} />
              <Route path="profile" element={<DoctorProfilePage />} />
            </Route>

            {/* Admin Portal */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute roles={['ADMIN']}>
                  <PortalLayout portalLabel="Admin" navItems={ADMIN_NAV} />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboardPage />} />
              <Route path="appointments" element={<AdminAppointmentsPage />} />
              <Route path="doctors" element={<AdminDoctorsPage />} />
              <Route path="doctors/new" element={<AdminAddDoctorPage />} />
              <Route path="audit" element={<AdminAuditLogPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
        <Toaster position="bottom-right" richColors={false} />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
