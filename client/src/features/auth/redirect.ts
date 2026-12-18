export const DEFAULT_SIGNED_IN_PATH = "/dashboard";

/**
 * Returns `target` if it is a path inside this app, otherwise the dashboard. Blocks open
 * redirects: absolute URLs, protocol-relative `//host`, and `/\host` (which browsers treat as
 * `//host`) are all rejected, as are the auth pages themselves.
 */
export function safeRedirectPath(target: string | null): string {
  if (!target?.startsWith("/") || target.startsWith("//") || target.startsWith("/\\")) {
    return DEFAULT_SIGNED_IN_PATH;
  }
  const url = new URL(target, "http://app.invalid");
  if (url.origin !== "http://app.invalid") return DEFAULT_SIGNED_IN_PATH;
  if (url.pathname === "/login" || url.pathname === "/register") return DEFAULT_SIGNED_IN_PATH;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** The login URL that brings the user back to `from` after signing in. */
export function loginPathFor(from: { pathname: string; search: string; hash: string }): string {
  const target = `${from.pathname}${from.search}${from.hash}`;
  if (target === "/" || target === DEFAULT_SIGNED_IN_PATH) return "/login";
  return `/login?${new URLSearchParams({ redirectTo: target }).toString()}`;
}
