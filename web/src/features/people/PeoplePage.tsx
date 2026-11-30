import { useEffect } from 'react';
import { useLocation } from 'react-router';

import { PageBand } from '@/components/PageBand';
import { useIsAdmin } from '@/features/auth/session';

import { NotificationsSection } from './NotificationsSection';
import { UsersSection } from './UsersSection';

/** /people: everyone sees users and their own notifications; managing users is admin only. */
export function PeoplePage() {
  const isAdmin = useIsAdmin();
  const { hash } = useLocation();

  // "View all notifications" links to #notifications
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <>
      <PageBand
        title="Users & Notifications"
        subtitle={isAdmin ? 'Manage who has access, and keep up with project updates.' : 'Who has access, and your project updates.'}
      />
      <div className="mx-auto grid max-w-screen-2xl gap-5 px-4 py-5 lg:grid-cols-2 lg:px-8 lg:py-7">
        <UsersSection />
        <div id="notifications" className="min-w-0 scroll-mt-20">
          <NotificationsSection />
        </div>
      </div>
    </>
  );
}
