import { useParams } from "react-router";

// Matches the server's jobIdSchema (Prisma cuid). Anything else can't exist, so it's a 404.
const JOB_ID_PATTERN = /^c[a-z0-9]{24}$/;

/** The `:id` route parameter if it is a well-formed job id, otherwise null. */
export function useJobIdParam(): string | null {
  const { id } = useParams();
  return id !== undefined && JOB_ID_PATTERN.test(id) ? id : null;
}
