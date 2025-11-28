-- AlterTable
ALTER TABLE "Membership" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "PersonalTrainerSession" ADD COLUMN     "remaining_session" INTEGER,
ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');
