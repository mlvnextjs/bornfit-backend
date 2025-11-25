-- AlterTable
ALTER TABLE "Membership" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day'),
ALTER COLUMN "final_price" SET DEFAULT 0;

-- AlterTable
ALTER TABLE "PersonalTrainerSession" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');
