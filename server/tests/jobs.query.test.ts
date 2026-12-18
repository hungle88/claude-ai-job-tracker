import { describe, expect, it, vi } from "vitest";
import { createRecordingPrisma } from "./support/recordingPrisma.js";

// Prisma compiles SQL in-process; the recording adapter captures it instead of running it.
const recording = createRecordingPrisma();
vi.mock("../src/lib/prisma.js", () => ({ prisma: recording.prisma }));

const { listJobsQuerySchema } = await import("../src/modules/jobs/jobs.schemas.js");
const { escapeLike, listJobs } = await import("../src/modules/jobs/jobs.service.js");

const USER = "cmuser00000000000000000001";

/** Runs listJobs for a raw query string object and returns the [count, page] SQL it generated. */
async function sqlFor(raw: Record<string, unknown>) {
  recording.queries.length = 0;
  const result = await listJobs(USER, listJobsQuerySchema.parse(raw));
  const count = recording.queries.find((q) => q.sql.includes("COUNT("));
  const page = recording.queries.find(
    (q) => !q.sql.includes("COUNT(") && q.sql.startsWith("SELECT"),
  );
  if (!count || !page) throw new Error(`Unexpected queries: ${JSON.stringify(recording.queries)}`);
  return { count, page, result };
}

const where = (sql: string) =>
  sql.slice(sql.indexOf("WHERE"), sql.search(/ORDER BY|OFFSET|\) AS "sub"/));
const orderBy = (sql: string) => sql.slice(sql.indexOf("ORDER BY"), sql.indexOf(" LIMIT"));

describe("escapeLike", () => {
  it.each([
    ["50%", "50\\%"],
    ["a_b", "a\\_b"],
    ["c\\d", "c\\\\d"],
    ["plain text", "plain text"],
  ])("escapes %j as %j", (input, expected) => {
    expect(escapeLike(input)).toBe(expected);
  });
});

describe("listJobs SQL", () => {
  it("scopes both the count and the page to the user, with the same conditions", async () => {
    const { count, page } = await sqlFor({
      q: "acme",
      status: "APPLIED",
      workArrangement: "REMOTE",
    });
    for (const query of [count, page]) {
      expect(where(query.sql)).toMatch(/^WHERE \("public"\."JobApplication"\."userId" = \$1 AND /);
      expect(query.args[0]).toBe(USER);
    }
    expect(where(count.sql)).toBe(where(page.sql));
  });

  it("searches company OR job title case-insensitively, with wildcards escaped", async () => {
    const { page } = await sqlFor({ q: "50%_off" });
    expect(where(page.sql)).toContain(
      `("public"."JobApplication"."company" ILIKE ('%' || $2 || '%') OR "public"."JobApplication"."jobTitle" ILIKE ('%' || $3 || '%'))`,
    );
    expect(page.args.slice(1, 3)).toEqual(["50\\%\\_off", "50\\%\\_off"]);
  });

  it("filters by status and work arrangement with IN lists, combined with AND", async () => {
    const { page } = await sqlFor({
      status: "APPLIED,OFFER",
      workArrangement: ["REMOTE", "HYBRID"],
    });
    const clause = where(page.sql);
    expect(clause).toMatch(/"status" IN \(.+\) AND .*"workArrangement" IN \(.+\)/);
    expect(page.args).toEqual(expect.arrayContaining(["APPLIED", "OFFER", "REMOTE", "HYBRID"]));
  });

  it("adds no search or filter conditions when none are given", async () => {
    const { page } = await sqlFor({});
    expect(where(page.sql)).toBe(`WHERE "public"."JobApplication"."userId" = $1 `);
  });

  it.each([
    [{}, `"updatedAt" DESC, "public"."JobApplication"."id" DESC`],
    [{ sortBy: "company" }, `"company" ASC, "public"."JobApplication"."id" ASC`],
    [
      { sortBy: "company", sortOrder: "desc" },
      `"company" DESC, "public"."JobApplication"."id" DESC`,
    ],
    [
      { sortBy: "appliedDate" },
      `"appliedDate"DESC NULLS LAST, "public"."JobApplication"."id" DESC`,
    ],
    [
      { sortBy: "appliedDate", sortOrder: "asc" },
      `"appliedDate"ASC NULLS LAST, "public"."JobApplication"."id" ASC`,
    ],
  ])("orders deterministically for %j", async (query, expected) => {
    const { page } = await sqlFor(query);
    expect(orderBy(page.sql)).toContain(expected);
  });

  it("pages with LIMIT pageSize OFFSET (page - 1) * pageSize", async () => {
    const { page, result } = await sqlFor({ page: "3", pageSize: "25" });
    expect(page.sql).toMatch(/LIMIT \$\d+ OFFSET \$\d+$/);
    expect(page.args.slice(-2)).toEqual(["25", "50"]);
    expect(result.meta).toEqual({ page: 3, pageSize: 25, total: 0, totalPages: 0 });
  });
});
