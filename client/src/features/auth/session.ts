import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { fetchSession, login, logout, register } from "./api";
import type { User } from "./api";
import { hardNavigate } from "../../lib/navigation";

export const SESSION_QUERY_KEY = ["auth", "session"] as const;
export const AUTH_MUTATION_KEY = ["auth"] as const;

export const sessionQuery = queryOptions({
  queryKey: SESSION_QUERY_KEY,
  queryFn: ({ signal }) => fetchSession(signal),
  staleTime: 5 * 60_000,
});

/** The signed-in user (data: User), signed out (data: null), or still checking (isPending). */
export function useSession() {
  return useQuery(sessionQuery);
}

/** Drops every cached query except the session, so one user never sees another user's data. */
function signIn(queryClient: QueryClient, user: User): void {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "auth" });
  queryClient.setQueryData(SESSION_QUERY_KEY, user);
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...AUTH_MUTATION_KEY, "login"],
    mutationFn: login,
    onSuccess: (user) => {
      signIn(queryClient, user);
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...AUTH_MUTATION_KEY, "register"],
    mutationFn: register,
    onSuccess: (user) => {
      signIn(queryClient, user);
    },
  });
}

/**
 * Logs out, then reloads the login page. The full page load discards every bit of in-memory
 * state (query cache, form state) from the signed-out user.
 */
export function useLogout() {
  return useMutation({
    mutationKey: [...AUTH_MUTATION_KEY, "logout"],
    mutationFn: logout,
    onSuccess: () => {
      hardNavigate("/login");
    },
  });
}
