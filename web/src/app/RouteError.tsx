import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { useEffect } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router';

import { fullPageErrorKind, type FullPageErrorKind } from '@/api/errors';
import { ErrorPage } from '@/features/errors/ErrorPage';

/** Root error boundary: shows the 403, 404 or busy page */
export function RouteError() {
  const error = useRouteError();
  const { reset } = useQueryErrorResetBoundary();

  // Let the failed queries run again when the user navigates back to them
  useEffect(() => {
    reset();
  }, [reset]);

  if (import.meta.env.DEV && fullPageErrorKind(error) === null && !isRouteErrorResponse(error)) {
    console.error(error);
  }

  const kind: FullPageErrorKind =
    fullPageErrorKind(error) ?? (isRouteErrorResponse(error) && error.status === 404 ? 'notFound' : 'busy');
  return <ErrorPage kind={kind} />;
}
