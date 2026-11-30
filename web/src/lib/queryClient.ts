import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { fullPageErrorKind, isRetryableError } from '@/api/errors';
import { ApiError } from '@/api/http';
import { projectKeys } from '@/api/projects';

import { showToast } from './toast';

/** Global API error handling for queries and mutations */
export function handleStaleVersion(error: unknown) {
  if (error instanceof ApiError && error.isStaleVersion) {
    showToast({ message: 'Someone else just changed this project. Showing the latest version.' });
    void queryClient.invalidateQueries({ queryKey: projectKeys.all });
  }
}

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: handleStaleVersion }),
  mutationCache: new MutationCache({ onError: handleStaleVersion }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // One retry for network / 5xx; never retry 4xx (they won't change by asking again)
      retry: (failureCount, error) => isRetryableError(error) && failureCount < 1,
      throwOnError: (error) => fullPageErrorKind(error) !== null,
    },
    mutations: {
      retry: false,
    },
  },
});
