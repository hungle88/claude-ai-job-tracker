import { useEffect } from "react";

/** Sets the browser tab title, so each page is identifiable (WCAG 2.4.2). */
export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · Claude AI Job Tracker`;
  }, [title]);
}
