import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BrandMark } from '@/components/layout/BrandMark';
import { NotificationCenter } from '@/components/layout/NotificationCenter';
import { triggerCommandPalette } from '@/components/motion/CommandPalette';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/utils';

export interface PortalNavItem {
  to: string;
  label: string;
  icon: `ph:${string}`;
}

export function PortalLayout({
  portalLabel,
  navItems,
}: {
  portalLabel: string;
  navItems: PortalNavItem[];
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-14 px-4 flex items-center justify-between border-b border-[rgba(15,23,42,0.08)]">
        <BrandMark to="/" />
        <div className="flex items-center gap-1.5">
          <NotificationCenter />
          <span className="font-mono text-[11px] text-[#64748B] px-1.5 py-0.5 rounded bg-[#ECEFF4]">
            {portalLabel}
          </span>
        </div>
      </div>

      <div className="px-3 pt-3">
        <button
          type="button"
          onClick={triggerCommandPalette}
          className="w-full h-9 px-3 rounded-[8px] border border-[rgba(15,23,42,0.1)] bg-[#F7F8FA] hover:bg-[#ECEFF4] text-[12.5px] text-[#64748B] flex items-center justify-between transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Icon name="ph:magnifying-glass" size={14} />
            Quick jump...
          </span>
          <span className="font-mono text-[11px]">⌘K</span>
        </button>
      </div>

      <nav aria-label={`${portalLabel} navigation`} className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              cn(
                'h-9 px-3 rounded-[8px] flex items-center gap-2.5 text-[14px] transition-colors',
                isActive
                  ? 'bg-[#EBF1FA] text-[#102A5C] font-medium'
                  : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#ECEFF4]',
              )
            }
          >
            <span className="w-5 inline-flex items-center justify-center shrink-0">
              <Icon name={item.icon} size={16} />
            </span>
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-[rgba(15,23,42,0.08)] space-y-2">
        <div className="px-2 py-1.5">
          <p className="text-[13px] font-medium text-[#0F172A] truncate">{user?.name}</p>
          <p className="text-[12px] text-[#64748B] truncate">{user?.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="flex-1 h-8 px-2.5 rounded-[8px] border border-[rgba(15,23,42,0.12)] text-[12px] text-[#475569] hover:text-[#0F172A] hover:bg-[#ECEFF4] inline-flex items-center justify-center gap-1.5"
          >
            <Icon name="ph:arrow-up-right" size={14} />
            Public site
          </Link>
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
          >
            Sign out
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F7FA] text-[#0F172A]">
      {/* Desktop fixed 256px sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-[#FFFFFF] border-r border-[rgba(15,23,42,0.09)] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-[#FFFFFF] h-full shadow-float">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-[#FFFFFF] border-b border-[rgba(15,23,42,0.09)] px-4 flex items-center justify-between">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setSidebarOpen(true)}
            className="h-9 w-9 rounded-[8px] inline-flex items-center justify-center hover:bg-[#ECEFF4] cursor-pointer"
          >
            <Icon name="ph:list" size={20} />
          </button>
          <BrandMark to="/" />
          <span className="font-mono text-[11px] text-[#64748B]">{portalLabel}</span>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
