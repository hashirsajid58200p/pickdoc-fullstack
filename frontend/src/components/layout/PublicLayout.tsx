import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BrandMark } from '@/components/layout/BrandMark';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { BRAND } from '@/config/brand.config';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { to: '/doctors', label: 'Find doctors' },
  { to: '/about', label: 'How it works' },
  { to: '/contact', label: 'Clinic support' },
];

export function PublicLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const portalLink =
    user?.role === 'ADMIN'
      ? { to: '/admin/dashboard', label: 'Admin portal' }
      : user?.role === 'DOCTOR'
        ? { to: '/doctor/dashboard', label: 'Doctor portal' }
        : { to: '/appointments', label: 'My appointments' };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-[#0F172A]">
      <header className="sticky top-0 z-40 h-14 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[rgba(15,23,42,0.09)]">
        <div className="max-w-[1280px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          <div className="flex items-center gap-8">
            <BrandMark />
            <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'px-3 py-1.5 rounded-[8px] text-[14px] font-normal transition-colors',
                      isActive
                        ? 'text-[#102A5C] bg-[#EBF1FA] font-medium'
                        : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#ECEFF4]',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <>
                <Link
                  to={portalLink.to}
                  className="text-[14px] text-[#475569] hover:text-[#0F172A] px-2.5 py-1.5 rounded-[8px] hover:bg-[#ECEFF4] transition-colors"
                >
                  {portalLink.label}
                </Link>
                {user.role === 'PATIENT' && (
                  <Link
                    to="/profile"
                    className="text-[14px] text-[#475569] hover:text-[#0F172A] px-2.5 py-1.5 rounded-[8px] hover:bg-[#ECEFF4] transition-colors"
                  >
                    Profile
                  </Link>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    await logout();
                    navigate('/');
                  }}
                >
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-[14px] text-[#475569] hover:text-[#0F172A] px-2.5 py-1.5 transition-colors"
                >
                  Sign in
                </Link>
                <Button size="sm" onClick={() => navigate('/doctors')}>
                  Book a visit
                </Button>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden h-9 w-9 rounded-[8px] inline-flex items-center justify-center text-[#0F172A] hover:bg-[#ECEFF4] cursor-pointer"
          >
            <Icon name={mobileOpen ? 'ph:x' : 'ph:list'} size={20} />
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden bg-[#FFFFFF] border-b border-[rgba(15,23,42,0.09)] px-4 py-4 space-y-2 shadow-float">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2 rounded-[8px] text-[14px] text-[#0F172A] hover:bg-[#ECEFF4]"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-[rgba(15,23,42,0.08)] flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to={portalLink.to}
                    onClick={() => setMobileOpen(false)}
                    className="px-3 py-2 rounded-[8px] text-[14px] font-medium text-[#102A5C] bg-[#EBF1FA]"
                  >
                    {portalLink.label}
                  </Link>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      await logout();
                      setMobileOpen(false);
                      navigate('/');
                    }}
                  >
                    Sign out
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate('/login');
                    }}
                  >
                    Sign in
                  </Button>
                  <Button
                    onClick={() => {
                      setMobileOpen(false);
                      navigate('/doctors');
                    }}
                  >
                    Book a visit
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-[#FFFFFF] border-t border-[rgba(15,23,42,0.09)] mt-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <BrandMark />
            <p className="text-[14px] text-[#475569] max-w-[380px] leading-6">
              {BRAND.tagline}. Built with timezone-aware availability schedules, atomic slot locking,
              and transparent clinical booking history.
            </p>
            <p className="font-mono text-[12px] text-[#64748B] tabular-nums">{BRAND.clinicHours}</p>
          </div>
          <div>
            <h3 className="text-[13px] font-medium text-[#0F172A] mb-3">Patients</h3>
            <ul className="space-y-2 text-[14px] text-[#475569]">
              <li>
                <Link to="/doctors" className="hover:text-[#0F172A]">
                  Browse physicians
                </Link>
              </li>
              <li>
                <Link to="/appointments" className="hover:text-[#0F172A]">
                  Manage appointments
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#0F172A]">
                  How scheduling works
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#0F172A]">
                  Clinic support
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-[13px] font-medium text-[#0F172A] mb-3">Clinical portals</h3>
            <ul className="space-y-2 text-[14px] text-[#475569]">
              <li>
                <Link to="/login?role=DOCTOR" className="hover:text-[#0F172A]">
                  Physician sign in
                </Link>
              </li>
              <li>
                <Link to="/login?role=ADMIN" className="hover:text-[#0F172A]">
                  Practice admin sign in
                </Link>
              </li>
              <li className="text-[13px] text-[#64748B] pt-2">{BRAND.supportEmail}</li>
              <li className="font-mono text-[12px] text-[#64748B] tabular-nums">
                {BRAND.supportPhone}
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[rgba(15,23,42,0.08)] py-4 px-4 sm:px-6">
          <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-[#64748B]">
            <span>© {new Date().getFullYear()} {BRAND.name}</span>
            <span>Timezone-safe scheduling · Verified booking ledger</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
