-- AlterTable
ALTER TABLE "membership" ADD COLUMN     "renewal_reminder_sent_at" TIMESTAMP(3),
ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "personal_trainer_session" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');
