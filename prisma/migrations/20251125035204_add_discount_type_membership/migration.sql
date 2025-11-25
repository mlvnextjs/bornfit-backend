-- AlterTable
ALTER TABLE "Membership" ADD COLUMN     "discount_type" TEXT,
ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "PersonalTrainerSession" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');
