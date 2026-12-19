/** Kinds of personal data we can spot reliably enough to ask about before sending. */
export type SensitiveKind =
  "email address" | "phone number" | "ID or account number" | "date of birth";

const PATTERNS: [SensitiveKind, RegExp][] = [
  ["email address", /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/i],
  [
    "phone number",
    // +44 20 7946 0958, (555) 123-4567, 555-123-4567, 555.123.4567. Bare digit groups such as
    // "2018 2019 2020" are left alone: too many dates and figures look like them.
    /\+\d[\d\s().-]{7,}\d|\(\d{3}\)\s?\d{3}[\s.-]\d{4}\b|\b\d{3}[.-]\d{3}[.-]\d{4}\b/,
  ],
  [
    "ID or account number",
    // 123-45-6789 (US SSN), 4111 1111 1111 1111 (card), or 9+ digits in a row.
    /\b\d{3}-\d{2}-\d{4}\b|\b(?:\d{4}[ -]){3}\d{4}\b|\b\d{9,}\b/,
  ],
  ["date of birth", /\b(?:date of birth|birth ?date|born on|d\.?o\.?b\.?)(?=[\s:]|$)/i],
];

/** The kinds of sensitive data that appear to be in the text, in a fixed order. */
export function findSensitive(text: string): SensitiveKind[] {
  return PATTERNS.filter(([, pattern]) => pattern.test(text)).map(([kind]) => kind);
}

/** "an email address", "an email address and a phone number", "a, b and c". */
export function describeKinds(kinds: SensitiveKind[]): string {
  const withArticle = kinds.map((kind) => (/^[aeiou]/i.test(kind) ? `an ${kind}` : `a ${kind}`));
  if (withArticle.length <= 1) return withArticle.join("");
  return `${withArticle.slice(0, -1).join(", ")} and ${withArticle.at(-1) ?? ""}`;
}
