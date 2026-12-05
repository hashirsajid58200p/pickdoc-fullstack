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
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#0A1931]">
      {/* Cal.com-inspired sculpted floating pill navbar in crisp light clinical surface */}
      <div className="sticky top-0 z-40 px-4 sm:px-6 pt-3 pb-2 pointer-events-none">
        <header className="pointer-events-auto max-w-[1160px] mx-auto h-14 px-4 rounded-[14px] bg-[#FFFFFF]/92 backdrop-blur-md border border-[rgba(11,31,68,0.1)] shadow-[0_2px_14px_rgba(11,31,68,0.05)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-7">
            <BrandMark />
            <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'px-3 py-1.5 rounded-[8px] text-[14px] transition-colors',
                      isActive
                        ? 'text-[#0B1F44] bg-[#E8F0FC] font-medium'
                        : 'text-[#475569] hover:text-[#0A1931] hover:bg-[#EDF2F8]',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="hidden md:flex items-center gap-2.5">
            {user ? (
              <>
                <Link
                  to={portalLink.to}
                  className="text-[14px] font-medium text-[#0B1F44] bg-[#E8F0FC] hover:bg-[#DCE7F7] px-3 py-1.5 rounded-[8px] transition-colors"
                >
                  {portalLink.label}
                </Link>
                {user.role === 'PATIENT' && (
                  <Link
                    to="/profile"
                    className="text-[14px] text-[#475569] hover:text-[#0A1931] px-2.5 py-1.5 rounded-[8px] hover:bg-[#EDF2F8] transition-colors"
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
                  className="text-[14px] text-[#475569] hover:text-[#0A1931] px-3 py-1.5 rounded-[8px] hover:bg-[#EDF2F8] transition-colors"
                >
                  Sign in
                </Link>
                <Button
                  size="sm"
                  className="rounded-[9px] bg-[#0B1F44] hover:bg-[#07152E] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]"
                  onClick={() => navigate('/doctors')}
                >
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
            className="md:hidden h-9 w-9 rounded-[8px] inline-flex items-center justify-center text-[#0A1931] hover:bg-[#EDF2F8] cursor-pointer"
          >
            <Icon name={mobileOpen ? 'ph:x' : 'ph:list'} size={20} />
          </button>
        </header>

        {mobileOpen && (
          <div className="pointer-events-auto md:hidden max-w-[1160px] mx-auto mt-2 rounded-[14px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.1)] px-4 py-4 space-y-2 shadow-float">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2 rounded-[8px] text-[14px] text-[#0A1931] hover:bg-[#EDF2F8]"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-[rgba(11,31,68,0.08)] flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to={portalLink.to}
                    onClick={() => setMobileOpen(false)}
                    className="px-3 py-2 rounded-[8px] text-[14px] font-medium text-[#0B1F44] bg-[#E8F0FC]"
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
      </div>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-[#FFFFFF] border-t border-[rgba(11,31,68,0.09)] mt-20">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <BrandMark />
            <p className="text-[14px] text-[#475569] max-w-[360px] leading-6">
              {BRAND.tagline}. Engineered with DST-safe IANA timezones, 5-minute slot holds, and
              verifiable clinical audit trails.
            </p>
            <p className="font-mono text-[12px] text-[#64748B] tabular-nums">{BRAND.clinicHours}</p>
          </div>
          <div className="md:col-span-3">
            <h3 className="text-[13px] font-medium text-[#0A1931] mb-3">Patients</h3>
            <ul className="space-y-2 text-[14px] text-[#475569]">
              <li>
                <Link to="/doctors" className="hover:text-[#0B1F44]">
                  Browse physicians
                </Link>
              </li>
              <li>
                <Link to="/appointments" className="hover:text-[#0B1F44]">
                  Manage appointments
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#0B1F44]">
                  How scheduling works
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#0B1F44]">
                  Clinic support
                </Link>
              </li>
            </ul>
          </div>
          <div className="md:col-span-4">
            <h3 className="text-[13px] font-medium text-[#0A1931] mb-3">Clinical portals</h3>
            <ul className="space-y-2 text-[14px] text-[#475569]">
              <li>
                <Link to="/login?role=DOCTOR" className="hover:text-[#0B1F44]">
                  Physician sign in
                </Link>
              </li>
              <li>
                <Link to="/login?role=ADMIN" className="hover:text-[#0B1F44]">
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
        <div className="border-t border-[rgba(11,31,68,0.08)] py-4 px-4 sm:px-6">
          <div className="max-w-[1160px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-[#64748B]">
            <span>© {new Date().getFullYear()} {BRAND.name}</span>
            <span className="font-mono">IANA DST-safe · Atomic booking locks</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
