import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { z } from "zod";

const noticeState = z.object({ notice: z.string() });

/** Router state that shows a one-time confirmation on the next page. */
export function withNotice(notice: string) {
  return { state: { notice } };
}

/**
 * The confirmation passed by the previous page ("Application added."), shown once: it is
 * removed from the history entry, so a reload or Back doesn't repeat it.
 */
export function useNotice(): [string | null, () => void] {
  const location = useLocation();
  const navigate = useNavigate();
  const [notice, setNotice] = useState(() => {
    const parsed = noticeState.safeParse(location.state);
    return parsed.success ? parsed.data.notice : null;
  });
  const hasState = location.state !== null;

  useEffect(() => {
    if (hasState) {
      void navigate(
        { pathname: location.pathname, search: location.search, hash: location.hash },
        { replace: true, state: null, preventScrollReset: true },
      );
    }
  }, [hasState, navigate, location.pathname, location.search, location.hash]);

  return [
    notice,
    () => {
      setNotice(null);
    },
  ];
}
