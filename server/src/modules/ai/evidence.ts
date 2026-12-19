/** Lowercase, one space for any whitespace, plain quotes and hyphens: for comparing quotes. */
function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * True if the quote appears in the resume. A quote may skip text with an ellipsis; each part must
 * then appear. Surrounding quotation marks are ignored.
 */
export function isQuotedFrom(resume: string, quote: string): boolean {
  const source = normalize(resume);
  const parts = normalize(quote)
    .replace(/^["']+|["']+$/g, "")
    .split(/\s*(?:\.\.\.|…)\s*/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  return parts.length > 0 && parts.every((part) => source.includes(part));
}
