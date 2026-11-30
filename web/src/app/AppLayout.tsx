import { useEffect, useState, type ComponentType } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';

import { ChevronDownIcon, FolderIcon, GridIcon, MenuIcon, ReceiptIcon, UsersIcon } from '@/components/icons';
import { Logo } from '@/components/Logo';
import { Avatar } from '@/components/Misc';
import { Popover } from '@/components/Popover';
import { useCurrentUser } from '@/features/auth/session';
import { SignOutDialog } from '@/features/auth/SignOutDialog';
import { BellDropdown } from '@/features/notifications/BellDropdown';
import { useUnreadCount } from '@/features/notifications/shared';
import { cn } from '@/lib/cn';
import { labelOf, ROLE } from '@/lib/enums';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number }>;
  end?: boolean;
}

const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: GridIcon, end: true },
  { to: '/projects', label: 'Projects', icon: FolderIcon },
  { to: '/billing', label: 'Billing', icon: ReceiptIcon },
  { to: '/people', label: 'Users & Notifications', icon: UsersIcon },
];

/** Orange count pill on "Users & Notifications" */
function UnreadBadge({ count }: { count: number | undefined }) {
  if (!count) return null;
  return (
    <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-500 px-1.5 text-xs font-bold text-white tabular-nums">
      {count > 99 ? '99+' : count}
      <span className="sr-only"> unread</span>
    </span>
  );
}

/** Signed-in shell. Desktop: nav in the header. Below 1024px: the same items behind a menu button. */
export function AppLayout() {
  const me = useCurrentUser();
  const unread = useUnreadCount();
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  // Close the mobile menu after navigating
  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-screen-2xl items-center gap-3 px-4 lg:gap-4 lg:px-8">
          <Logo />

          <nav aria-label="Main" className="ml-8 hidden h-16 items-stretch gap-8 lg:flex">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'relative flex items-center gap-2 text-[15px] font-medium transition-colors',
                    // the active page gets a blue underline along the header's bottom edge
                    isActive
                      ? 'text-brand-600 after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-brand-600'
                      : 'text-slate-600 hover:text-ink',
                  )
                }
              >
                <Icon size={18} />
                {label}
                {to === '/people' ? <UnreadBadge count={unread} /> : null}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2 lg:gap-4">
            <BellDropdown />
            <span className="hidden h-8 w-px bg-slate-200 lg:block" aria-hidden />
            <button
              type="button"
              onClick={() => setSignOutOpen(true)}
              aria-label={`Account: ${me.fullName}`}
              className="flex items-center gap-3 rounded-xl p-1 text-left hover:bg-slate-50 lg:pr-2"
            >
              <Avatar name={me.fullName} tone="brand" />
              <span className="hidden lg:block">
                <span className="block text-sm leading-tight font-semibold text-ink">{me.fullName}</span>
                <span className="block text-xs leading-tight font-semibold text-brand-600">{labelOf(ROLE, me.role)}</span>
              </span>
              <ChevronDownIcon size={16} className="hidden text-slate-400 lg:block" />
            </button>

            {/* Below 1024px there's no bottom tab bar: the nav lives behind this button */}
            <div className="lg:hidden">
              <Popover
                open={menuOpen}
                onOpenChange={setMenuOpen}
                label="Main menu"
                className="w-64 py-2"
                renderTrigger={(ref, props) => (
                  <button
                    ref={ref}
                    type="button"
                    aria-label="Menu"
                    className="relative flex size-10 items-center justify-center rounded-xl text-ink hover:bg-slate-100"
                    {...props}
                  >
                    <MenuIcon size={20} />
                    {unread ? <span className="absolute top-2 right-2 size-2 rounded-full bg-accent-500" aria-hidden /> : null}
                  </button>
                )}
              >
                <nav aria-label="Main">
                  {NAV.map(({ to, label, icon: Icon, end }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      className={({ isActive }) =>
                        cn('flex items-center gap-3 px-4 py-3 text-[15px] font-medium', isActive ? 'bg-brand-50 text-brand-600' : 'text-slate-700 hover:bg-slate-50')
                      }
                    >
                      <Icon size={18} />
                      <span className="flex-1">{label}</span>
                      {to === '/people' ? <UnreadBadge count={unread} /> : null}
                    </NavLink>
                  ))}
                </nav>
              </Popover>
            </div>
          </div>
        </div>
      </header>

      <Outlet />

      <SignOutDialog open={signOutOpen} onClose={() => setSignOutOpen(false)} />
    </div>
  );
}
