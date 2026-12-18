import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import type { QueryKey } from "@tanstack/react-query";
import { ApiError, isTransientError } from "../api/http";
import { SESSION_QUERY_KEY } from "../features/auth/session";

const MAX_QUERY_RETRIES = 2;

/** Auth requests handle their own 401s (wrong password, signed out); everything else means expired. */
function isAuthKey(key: QueryKey | undefined): boolean {
  return key?.[0] === "auth";
}

export function createQueryClient(): QueryClient {
  // A 401 outside the auth endpoints means the session expired or was revoked: mark the user
  // signed out, and RequireAuth sends them to the login page, which brings them back here.
  const onError = (error: unknown, key: QueryKey | undefined) => {
    if (error instanceof ApiError && error.status === 401 && !isAuthKey(key)) {
      queryClient.setQueryData(SESSION_QUERY_KEY, null);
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
