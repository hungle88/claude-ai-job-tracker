/** A full page load, which resets all client state. Isolated here so tests can replace it. */
export function hardNavigate(path: string): void {
  window.location.assign(path);
}
