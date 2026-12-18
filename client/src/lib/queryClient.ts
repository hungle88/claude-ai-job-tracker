import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import type { QueryKey } from "@tanstack/react-query";
import { ApiError, isTransientError } from "../api/http";
import { clearPrivateData, isAuthKey, SESSION_QUERY_KEY } from "../features/auth/cache";

const MAX_QUERY_RETRIES = 2;

export function createQueryClient(): QueryClient {
  // A 401 outside the auth endpoints (which handle their own: a wrong password, signed out)
  // means the session expired or was revoked. Mark the user signed out and drop their data;
  // RequireAuth sends them to the login page, which brings them back here. Other tabs are not
  // told: they share the cookie and find out on their next request.
  const onError = (error: unknown, key: QueryKey | undefined) => {
    if (error instanceof ApiError && error.status === 401 && !isAuthKey(key)) {
      queryClient.setQueryData(SESSION_QUERY_KEY, null);
      clearPrivateData(queryClient);
    }
  };

  const queryClient: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        onError(error, query.queryKey);
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        onError(error, mutation.options.mutationKey);
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Only failures that can change on retry: no response, or a 5xx. Never 4xx or a bad body.
        retry: (failureCount, error) => isTransientError(error) && failureCount < MAX_QUERY_RETRIES,
      },
      // Writes are not idempotent (a timed-out POST may have succeeded), so never auto-retry.
      mutations: { retry: false },
    },
  });
  return queryClient;
}
