-- AlterTable
ALTER TABLE "class" ADD COLUMN     "is_recurring" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "parent_class_id" INTEGER,
ADD COLUMN     "recurrence_days" TEXT,
ADD COLUMN     "recurrence_end_time" TEXT,
ADD COLUMN     "recurrence_start_time" TEXT,
ADD COLUMN     "valid_from" TIMESTAMP(3),
ADD COLUMN     "valid_until" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "membership" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "personal_trainer_session" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');
