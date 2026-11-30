import '@fortawesome/fontawesome-svg-core/styles.css';
import { config as fontAwesomeConfig } from '@fortawesome/fontawesome-svg-core';
import { FloatingTree } from '@floating-ui/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';

import { setUnauthorizedHandler } from '@/api/http';
import { Toaster } from '@/components/Toaster';
import { signOut } from '@/lib/auth';
import { queryClient } from '@/lib/queryClient';

import { router } from './app/router';
import './index.css';

fontAwesomeConfig.autoAddCss = false;

// 401 anywhere: sign out, drop cached data, go to /login (keeping where the user was headed)
setUnauthorizedHandler(() => {
  void signOut().finally(() => {
    queryClient.clear();
    const { pathname, search } = window.location;
    if (pathname !== '/login') {
      void router.navigate(`/login?redirect=${encodeURIComponent(pathname + search)}`, { replace: true });
    }
  });
});

const root = document.getElementById('root');
if (!root) throw new Error('#root element missing from index.html');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {/* Shared floating tree so a dialog inside a drawer doesn't close the drawer */}
      <FloatingTree>
        <RouterProvider router={router} />
        <Toaster />
      </FloatingTree>
    </QueryClientProvider>
  </StrictMode>,
);
