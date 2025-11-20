-- AlterTable
ALTER TABLE "Membership" ALTER COLUMN "start_date" SET DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "PersonalTrainerSession" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');
