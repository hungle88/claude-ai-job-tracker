import { describe, expect, it } from "vitest";
import { loginPathFor, safeRedirectPath } from "../src/features/auth/redirect";

describe("safeRedirectPath", () => {
  it.each([
    ["/applications", "/applications"],
    ["/applications/new?x=1#top", "/applications/new?x=1#top"],
    ["/ai/cover-letter", "/ai/cover-letter"],
  ])("keeps the in-app path %s", (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected);
  });

  it.each([
    null,
    "",
    "applications",
    "https://evil.example/",
    "//evil.example/path",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "/login",
    "/register?redirectTo=/x",
  ])("falls back to the dashboard for %j", (input) => {
    expect(safeRedirectPath(input)).toBe("/dashboard");
  });
});

describe("loginPathFor", () => {
  it("encodes the page to come back to", () => {
    expect(loginPathFor({ pathname: "/applications", search: "?status=APPLIED", hash: "" })).toBe(
      "/login?redirectTo=%2Fapplications%3Fstatus%3DAPPLIED",
    );
  });

  it("omits redirectTo for the default landing page", () => {
    expect(loginPathFor({ pathname: "/dashboard", search: "", hash: "" })).toBe("/login");
    expect(loginPathFor({ pathname: "/", search: "", hash: "" })).toBe("/login");
  });
});
