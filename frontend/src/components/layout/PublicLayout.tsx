import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BrandMark } from '@/components/layout/BrandMark';
import { NotificationCenter } from '@/components/layout/NotificationCenter';
import { triggerCommandPalette } from '@/components/motion/CommandPalette';
import { DotMatrixWatermark } from '@/components/motion/DotMatrixText';
import { SlideNav } from '@/components/motion/SlideNav';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { BRAND } from '@/config/brand.config';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { to: '/doctors', label: 'Find doctors' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Support' },
];

export function PublicLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const isHomeHero = pathname === '/';
  const overlayHero = isHomeHero && !scrolled && !mobileOpen;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  const portalLink =
    user?.role === 'ADMIN'
      ? { to: '/admin/dashboard', label: 'Admin portal' }
      : user?.role === 'DOCTOR'
        ? { to: '/doctor/dashboard', label: 'Doctor portal' }
        : { to: '/appointments', label: 'My appointments' };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF] text-[#0B1F44]">
      {/* Floats seamlessly over the dark Silk Hero on `/`, transitions to crisp white on scroll & inner pages */}
      <header
        className={cn(
          'z-40 transition-[background-color,border-color,backdrop-filter] duration-300',
          isHomeHero ? 'fixed top-0 inset-x-0' : 'sticky top-0',
          overlayHero
            ? 'bg-transparent border-b border-transparent'
            : 'bg-[#FFFFFF]/92 backdrop-blur-md border-b border-[rgba(11,31,68,0.07)]',
        )}
      >
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 h-[64px] flex items-center justify-between gap-6">
          <div className="flex items-center gap-8">
            <BrandMark variant={overlayHero ? 'inverted' : 'default'} />
            <SlideNav
              items={NAV_LINKS}
              variant={overlayHero ? 'inverted' : 'default'}
              className="hidden md:inline-flex"
            />
          </div>

          <div className="hidden md:flex items-center gap-2">
            <button
              type="button"
              onClick={triggerCommandPalette}
              aria-label="Quick search (Command K)"
              className={cn(
                'h-9 px-3 rounded-full text-[12.5px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer border',
                overlayHero
                  ? 'bg-white/10 hover:bg-white/16 border-white/18 text-white/85 hover:text-white backdrop-blur-sm'
                  : 'bg-[#F5F7FA] hover:bg-[#ECEFF4] border-[rgba(11,31,68,0.08)] text-[#526071] hover:text-[#0B1F44]',
              )}
            >
              <Icon name="ph:magnifying-glass" size={14} />
              <span className="text-[11px] opacity-80">⌘K</span>
            </button>

            {user ? (
              <>
                <NotificationCenter inverted={overlayHero} />
                <Link
                  to={portalLink.to}
                  className={cn(
                    'text-[13.5px] font-medium px-3.5 py-2 rounded-full transition-colors',
                    overlayHero
                      ? 'text-white bg-white/14 hover:bg-white/22 backdrop-blur-sm'
                      : 'text-[#0B1F44] bg-[#F3F5F8] hover:bg-[#E7ECF3]',
                  )}
                >
                  {portalLink.label}
                </Link>
                {user.role === 'PATIENT' && (
                  <>
                    <Link
                      to="/records"
                      className={cn(
                        'text-[13.5px] font-medium px-3 py-2 rounded-full transition-colors',
                        overlayHero
                          ? 'text-white/80 hover:text-white hover:bg-white/12'
                          : 'text-[#526071] hover:text-[#0B1F44] hover:bg-[#F3F5F8]',
                      )}
                    >
                      Records &amp; Rx
                    </Link>
                    <Link
                      to="/profile"
                      className={cn(
                        'text-[13.5px] font-medium px-3 py-2 rounded-full transition-colors',
                        overlayHero
                          ? 'text-white/80 hover:text-white hover:bg-white/12'
                          : 'text-[#526071] hover:text-[#0B1F44] hover:bg-[#F3F5F8]',
                      )}
                    >
                      Profile
                    </Link>
                  </>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  className={cn(
                    'rounded-full',
                    overlayHero && 'bg-white/12 text-white border-white/25 hover:bg-white/20',
                  )}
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
                  className={cn(
                    'text-[14px] font-medium px-3.5 py-2 rounded-full transition-colors',
                    overlayHero
                      ? 'text-white/85 hover:text-white hover:bg-white/12'
                      : 'text-[#526071] hover:text-[#0B1F44] hover:bg-[#F3F5F8]',
                  )}
                >
                  Sign in
                </Link>
                <Link
                  to="/doctors"
                  className={cn(
                    'h-9 px-4 rounded-full text-[13.5px] font-medium inline-flex items-center gap-1.5 transition-all active:scale-[0.98]',
                    overlayHero
                      ? 'bg-[#FFFFFF] text-[#0B1F44] hover:bg-[#EEF3FA] shadow-[0_4px_16px_rgba(4,12,30,0.28)]'
                      : 'bg-[#0B1F44] hover:bg-[#132E5E] text-white shadow-[0_1px_2px_rgba(11,31,68,0.22),inset_0_1px_0_rgba(255,255,255,0.16)]',
                  )}
                >
                  <span>Book a visit</span>
                  <Icon name="ph:arrow-right" size={14} />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className={cn(
              'md:hidden h-10 w-10 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors',
              overlayHero
                ? 'text-white hover:bg-white/14'
                : 'text-[#0B1F44] hover:bg-[#F3F5F8]',
            )}
          >
            <Icon name={mobileOpen ? 'ph:x' : 'ph:list'} size={20} />
          </button>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="md:hidden overflow-hidden border-t border-[rgba(11,31,68,0.07)] bg-[#FFFFFF]"
            >
              <div className="max-w-[1240px] mx-auto px-5 py-4 space-y-1.5">
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className="block px-3.5 py-2.5 rounded-[12px] text-[15px] font-medium text-[#0B1F44] hover:bg-[#F3F5F8]"
                  >
                    {item.label}
                  </Link>
                ))}

                <div className="pt-3 mt-2 border-t border-[rgba(11,31,68,0.08)] flex flex-col gap-2">
                  {user ? (
                    <>
                      <Link
                        to={portalLink.to}
                        onClick={() => setMobileOpen(false)}
                        className="px-3.5 py-2.5 rounded-[12px] text-[15px] font-medium text-[#0B1F44] bg-[#F3F5F8]"
                      >
                        {portalLink.label}
                      </Link>
                      {user.role === 'PATIENT' && (
                        <>
                          <Link
                            to="/records"
                            onClick={() => setMobileOpen(false)}
                            className="px-3.5 py-2.5 rounded-[12px] text-[15px] text-[#0B1F44] hover:bg-[#F3F5F8]"
                          >
                            Records &amp; Rx
                          </Link>
                          <Link
                            to="/profile"
                            onClick={() => setMobileOpen(false)}
                            className="px-3.5 py-2.5 rounded-[12px] text-[15px] text-[#0B1F44] hover:bg-[#F3F5F8]"
                          >
                            Profile
                          </Link>
                        </>
                      )}
                      <Button
                        variant="secondary"
                        className="rounded-full"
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
                        className="rounded-full"
                        onClick={() => {
                          setMobileOpen(false);
                          navigate('/login');
                        }}
                      >
                        Sign in
                      </Button>
                      <Button
                        className="rounded-full"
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
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Full-bleed edge-to-edge editorial footer */}
      <footer className="bg-[#FFFFFF] border-t border-[rgba(11,31,68,0.08)]">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 pt-10 sm:pt-12 pb-7 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-4">
            <BrandMark />
            <p className="text-[14px] text-[#526071] max-w-[300px] leading-6">
              Verified specialists, live availability, and digital care.
            </p>
            <p className="text-[13px] text-[#737C8C] tabular-nums">{BRAND.clinicHours}</p>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-[13px] font-semibold text-[#0B1F44] mb-3.5">Patients</h3>
            <ul className="space-y-2.5 text-[14px] text-[#526071]">
              <li>
                <Link to="/doctors" className="hover:text-[#0B1F44] transition-colors">
                  Find doctors
                </Link>
              </li>
              <li>
                <Link to="/doctors?mode=ONLINE" className="hover:text-[#0B1F44] transition-colors">
                  Video visits
                </Link>
              </li>
              <li>
                <Link to="/appointments" className="hover:text-[#0B1F44] transition-colors">
                  My appointments
                </Link>
              </li>
              <li>
                <Link to="/verify" className="hover:text-[#0B1F44] transition-colors">
                  Verify prescription
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-[13px] font-semibold text-[#0B1F44] mb-3.5">Company</h3>
            <ul className="space-y-2.5 text-[14px] text-[#526071]">
              <li>
                <Link to="/about" className="hover:text-[#0B1F44] transition-colors">
                  About Pickdoc
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#0B1F44] transition-colors">
                  Patient support
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-[#0B1F44] transition-colors">
                  Create account
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-[13px] font-semibold text-[#0B1F44] mb-3.5">Care teams</h3>
            <ul className="space-y-2.5 text-[14px] text-[#526071]">
              <li>
                <Link to="/login?role=DOCTOR" className="hover:text-[#0B1F44] transition-colors">
                  Physician sign in
                </Link>
              </li>
              <li>
                <Link to="/login?role=ADMIN" className="hover:text-[#0B1F44] transition-colors">
                  Practice admin
                </Link>
              </li>
              <li className="pt-1 text-[13.5px] text-[#737C8C]">{BRAND.supportEmail}</li>
              <li className="text-[13.5px] text-[#737C8C] tabular-nums">{BRAND.supportPhone}</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[rgba(11,31,68,0.06)]">
          <div className="max-w-[1240px] mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-2 text-[13px] text-[#737C8C]">
            <span>© {new Date().getFullYear()} {BRAND.name}</span>
          </div>
        </div>

        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 pt-2 overflow-hidden">
          <DotMatrixWatermark text={BRAND.name} />
        </div>
      </footer>
    </div>
  );
}
