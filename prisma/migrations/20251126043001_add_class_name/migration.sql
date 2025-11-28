-- AlterTable
ALTER TABLE "Class" ADD COLUMN     "name" TEXT;

-- AlterTable
ALTER TABLE "Membership" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "PersonalTrainerSession" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');
