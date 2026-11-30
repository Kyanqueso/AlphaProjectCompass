import { createBrowserRouter } from 'react-router';

import { AcceptInvitationPage } from '@/features/auth/AcceptInvitationPage';
import { InviteExpiredPage, InviteSetupPage } from '@/features/auth/InvitePages';
import { LoginPage } from '@/features/auth/LoginPage';
import { ForgotPasswordPage, ForgotPasswordSentPage, ResetPasswordPage } from '@/features/auth/PasswordPages';
import { PublicOnly, RequireAdmin, RequireAuth } from '@/features/auth/session';
import { VerifyEmailPage } from '@/features/auth/VerifyEmail';
import { BillingPage } from '@/features/billing/BillingPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { ErrorPage } from '@/features/errors/ErrorPage';
import { PeoplePage } from '@/features/people/PeoplePage';
import { ProjectDetailsDrawer } from '@/features/projects/details/ProjectDetailsDrawer';
import { ProjectFormDrawer } from '@/features/projects/form/ProjectFormDrawer';
import { ProjectsPage } from '@/features/projects/ProjectsPage';

import { AppLayout } from './AppLayout';
import { RouteError } from './RouteError';

/** Routes; one root error boundary since error pages are full screen */
export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      // Public
      { path: '/login', element: <PublicOnly><LoginPage /></PublicOnly> },
      { path: '/forgot-password', element: <PublicOnly><ForgotPasswordPage /></PublicOnly> },
      { path: '/forgot-password/sent', element: <PublicOnly><ForgotPasswordSentPage /></PublicOnly> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/invite/expired', element: <InviteExpiredPage /> },
      { path: '/invite/:token', element: <InviteSetupPage /> },
      { path: '/verify-email', element: <VerifyEmailPage /> },
      // The link in Neon's invite email
      { path: '/auth/accept-invitation', element: <AcceptInvitationPage /> },

      // Signed in
      {
        element: (
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        ),
        children: [
          { index: true, element: <DashboardPage /> },
          {
            path: 'projects',
            element: <ProjectsPage />,
            children: [
              { path: 'new', element: <RequireAdmin><ProjectFormDrawer mode="create" /></RequireAdmin> },
              { path: ':id', element: <ProjectDetailsDrawer /> },
              { path: ':id/edit', element: <RequireAdmin><ProjectFormDrawer mode="edit" /></RequireAdmin> },
            ],
          },
          { path: 'billing', element: <BillingPage /> },
          { path: 'people', element: <PeoplePage /> },
        ],
      },

      // Standalone 404
      { path: '*', element: <ErrorPage kind="notFound" /> },
    ],
  },
]);
