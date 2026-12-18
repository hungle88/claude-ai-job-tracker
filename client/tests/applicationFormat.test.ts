import { describe, expect, it } from "vitest";
import { APPLICATION_STATUSES } from "../src/features/applications/api";
import { parsePage } from "../src/features/applications/ApplicationsPage";
import {
  formatCalendarDate,
  formatSalary,
  STATUS_LABELS,
  STATUS_TONES,
} from "../src/features/applications/format";

const salary = (
  salaryMin: number | null,
  salaryMax: number | null,
  salaryCurrency: string | null,
) => formatSalary({ salaryMin, salaryMax, salaryCurrency });

describe("formatSalary", () => {
  it.each([
    [[120000, 150000, "USD"], "$120,000 – $150,000"],
    [[70000, 85000, "EUR"], "€70,000 – €85,000"],
    [[100000, 100000, "USD"], "$100,000"],
    [[90000, null, "USD"], "From $90,000"],
    [[null, 70000, "EUR"], "Up to €70,000"],
    [[0, 0, "GBP"], "£0"],
    // Intl joins code and amount with a no-break space, so they never wrap apart.
    [[50000, 60000, "CHF"], "CHF\u00a050,000 – CHF\u00a060,000"],
    [[50000, null, null], "From 50,000"],
    [[null, null, "USD"], null],
    [[null, null, null], null],
  ] as const)("%j → %j", ([min, max, currency], expected) => {
    expect(salary(min, max, currency)).toBe(expected);
  });
});

describe("formatCalendarDate", () => {
  it("formats a calendar date in words", () => {
    expect(formatCalendarDate("2026-11-01")).toBe("Nov 1, 2026");
  });

  it("never shifts a day, whatever the time zone", () => {
    expect(formatCalendarDate("2026-01-01")).toBe("Jan 1, 2026");
    expect(formatCalendarDate("2026-12-31")).toBe("Dec 31, 2026");
  });
});

describe("status labels", () => {
  it("has a readable label and a tone for every status", () => {
    for (const status of APPLICATION_STATUSES) {
      expect(STATUS_LABELS[status]).toMatch(/^[A-Z][a-z]+$/);
      expect(STATUS_TONES[status]).toBeDefined();
    }
  });
});

describe("parsePage", () => {
  it.each([
    [null, 1],
    ["1", 1],
    ["3", 3],
    ["10000", 10000],
    ["0", 1],
    ["-2", 1],
    ["2.5", 1],
    ["abc", 1],
    ["10001", 1],
    ["999999999999", 1],
    [" 2", 1],
  ])("%j → %i", (value, expected) => {
    expect(parsePage(value)).toBe(expected);
  });
});
