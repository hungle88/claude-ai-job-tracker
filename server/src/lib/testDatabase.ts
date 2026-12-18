/**
 * Guards destructive test helpers: they may only ever touch a database whose name ends in "_test".
 * Throws for anything else, including a missing or malformed URL.
 */
export function assertTestDatabaseUrl(url: string | undefined): string {
  if (!url) throw new Error("DATABASE_URL is not set for the test run");
  let name: string;
  try {
    name = decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
  } catch {
    throw new Error("DATABASE_URL is not a valid URL");
  }
  if (!name.endsWith("_test")) {
    throw new Error(
      `Refusing to use database "${name}" for tests: the database name must end with "_test"`,
    );
  }
  return url;
}
