-- AlterTable
ALTER TABLE "membership" ADD COLUMN     "is_transferred" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "personal_trainer_session" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');
