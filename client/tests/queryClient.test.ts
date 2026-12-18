import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../src/api/http";
import { SESSION_QUERY_KEY } from "../src/features/auth/cache";
import { createQueryClient } from "../src/lib/queryClient";
import { testUser } from "./support/fakeApi";

function client() {
  const queryClient = createQueryClient();
  const defaults = queryClient.getDefaultOptions();
  queryClient.setDefaultOptions({ ...defaults, queries: { ...defaults.queries, retryDelay: 0 } });
  return queryClient;
}

async function attemptsFor(error: unknown): Promise<number> {
  const queryFn = vi.fn().mockRejectedValue(error);
  await client()
    .query({ queryKey: ["x"], queryFn })
    .catch(() => undefined);
  return queryFn.mock.calls.length;
}

describe("query retries", () => {
  it("retries network errors, timeouts and 5xx twice (3 attempts)", async () => {
    expect(await attemptsFor(new ApiError(0, "NETWORK_ERROR", "x"))).toBe(3);
    expect(await attemptsFor(new ApiError(0, "TIMEOUT", "x"))).toBe(3);
    expect(await attemptsFor(new ApiError(503, "SERVICE_UNAVAILABLE", "x"))).toBe(3);
  });

  it("never retries 4xx, invalid responses or programming errors", async () => {
    expect(await attemptsFor(new ApiError(400, "VALIDATION_ERROR", "x"))).toBe(1);
    expect(await attemptsFor(new ApiError(404, "NOT_FOUND", "x"))).toBe(1);
    expect(await attemptsFor(new ApiError(200, "INVALID_RESPONSE", "x"))).toBe(1);
    expect(await attemptsFor(new TypeError("bug"))).toBe(1);
  });

  it("never retries mutations", async () => {
    const mutationFn = vi.fn().mockRejectedValue(new ApiError(503, "SERVICE_UNAVAILABLE", "x"));
    const queryClient = client();
    const mutation = queryClient.getMutationCache().build(queryClient, { mutationFn });
    await mutation.execute(undefined).catch(() => undefined);
    expect(mutationFn).toHaveBeenCalledTimes(1);
  });
});

describe("401 handling", () => {
  const unauthorized = new ApiError(401, "UNAUTHORIZED", "Authentication required");

  it("marks the user signed out when a query gets a 401", async () => {
    const queryClient = client();
    queryClient.setQueryData(SESSION_QUERY_KEY, testUser);
    await queryClient
      .query({ queryKey: ["jobs"], queryFn: () => Promise.reject(unauthorized) })
      .catch(() => undefined);
    expect(queryClient.getQueryData(SESSION_QUERY_KEY)).toBeNull();
  });

  it("drops the user's cached data on a 401, keeping only the auth state", async () => {
    const queryClient = client();
    queryClient.setQueryData(SESSION_QUERY_KEY, testUser);
    queryClient.setQueryData(["jobs", "list"], { data: ["private"] });
    queryClient.setQueryData(["jobs", "detail", "1"], { job: "private" });
    await queryClient
      .query({ queryKey: ["dashboard"], queryFn: () => Promise.reject(unauthorized) })
      .catch(() => undefined);
    expect(queryClient.getQueryData(["jobs", "list"])).toBeUndefined();
    expect(queryClient.getQueryData(["jobs", "detail", "1"])).toBeUndefined();
    expect(queryClient.getQueryData(["dashboard"])).toBeUndefined();
    expect(queryClient.getQueryCache().find({ queryKey: SESSION_QUERY_KEY })).toBeDefined();
  });

  it("marks the user signed out when a mutation gets a 401", async () => {
    const queryClient = client();
    queryClient.setQueryData(SESSION_QUERY_KEY, testUser);
    const mutation = queryClient
      .getMutationCache()
      .build(queryClient, { mutationFn: () => Promise.reject(unauthorized) });
    await mutation.execute(undefined).catch(() => undefined);
    expect(queryClient.getQueryData(SESSION_QUERY_KEY)).toBeNull();
  });

  it("leaves the session alone for an auth request's 401 (a wrong password)", async () => {
    const queryClient = client();
    queryClient.setQueryData(SESSION_QUERY_KEY, testUser);
    const mutation = queryClient.getMutationCache().build(queryClient, {
      mutationKey: ["auth", "login"],
      mutationFn: () => Promise.reject(unauthorized),
    });
    await mutation.execute(undefined).catch(() => undefined);
    expect(queryClient.getQueryData(SESSION_QUERY_KEY)).toEqual(testUser);
  });

  it("ignores other errors", async () => {
    const queryClient = client();
    queryClient.setQueryData(SESSION_QUERY_KEY, testUser);
    await queryClient
      .query({
        queryKey: ["jobs"],
        queryFn: () => Promise.reject(new ApiError(403, "FORBIDDEN", "x")),
      })
      .catch(() => undefined);
    expect(queryClient.getQueryData(SESSION_QUERY_KEY)).toEqual(testUser);
  });
});
