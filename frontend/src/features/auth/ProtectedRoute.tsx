import { Navigate, useLocation } from 'react-router-dom';
import type { AuthRole } from '@/types/api';
import { useAuth } from './AuthContext';

export function ProtectedRoute({
  roles,
  children,
}: {
  roles: AuthRole[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-[14px] text-[#64748B]">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  if (!roles.includes(user.role)) {
    const fallback =
      user.role === 'ADMIN'
        ? '/admin/dashboard'
        : user.role === 'DOCTOR'
          ? '/doctor/dashboard'
          : '/appointments';
    return <Navigate to={fallback} replace />;
  }

  return <>{children}</>;
}
