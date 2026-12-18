-- Application statuses v2: SAVED, APPLIED, SCREENING, INTERVIEW, OFFER, REJECTED, WITHDRAWN.
-- Generated with `prisma migrate diff` (old schema -> new schema); the USING clause was edited by
-- hand to map existing rows instead of casting, which would fail for the renamed/removed values:
--   WISHLIST -> SAVED, INTERVIEWING -> INTERVIEW, ACCEPTED -> OFFER (closest remaining status).
-- No rows are deleted.

-- AlterEnum
BEGIN;
CREATE TYPE "ApplicationStatus_new" AS ENUM ('SAVED', 'APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'REJECTED', 'WITHDRAWN');
ALTER TABLE "JobApplication" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "JobApplication" ALTER COLUMN "status" TYPE "ApplicationStatus_new" USING (
  CASE "status"::text
    WHEN 'WISHLIST' THEN 'SAVED'
    WHEN 'INTERVIEWING' THEN 'INTERVIEW'
    WHEN 'ACCEPTED' THEN 'OFFER'
    ELSE "status"::text
  END
)::"ApplicationStatus_new";
ALTER TYPE "ApplicationStatus" RENAME TO "ApplicationStatus_old";
ALTER TYPE "ApplicationStatus_new" RENAME TO "ApplicationStatus";
DROP TYPE "ApplicationStatus_old";
ALTER TABLE "JobApplication" ALTER COLUMN "status" SET DEFAULT 'SAVED';
COMMIT;
