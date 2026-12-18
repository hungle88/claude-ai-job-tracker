import type { QueryClient, QueryKey } from "@tanstack/react-query";

export const SESSION_QUERY_KEY = ["auth", "session"] as const;

/** Auth queries and mutations ("auth", ...) are about who is signed in, not user data. */
export function isAuthKey(key: QueryKey | undefined): boolean {
  return key?.[0] === "auth";
}

/**
 * Removes everything cached for a user: every query and finished mutation outside "auth". Call
 * it whenever the signed-in user may have changed, so nobody sees someone else's data.
 */
export function clearPrivateData(queryClient: QueryClient): void {
  queryClient.removeQueries({ predicate: (query) => !isAuthKey(query.queryKey) });
  const mutations = queryClient.getMutationCache();
  for (const mutation of mutations.getAll()) {
    if (mutation.state.status !== "pending" && !isAuthKey(mutation.options.mutationKey)) {
      mutations.remove(mutation);
    }
  }
}
