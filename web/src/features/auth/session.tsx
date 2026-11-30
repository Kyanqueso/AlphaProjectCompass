import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';

import { errorMessage, fullPageErrorKind } from '@/api/errors';
import { ApiError } from '@/api/http';
import { userKeys, usersApi, type User } from '@/api/users';
import { Button } from '@/components/Button';
import { FullPageSpinner } from '@/components/Misc';
import { getSessionStatus, signOut, subscribeSession } from '@/lib/auth';
import { queryClient } from '@/lib/queryClient';

import { AuthLayout } from './AuthLayout';

export function useSessionStatus() {
  return useSyncExternalStore(subscribeSession, getSessionStatus);
}

/** The signed-in user from GET /users/me (the role comes from here). */
export function useMe() {
  const status = useSessionStatus();
  return useQuery({
    queryKey: userKeys.me(),
    queryFn: usersApi.me,
    enabled: status === 'signedIn',
    staleTime: 5 * 60_000,
    // A 403 means no profile yet: RequireAuth shows "No access" instead of the error page
    throwOnError: (error) => !(error instanceof ApiError && error.status === 403) && fullPageErrorKind(error) !== null,
  });
}

/** Inside <RequireAuth> the user is always loaded. */
export function useCurrentUser(): User {
  const { data } = useMe();
  if (!data) throw new Error('useCurrentUser used outside <RequireAuth>');
  return data;
}

export function useIsAdmin(): boolean {
  return useMe().data?.role === 'admin';
}

/** Ends the session, drops every cached response, and goes to /login. */
export function useSignOut() {
  const navigate = useNavigate();
  return async () => {
    await signOut();
    queryClient.clear();
    void navigate('/login', { replace: true });
  };
}

/** Signed-in pages: signed out → /login?redirect=<where they were going>. Waits for /users/me. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const status = useSessionStatus();
  const location = useLocation();
  const me = useMe();

  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'signedOut') {
    const redirect = location.pathname + location.search;
    return <Navigate to={redirect === '/' ? '/login' : `/login?redirect=${encodeURIComponent(redirect)}`} replace />;
  }
  // Signed in but no profile (no invite, or access removed)
  if (me.error instanceof ApiError && me.error.status === 403) return <NoAccess message={errorMessage(me.error)} />;
  if (!me.data) return <FullPageSpinner />;
  return children;
}

function NoAccess({ message }: { message: string }) {
  const signOutNow = useSignOut();
  return (
    <AuthLayout title="No access yet" subtitle={message}>
      <p className="mb-4 text-sm text-slate-500">Ask an admin to invite this email, then open the link in the invite email.</p>
      <Button variant="primary" className="w-full" onClick={() => void signOutNow()}>
        Sign out
      </Button>
    </AuthLayout>
  );
}

/** Admin-only routes: a viewer gets the 403 page (thrown to the nearest route error boundary). */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const isAdmin = useIsAdmin();
  const location = useLocation();
  if (!isAdmin) throw new ApiError(403, location.pathname, { status: 403, detail: 'Admin only' });
  return children;
}

/** Sign-in pages: already signed in → where they were going, or the dashboard. */
export function PublicOnly({ children }: { children: ReactNode }) {
  const status = useSessionStatus();
  const [params] = useSearchParams();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'signedIn') {
    const redirect = params.get('redirect');
    // Only same-app paths, never an absolute URL
    return <Navigate to={redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/'} replace />;
  }
  return children;
}
