import { z } from "zod";
import { ApiError, apiRequest } from "../../api/http";
import type { LoginValues, RegisterValues } from "./schemas";

const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  createdAt: z.string(),
});

const userResponseSchema = z.object({ user: userSchema });

export type User = z.infer<typeof userSchema>;

/** The signed-in user, or null when there is no valid session (401). */
export async function fetchSession(signal?: AbortSignal): Promise<User | null> {
  try {
    const { user } = await apiRequest("/auth/me", { schema: userResponseSchema, signal });
    return user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function login(values: LoginValues): Promise<User> {
  const { user } = await apiRequest("/auth/login", {
    method: "POST",
    body: values,
    schema: userResponseSchema,
  });
  return user;
}

export async function register(values: RegisterValues): Promise<User> {
  const { user } = await apiRequest("/auth/register", {
    method: "POST",
    body: values,
    schema: userResponseSchema,
  });
  return user;
}

export function logout(): Promise<undefined> {
  return apiRequest("/auth/logout", { method: "POST" });
}
