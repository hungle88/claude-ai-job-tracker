-- CreateEnum
CREATE TYPE "AiFeature" AS ENUM ('RESUME_ANALYSIS', 'COVER_LETTER');

-- CreateEnum
CREATE TYPE "AiRequestStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'REFUSED', 'FAILED');

-- CreateTable
CREATE TABLE "AiRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "feature" "AiFeature" NOT NULL,
    "status" "AiRequestStatus" NOT NULL DEFAULT 'PENDING',
    "model" VARCHAR(100) NOT NULL,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "errorCode" VARCHAR(50),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "AiRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiRequest_userId_createdAt_idx" ON "AiRequest"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "AiRequest" ADD CONSTRAINT "AiRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- CHECK constraints (not expressible in schema.prisma; added by hand)
ALTER TABLE "AiRequest"
  ADD CONSTRAINT "AiRequest_inputTokens_nonnegative_check" CHECK ("inputTokens" IS NULL OR "inputTokens" >= 0),
  ADD CONSTRAINT "AiRequest_outputTokens_nonnegative_check" CHECK ("outputTokens" IS NULL OR "outputTokens" >= 0),
  ADD CONSTRAINT "AiRequest_model_not_blank_check" CHECK (btrim("model") <> ''),
  -- Finished requests record when; running ones don't.
  ADD CONSTRAINT "AiRequest_completedAt_check" CHECK (("status" = 'PENDING') = ("completedAt" IS NULL));
