-- AlterTable
ALTER TABLE "Membership" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "PersonalTrainerSession" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "email" DROP NOT NULL;
