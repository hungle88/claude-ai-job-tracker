import { describe, expect, it } from "vitest";
import { jobsKeys } from "../src/features/applications/api";
import {
  DEFAULT_LIST_PARAMS,
  hasFilters,
  parseListParams,
  toApiQuery,
  toSearchString,
} from "../src/features/applications/listParams";

const parse = (search: string) => parseListParams(new URLSearchParams(search));

describe("parseListParams", () => {
  it("gives the defaults for an empty URL", () => {
    expect(parse("")).toEqual(DEFAULT_LIST_PARAMS);
  });

  it("reads every parameter", () => {
    expect(
      parse(
        "q=+acme+&status=OFFER,APPLIED&workArrangement=REMOTE&sortBy=company&sortOrder=desc&page=3&pageSize=50",
      ),
    ).toEqual({
      q: "acme",
      status: ["APPLIED", "OFFER"], // canonical order
      workArrangement: ["REMOTE"],
      sortBy: "company",
      sortOrder: "desc",
      page: 3,
      pageSize: 50,
    });
  });

  it("accepts repeated filter keys and drops duplicates", () => {
    expect(parse("status=APPLIED&status=OFFER,APPLIED").status).toEqual(["APPLIED", "OFFER"]);
  });

  it("drops invalid values instead of sending them to the server", () => {
    expect(
      parse(
        "status=FOO,applied,OFFER&workArrangement=MOON&sortBy=salary&sortOrder=up&pageSize=7&page=0",
      ),
    ).toEqual({ ...DEFAULT_LIST_PARAMS, status: ["OFFER"] });
  });

  it("uses each field's natural order when sortOrder is missing", () => {
    expect(parse("sortBy=company").sortOrder).toBe("asc");
    expect(parse("sortBy=appliedDate").sortOrder).toBe("desc");
  });

  it("caps the search at the server's 100 characters", () => {
    expect(parse(`q=${"a".repeat(150)}`).q).toHaveLength(100);
  });
});

describe("query strings", () => {
  it("leaves defaults out of the page URL", () => {
    expect(toSearchString(DEFAULT_LIST_PARAMS)).toBe("");
    expect(toSearchString({ ...DEFAULT_LIST_PARAMS, sortBy: "company", sortOrder: "asc" })).toBe(
      "sortBy=company",
    );
  });

  it("round-trips through the URL", () => {
    const params = {
      q: "R&D lead, 50% remote",
      status: ["SAVED" as const, "INTERVIEW" as const],
      workArrangement: ["HYBRID" as const],
      sortBy: "appliedDate" as const,
      sortOrder: "asc" as const,
      page: 2,
      pageSize: 100,
    };
    const search = toSearchString(params);
    expect(search).toBe(
      "q=R%26D%20lead,%2050%25%20remote&status=SAVED,INTERVIEW&workArrangement=HYBRID&sortBy=appliedDate&sortOrder=asc&page=2&pageSize=100",
    );
    expect(parse(search)).toEqual(params);
  });

  it("always sends page and pageSize to the API", () => {
    expect(toApiQuery(DEFAULT_LIST_PARAMS)).toBe("page=1&pageSize=20");
    expect(toApiQuery({ ...DEFAULT_LIST_PARAMS, q: "acme", status: ["APPLIED"] })).toBe(
      "q=acme&status=APPLIED&page=1&pageSize=20",
    );
  });
});

describe("query keys", () => {
  it("contains every parameter, so different lists never share a cache entry", () => {
    const params = parse(
      "q=acme&status=APPLIED&workArrangement=REMOTE&sortBy=company&page=2&pageSize=50",
    );
    expect(jobsKeys.list(params)).toEqual(["jobs", "list", params]);
  });

  it("is the same for the same list written differently", () => {
    expect(jobsKeys.list(parse("status=OFFER,APPLIED"))).toEqual(
      jobsKeys.list(parse("status=APPLIED&status=OFFER")),
    );
  });

  it("knows when a search or filter is active", () => {
    expect(hasFilters(parse("sortBy=company&pageSize=50&page=2"))).toBe(false);
    expect(hasFilters(parse("q=acme"))).toBe(true);
    expect(hasFilters(parse("workArrangement=REMOTE"))).toBe(true);
  });
});
