import { describe, expect, it } from "vitest";
import { assertTestDatabaseUrl } from "../src/lib/testDatabase.js";

describe("assertTestDatabaseUrl", () => {
  it("accepts a database whose name ends with _test", () => {
    const url = "postgresql://u:p@localhost:5432/careertrack_test";
    expect(assertTestDatabaseUrl(url)).toBe(url);
  });

  it("accepts a _test database with query parameters", () => {
    const url = "postgresql://u:p@db:5432/careertrack_test?schema=public";
    expect(assertTestDatabaseUrl(url)).toBe(url);
  });

  it.each([
    "postgresql://u:p@localhost:5432/careertrack",
    "postgresql://u:p@localhost:5432/careertrack_test_backup",
    "postgresql://u:p@localhost:5432/",
  ])("refuses %s", (url) => {
    expect(() => assertTestDatabaseUrl(url)).toThrow(/must end with "_test"/);
  });

  it("refuses a missing or malformed URL", () => {
    expect(() => assertTestDatabaseUrl(undefined)).toThrow(/not set/);
    expect(() => assertTestDatabaseUrl("not a url")).toThrow(/not a valid URL/);
  });
});
