import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { hardNavigate } from "../../lib/navigation";
import { fetchSession, login, logout, register } from "./api";
import type { User } from "./api";
import { announceAuthChange } from "./authChannel";
import { clearPrivateData, SESSION_QUERY_KEY } from "./cache";

export { SESSION_QUERY_KEY } from "./cache";
export const AUTH_MUTATION_KEY = ["auth"] as const;

/**
 * Auth mutations carry the password in their variables. Remove them from the cache as soon as
 * nothing observes them (the default keeps them in memory for five minutes).
 */
const FORGET_IMMEDIATELY = 0;

export const sessionQuery = queryOptions({
  queryKey: SESSION_QUERY_KEY,
  queryFn: ({ signal }) => fetchSession(signal),
  staleTime: 5 * 60_000,
});

/** The signed-in user (data: User), signed out (data: null), or still checking (isPending). */
export function useSession() {
  return useQuery(sessionQuery);
}

/** A new user is signed in: drop the previous user's data first, then tell other tabs. */
function signIn(queryClient: QueryClient, user: User): void {
  clearPrivateData(queryClient);
  queryClient.setQueryData(SESSION_QUERY_KEY, user);
  announceAuthChange(queryClient);
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...AUTH_MUTATION_KEY, "login"],
    mutationFn: login,
    gcTime: FORGET_IMMEDIATELY,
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
    gcTime: FORGET_IMMEDIATELY,
    onSuccess: (user) => {
      signIn(queryClient, user);
    },
  });
}

/**
 * Logs out, tells other tabs, then reloads the login page. The full page load discards every
 * bit of in-memory state (query cache, form state) from the signed-out user.
 */
export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...AUTH_MUTATION_KEY, "logout"],
    mutationFn: logout,
    gcTime: FORGET_IMMEDIATELY,
    onSuccess: () => {
      announceAuthChange(queryClient);
      hardNavigate("/login");
    },
  });
}
