-- AlterTable
ALTER TABLE "audit_log" ADD COLUMN     "error_code" TEXT,
ADD COLUMN     "error_stack" TEXT,
ADD COLUMN     "message" TEXT,
ADD COLUMN     "response_data" TEXT,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'success';

-- AlterTable
ALTER TABLE "membership" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "personal_trainer_session" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- CreateIndex
CREATE INDEX "audit_log_status_idx" ON "audit_log"("status");
