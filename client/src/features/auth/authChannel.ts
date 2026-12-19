import type { QueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { isAuthKey, SESSION_QUERY_KEY } from "./cache";

const CHANNEL_NAME = "claude-ai-job-tracker-auth";
const messageSchema = z.object({ type: z.literal("auth-changed") });

// One channel per QueryClient (one per tab in the app; one per test). A channel never receives
// its own messages, so a tab is not told about its own login or logout.
const channels = new WeakMap<QueryClient, BroadcastChannel>();

/**
 * Another tab signed in, signed up or logged out: drop this tab's cached user data (active
 * queries refetch) and re-check who is signed in. RequireAuth and GuestOnly then redirect.
 */
async function onAuthChangedElsewhere(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.resetQueries({ predicate: (query) => !isAuthKey(query.queryKey) }),
    queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY }),
  ]);
}

/**
 * Keeps this tab in step with the user's other tabs. Returns a disconnect function. Does
 * nothing where BroadcastChannel is unavailable: each tab then finds out on its next request.
 */
export function connectAuthSync(queryClient: QueryClient): () => void {
  if (typeof BroadcastChannel === "undefined") return () => undefined;
  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.addEventListener("message", (event: MessageEvent<unknown>) => {
    if (messageSchema.safeParse(event.data).success) void onAuthChangedElsewhere(queryClient);
  });
  channels.set(queryClient, channel);
  return () => {
    channels.delete(queryClient);
    channel.close();
  };
}

/** Tells the user's other tabs that who is signed in has changed. */
export function announceAuthChange(queryClient: QueryClient): void {
  channels.get(queryClient)?.postMessage({ type: "auth-changed" });
}
