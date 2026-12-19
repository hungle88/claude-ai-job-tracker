import { describe, expect, it } from "vitest";
import { describeKinds, findSensitive } from "../src/features/ai/sensitive";

describe("findSensitive", () => {
  it.each([
    ["ada.lovelace+jobs@example.co.uk", ["email address"]],
    ["Call +44 20 7946 0958", ["phone number"]],
    ["(555) 123-4567", ["phone number"]],
    ["555-123-4567", ["phone number"]],
    ["555.123.4567", ["phone number"]],
    ["SSN 123-45-6789", ["ID or account number"]],
    ["Card 4111 1111 1111 1111", ["ID or account number"]],
    ["Passport 123456789", ["ID or account number"]],
    ["Date of birth: 1 May 1990", ["date of birth"]],
    ["DOB 01/05/1990", ["date of birth"]],
    ["Born on 1 May 1990", ["date of birth"]],
    ["Email ada@example.com or call 555-123-4567", ["email address", "phone number"]],
  ])("finds %s", (text, kinds) => {
    expect(findSensitive(text)).toEqual(kinds);
  });

  it.each([
    "Led a team of 4 engineers from 2018 2019 2020.",
    "Increased revenue by 2,000,000 USD (+35%) in 2021–2023.",
    "Worked at @acme on Node.js 22.11.0 and TypeScript 5.9.",
    "Served 12345678 requests per day.",
    "Doberman lover; dobro player.",
    "Supported 3 time zones: UTC-5 to UTC+1.",
  ])("ignores ordinary resume text: %s", (text) => {
    expect(findSensitive(text)).toEqual([]);
  });
});

describe("describeKinds", () => {
  it("joins kinds into a phrase with articles", () => {
    expect(describeKinds(["email address"])).toBe("an email address");
    expect(describeKinds(["email address", "phone number"])).toBe(
      "an email address and a phone number",
    );
    expect(describeKinds(["phone number", "ID or account number", "date of birth"])).toBe(
      "a phone number, an ID or account number and a date of birth",
    );
  });
});
